import { diaDe, fimDoDia } from './dia.mjs';

export const PEDIDOS_POR_CARTAO = 3;
export const PRAZO_DO_PEDIDO_EM_MS = 60_000;

const PESSOA_NOVA = Object.freeze({ cartoes: 0, tentativas: 0, nanos: 0 });
const CARTAO_NOVO = Object.freeze({ pedidos: 0, contadoNoDia: null, entregue: false, aberto: null });
const GASTO_NOVO = Object.freeze({ nanos: 0 });

const PREFIXOS_COM_PRAZO = ['gasto:', 'rede:', 'pessoa:', 'cartao:', 'imagem:', 'reserva:'];

const chaveDoGasto = (grupo, dia) => `gasto:${grupo}:${dia}`;
const chaveDaRede = (rede, dia) => `rede:${rede}:${dia}`;
const chaveDaPessoa = (pessoa, dia) => `pessoa:${pessoa}:${dia}`;
const chaveDoCartao = (pessoa, cartao) => `cartao:${pessoa}:${cartao}`;
const chaveDaImagem = (pessoa, cartao) => `imagem:${pessoa}:${cartao}`;
const chaveDaReserva = reserva => `reserva:${reserva}`;

function recusaDosPedidos(cartao, agora) {
  if (cartao.aberto && cartao.aberto.ate > agora) return { recusa: 'cartao_em_andamento', volta: cartao.aberto.ate };
  return cartao.pedidos >= PEDIDOS_POR_CARTAO ? { recusa: 'pedidos_do_cartao_acabaram' } : null;
}

function recusaDoCartao(cartao, resumo, agora) {
  return cartao.resumo === resumo ? recusaDosPedidos(cartao, agora) : { recusa: 'cartao_de_outro_pedido' };
}

