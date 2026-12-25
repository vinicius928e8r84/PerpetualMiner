import { diaDe, fimDoDia } from './dia.mjs';

export const PEDIDOS_POR_CARTAO = 3;
export const PRAZO_DO_PEDIDO_EM_MS = 60_000;

const PESSOA_NOVA = Object.freeze({ cartoes: 0, tentativas: 0 });
const CARTAO_NOVO = Object.freeze({ pedidos: 0, contadoNoDia: null, entregue: false, aberto: null });
const GASTO_NOVO = Object.freeze({ nanos: 0 });

const chaveDoGasto = dia => `gasto:${dia}`;
const chaveDaPessoa = (pessoa, dia) => `pessoa:${pessoa}:${dia}`;
const chaveDoCartao = (pessoa, cartao) => `cartao:${pessoa}:${cartao}`;
const chaveDaReserva = reserva => `reserva:${reserva}`;

function recusaDoCartao(cartao, resumo, agora) {
  if (cartao.resumo !== resumo) return { recusa: 'cartao_de_outro_pedido' };
  if (cartao.aberto && cartao.aberto.ate > agora) return { recusa: 'cartao_em_andamento', volta: cartao.aberto.ate };
  return cartao.pedidos >= PEDIDOS_POR_CARTAO ? { recusa: 'pedidos_do_cartao_acabaram' } : null;
}

function recusaDaPessoa(pessoa, cartao, limites) {
  if (pessoa.tentativas >= limites.tentativas) return { recusa: 'tentativas_do_dia_acabaram' };
  return cartao.contadoNoDia === null && pessoa.cartoes >= limites.cartoes ? { recusa: 'dia_da_pessoa_acabou' } : null;
}

export class Contador {
  constructor(kv, agora) {
    this.kv = kv;
    this.agora = agora;
  }

  ler(chave, padrao) {
    return this.kv.get(chave) ?? padrao;
  }

  guardar(chave, valor, dia) {
    this.kv.put(chave, { ...valor, ate: fimDoDia(dia + 1) });
  }

  reservar({ pessoa, cartao, resumo, limites, tetoGlobal, nanos }) {
    const agora = this.agora();
    const dia = diaDe(agora);
    const daPessoa = this.ler(chaveDaPessoa(pessoa, dia), PESSOA_NOVA);
    const doCartao = this.ler(chaveDoCartao(pessoa, cartao), { ...CARTAO_NOVO, resumo });
    const doDia = this.ler(chaveDoGasto(dia), GASTO_NOVO);
    const recusaDoCartaoOuNada = recusaDoCartao(doCartao, resumo, agora);
    if (recusaDoCartaoOuNada) return recusaDoCartaoOuNada;
    const cheio = doDia.nanos + nanos > tetoGlobal ? { recusa: 'servico_cheio' } : null;
    const recusa = recusaDaPessoa(daPessoa, doCartao, limites) ?? cheio;
    if (recusa) return { ...recusa, volta: fimDoDia(dia) };

    const reserva = `${pessoa}:${cartao}:${doCartao.pedidos + 1}`;
    const jaContou = doCartao.contadoNoDia !== null;
    this.guardar(chaveDoGasto(dia), { nanos: doDia.nanos + nanos }, dia);
    this.guardar(chaveDaPessoa(pessoa, dia), { cartoes: daPessoa.cartoes + (jaContou ? 0 : 1), tentativas: daPessoa.tentativas + 1 }, dia);
    this.guardar(chaveDoCartao(pessoa, cartao), {
      ...doCartao,
      pedidos: doCartao.pedidos + 1,
      contadoNoDia: jaContou ? doCartao.contadoNoDia : dia,
      aberto: { reserva, ate: agora + PRAZO_DO_PEDIDO_EM_MS },
    }, dia);
    this.guardar(chaveDaReserva(reserva), { pessoa, cartao, dia, nanos }, dia);
    return { reserva };
  }

  acertar({ reserva, entregue, nanos }) {
    const aberta = this.kv.get(chaveDaReserva(reserva));
    if (!aberta) return null;
    this.kv.delete(chaveDaReserva(reserva));
    if (nanos !== null) this.acertarOGasto(aberta, nanos);
    this.fecharOCartao(aberta, reserva, entregue);
    return this.ler(chaveDaPessoa(aberta.pessoa, diaDe(this.agora())), PESSOA_NOVA).cartoes;
  }

  acertarOGasto({ dia, nanos: reservados }, nanos) {
    const gasto = this.ler(chaveDoGasto(dia), GASTO_NOVO);
    this.guardar(chaveDoGasto(dia), { nanos: gasto.nanos - reservados + nanos }, dia);
  }

  fecharOCartao({ pessoa, cartao, dia }, reserva, entregueAgora) {
    const chave = chaveDoCartao(pessoa, cartao);
    const antes = this.ler(chave, CARTAO_NOVO);
    const ehOUltimo = antes.aberto?.reserva === reserva;
    const entregue = antes.entregue || entregueAgora;
    const devolve = ehOUltimo && !entregue;
    if (devolve) this.devolverOCartao(pessoa, antes.contadoNoDia);
    this.guardar(chave, { ...antes, entregue, contadoNoDia: devolve ? null : antes.contadoNoDia, aberto: ehOUltimo ? null : antes.aberto }, dia);
  }

  devolverOCartao(pessoa, dia) {
    const chave = chaveDaPessoa(pessoa, dia);
    const antes = this.ler(chave, PESSOA_NOVA);
    this.guardar(chave, { ...antes, cartoes: Math.max(antes.cartoes - 1, 0) }, dia);
  }

  limpar() {
    const agora = this.agora();
    const guardados = [...this.kv.list()];
    for (const [chave, { ate }] of guardados) if (ate <= agora) this.kv.delete(chave);
    const prazos = guardados.map(([, { ate }]) => ate).filter(ate => ate > agora);
    return prazos.length > 0 ? Math.min(...prazos) : null;
  }
}
