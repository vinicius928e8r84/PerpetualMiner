import { diaEmUtcDe, fimDoDia, fimDoDiaEmUtc } from './dia.mjs';

const DIA_SEM_BUSCAS = Object.freeze({ buscas: 0, sinais: [] });

const chaveDasBuscas = dia => `buscas:${dia}`;
const dataDe = dia => new Date(fimDoDiaEmUtc(dia - 1)).toISOString().slice(0, 10);

export class BuscasDoDia {
  constructor(kv, agora, registrar) {
    this.kv = kv;
    this.agora = agora;
    this.registrar = registrar;
  }

  contarABusca({ teto, sinais }) {
    const dia = diaEmUtcDe(this.agora());
    const antes = this.kv.get(chaveDasBuscas(dia)) ?? DIA_SEM_BUSCAS;
    if (antes.buscas >= teto) return { recusa: 'buscas_do_dia_acabaram', volta: fimDoDiaEmUtc(dia) };
    const buscas = antes.buscas + 1;
    const novos = sinais.filter(sinal => buscas >= sinal && !antes.sinais.includes(sinal));
    this.kv.put(chaveDasBuscas(dia), { buscas, sinais: [...antes.sinais, ...novos], ate: fimDoDia(dia + 1) });
    for (const sinal of novos) this.registrar(JSON.stringify({ sinal: 'buscas_do_openverse', dia: dataDe(dia), buscas: sinal, teto }));
    return { buscas };
  }
}
