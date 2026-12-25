export const CREDENCIAIS_POR_CONTA = 5;

const chaveDaCredencial = resumo => `credencial:${resumo}`;
const chaveDaConta = pessoa => `credenciais:${pessoa}`;

export class Credenciais {
  constructor(kv) {
    this.kv = kv;
  }

  daConta(pessoa) {
    return this.kv.get(chaveDaConta(pessoa))?.resumos ?? [];
  }

  guardarCredencial({ pessoa, resumo }) {
    const resumos = [...this.daConta(pessoa), resumo];
    for (const antiga of resumos.splice(0, resumos.length - CREDENCIAIS_POR_CONTA)) this.kv.delete(chaveDaCredencial(antiga));
    this.kv.put(chaveDaConta(pessoa), { resumos });
    this.kv.put(chaveDaCredencial(resumo), { pessoa });
    return true;
  }

  lerCredencial({ resumo }) {
    return this.kv.get(chaveDaCredencial(resumo)) ?? null;
  }

  revogarCredencial({ resumo }) {
    const achada = this.lerCredencial({ resumo });
    if (!achada) return false;
    this.kv.delete(chaveDaCredencial(resumo));
    this.kv.put(chaveDaConta(achada.pessoa), { resumos: this.daConta(achada.pessoa).filter(outro => outro !== resumo) });
    return true;
  }

  revogarCredenciais({ pessoa }) {
    for (const resumo of this.daConta(pessoa)) this.kv.delete(chaveDaCredencial(resumo));
    this.kv.delete(chaveDaConta(pessoa));
    return true;
  }
}
