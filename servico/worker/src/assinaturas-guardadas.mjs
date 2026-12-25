const HMAC = /^[0-9a-f]{64}$/;
const VIDA_DA_PAGINA_EM_MS = 3_600_000;
const FOLGA_DO_RELOGIO_EM_MS = 60_000;

const chaveDoAssinante = pessoa => `assinante:${pessoa}`;
const chaveDoCliente = cliente => `cliente-do-stripe:${cliente}`;

export class AssinaturasGuardadas {
  constructor(kv, agora) {
    this.kv = kv;
    this.agora = agora;
  }

  lerAssinante({ pessoa }) {
    return this.kv.get(chaveDoAssinante(pessoa)) ?? null;
  }

  mudar(pessoa, mudanca) {
    const assinante = { ...this.lerAssinante({ pessoa }), ...mudanca };
    this.kv.put(chaveDoAssinante(pessoa), assinante);
    return assinante;
  }

  guardarCliente({ pessoa, cliente }) {
    if (!HMAC.test(pessoa)) throw new Error('a assinatura só guarda HMAC');
    const antes = this.lerAssinante({ pessoa });
    if (antes) return antes;
    this.kv.put(chaveDoCliente(cliente), { pessoa });
    return this.mudar(pessoa, { cliente, leituras: 0, lida: 0 });
  }

  reservarPagina({ pessoa }) {
    const { paginaAte } = this.lerAssinante({ pessoa });
    if (this.agora() < paginaAte + FOLGA_DO_RELOGIO_EM_MS) return paginaAte;
    return this.mudar(pessoa, { paginaAte: Math.ceil((this.agora() + VIDA_DA_PAGINA_EM_MS) / 1000) * 1000 }).paginaAte;
  }

  comecarLeitura({ cliente }) {
    const dono = this.kv.get(chaveDoCliente(cliente));
    if (!dono) return null;
    const { leituras } = this.lerAssinante(dono);
    return { pessoa: dono.pessoa, leitura: this.mudar(dono.pessoa, { leituras: leituras + 1 }).leituras };
  }

  guardarLeitura({ pessoa, leitura, plano, valeAte }) {
    const vale = leitura > this.lerAssinante({ pessoa }).lida;
    if (vale) this.mudar(pessoa, { lida: leitura, plano, valeAte });
    return vale;
  }

  lerPlanoPago({ pessoa }) {
    const { plano, valeAte } = this.lerAssinante({ pessoa }) ?? {};
    return this.agora() < valeAte ? plano : null;
  }
}