function recusaDaPessoa(pessoa, cartao, limites, nanos) {
  if (pessoa.tentativas >= limites.tentativas) return { recusa: 'tentativas_do_dia_acabaram' };
  const semCartoes = cartao.contadoNoDia === null && pessoa.cartoes >= limites.cartoes;
  const semDinheiro = pessoa.nanos + nanos > (limites.nanos ?? Infinity);
  return semCartoes || semDinheiro ? { recusa: 'dia_da_pessoa_acabou' } : null;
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

  recusaDoDinheiro({ rede, grupo, tetos, nanos }, dia) {
    if (this.ler(chaveDaRede(rede, dia), GASTO_NOVO).nanos + nanos > tetos.rede) return { recusa: 'rede_cheia' };
    return this.ler(chaveDoGasto(grupo, dia), GASTO_NOVO).nanos + nanos > tetos.grupo ? { recusa: 'servico_cheio' } : null;
  }

  somarGasto(chave, nanos, dia) {
    this.guardar(chave, { nanos: this.ler(chave, GASTO_NOVO).nanos + nanos }, dia);
  }

  reservar(pedido) {
    return pedido.operacao === 'imagem' ? this.reservarAImagem(pedido) : this.reservarOTexto(pedido);
  }

  reservarAImagem({ pessoa, rede, grupo, cartao, limites, tetos, nanos }) {
    const agora = this.agora();
    const dia = diaDe(agora);
    if (!this.ler(chaveDoCartao(pessoa, cartao), CARTAO_NOVO).entregue) return { recusa: 'cartao_sem_texto' };
    const daImagem = this.ler(chaveDaImagem(pessoa, cartao), CARTAO_NOVO);
    const doCartaoOuNada = recusaDosPedidos(daImagem, agora);
    if (doCartaoOuNada) return doCartaoOuNada;
    const daPessoa = this.ler(chaveDaPessoa(pessoa, dia), PESSOA_NOVA);
    const semDinheiro = daPessoa.nanos + nanos > (limites.nanos ?? Infinity) ? { recusa: 'dia_da_pessoa_acabou' } : null;
    const recusa = semDinheiro ?? this.recusaDoDinheiro({ rede, grupo, tetos, nanos }, dia);
    if (recusa) return { ...recusa, volta: fimDoDia(dia) };

    const reserva = `imagem:${pessoa}:${cartao}:${daImagem.pedidos + 1}`;
    this.somarGasto(chaveDoGasto(grupo, dia), nanos, dia);
    this.somarGasto(chaveDaRede(rede, dia), nanos, dia);
    this.guardar(chaveDaPessoa(pessoa, dia), { ...daPessoa, nanos: daPessoa.nanos + nanos }, dia);
    this.guardar(chaveDaImagem(pessoa, cartao), { ...daImagem, pedidos: daImagem.pedidos + 1, aberto: { reserva, ate: agora + PRAZO_DO_PEDIDO_EM_MS } }, dia);
    this.guardar(chaveDaReserva(reserva), { operacao: 'imagem', pessoa, rede, grupo, cartao, dia, nanos }, dia);
    return { reserva };
  }

  reservarOTexto({ pessoa, rede, grupo, cartao, resumo, limites, tetos, nanos }) {
    const agora = this.agora();
    const dia = diaDe(agora);
    const daPessoa = this.ler(chaveDaPessoa(pessoa, dia), PESSOA_NOVA);
    const doCartao = this.ler(chaveDoCartao(pessoa, cartao), { ...CARTAO_NOVO, resumo });
    const recusaDoCartaoOuNada = recusaDoCartao(doCartao, resumo, agora);
    if (recusaDoCartaoOuNada) return recusaDoCartaoOuNada;
    const recusa = recusaDaPessoa(daPessoa, doCartao, limites, nanos) ?? this.recusaDoDinheiro({ rede, grupo, tetos, nanos }, dia);
    if (recusa) return { ...recusa, volta: fimDoDia(dia) };

    const reserva = `${pessoa}:${cartao}:${doCartao.pedidos + 1}`;
    const jaContou = doCartao.contadoNoDia !== null;
    this.somarGasto(chaveDoGasto(grupo, dia), nanos, dia);
    this.somarGasto(chaveDaRede(rede, dia), nanos, dia);
    this.guardar(chaveDaPessoa(pessoa, dia), { cartoes: daPessoa.cartoes + (jaContou ? 0 : 1), tentativas: daPessoa.tentativas + 1, nanos: daPessoa.nanos + nanos }, dia);
    this.guardar(chaveDoCartao(pessoa, cartao), {
      ...doCartao,
      pedidos: doCartao.pedidos + 1,
      contadoNoDia: jaContou ? doCartao.contadoNoDia : dia,
      aberto: { reserva, ate: agora + PRAZO_DO_PEDIDO_EM_MS },
    }, dia);
    this.guardar(chaveDaReserva(reserva), { pessoa, rede, grupo, cartao, dia, nanos }, dia);
    return { reserva };
  }

  acertar({ reserva, entregue, nanos }) {
    const aberta = this.kv.get(chaveDaReserva(reserva));
    if (!aberta) return null;
    this.kv.delete(chaveDaReserva(reserva));
    if (nanos !== null) this.acertarOGasto(aberta, nanos);
    if (aberta.operacao === 'imagem') this.fecharAImagem(aberta, reserva);
    else this.fecharOCartao(aberta, reserva, entregue);
    return this.ler(chaveDaPessoa(aberta.pessoa, diaDe(this.agora())), PESSOA_NOVA).cartoes;
  }

  acertarOGasto({ pessoa, rede, grupo, dia, nanos: reservados }, nanos) {
    this.somarGasto(chaveDoGasto(grupo, dia), nanos - reservados, dia);
    this.somarGasto(chaveDaRede(rede, dia), nanos - reservados, dia);
    const chave = chaveDaPessoa(pessoa, dia);
    const antes = this.ler(chave, PESSOA_NOVA);
    this.guardar(chave, { ...antes, nanos: antes.nanos - reservados + nanos }, dia);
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

  fecharAImagem({ pessoa, cartao, dia }, reserva) {
    const chave = chaveDaImagem(pessoa, cartao);
    const antes = this.ler(chave, CARTAO_NOVO);
    if (antes.aberto?.reserva === reserva) this.guardar(chave, { ...antes, aberto: null }, dia);
  }

  devolverOCartao(pessoa, dia) {
    const chave = chaveDaPessoa(pessoa, dia);
    const antes = this.ler(chave, PESSOA_NOVA);
    this.guardar(chave, { ...antes, cartoes: Math.max(antes.cartoes - 1, 0) }, dia);
  }

  limpar() {
    const agora = this.agora();
    const guardados = PREFIXOS_COM_PRAZO.flatMap(prefix => [...this.kv.list({ prefix })]);
    for (const [chave, { ate }] of guardados) if (ate <= agora) this.kv.delete(chave);
    const prazos = guardados.map(([, { ate }]) => ate).filter(ate => ate > agora);
    return prazos.length > 0 ? Math.min(...prazos) : null;
  }
}
