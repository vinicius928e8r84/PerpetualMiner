'use strict';

(function (raiz) {
  const PASSO = Object.freeze({
    ANTES: 'antes', LENDO: 'lendo', PEDIR: 'pedir', PEDINDO: 'pedindo', PROCURANDO: 'procurando',
    ACHOU: 'achou', NAO_ACHOU: 'nao_achou', SEM_ABRIDOR: 'sem_abridor',
  });
  const PEDIDO = Object.freeze({
    LIGOU: 'ligou', PERMISSAO: 'permissao', PERMITIR: 'permitir', RESPONDEU: 'respondeu',
    TENTAR: 'tentar', CONFERIU: 'conferiu', AGORA_NAO: 'agoraNao',
  });
  const COM_PROBLEMA = [PASSO.NAO_ACHOU, PASSO.SEM_ABRIDOR];
  const DO_RESULTADO = { achou: PASSO.ACHOU, nao_achou: PASSO.NAO_ACHOU };

  const conversaInicial = () => ({ fase: PASSO.ANTES, detalhe: '', agoraNao: false, recusada: false });
  const procurando = estado => ({ ...estado, fase: PASSO.PROCURANDO, detalhe: '' });

  const estaEm = (estado, ...fases) => fases.includes(estado.fase);
  const naFase = (estado, fases, novoEstado) => (estaEm(estado, ...fases) ? novoEstado : estado);

  function aoLerAPermissao(estado, evento) {
    if (!estaEm(estado, PASSO.LENDO)) return estado;
    return evento.tem ? procurando(estado) : { ...estado, fase: PASSO.PEDIR };
  }

  function aoResponderAPermissao(estado, evento) {
    if (!estaEm(estado, PASSO.PEDINDO)) return estado;
    return evento.dada ? procurando(estado) : { ...estado, fase: PASSO.PEDIR, recusada: true };
  }

  function aoConferirOAbridor(estado, evento) {
    if (!estaEm(estado, PASSO.PROCURANDO)) return estado;
    if (evento.resultado === 'sem_permissao') return { ...estado, fase: PASSO.PEDIR };
    return { fase: DO_RESULTADO[evento.resultado] ?? PASSO.SEM_ABRIDOR, detalhe: evento.detalhe || '', agoraNao: false, recusada: false };
  }

  const DEPOIS_DO_PEDIDO = new Map([
    [PEDIDO.AGORA_NAO, (estado, evento) => ({ ...estado, agoraNao: evento.valor === true })],
    [PEDIDO.LIGOU, estado => naFase(estado, [PASSO.ANTES], { ...estado, fase: PASSO.LENDO })],
    [PEDIDO.PERMISSAO, aoLerAPermissao],
    [PEDIDO.PERMITIR, estado => naFase(estado, [PASSO.PEDIR], { ...estado, fase: PASSO.PEDINDO })],
    [PEDIDO.RESPONDEU, aoResponderAPermissao],
    [PEDIDO.TENTAR, estado => naFase(estado, COM_PROBLEMA, procurando(estado))],
    [PEDIDO.CONFERIU, aoConferirOAbridor],
  ]);

  function proximaConversa(estado, evento) {
    const depois = DEPOIS_DO_PEDIDO.get(evento.tipo);
    return depois ? depois(estado, evento) : estado;
  }

  const resolvido = estado => estado.fase === PASSO.ACHOU || estado.agoraNao;

  const respondida = estado => resolvido(estado) || COM_PROBLEMA.includes(estado.fase);

  function acoes(estado) {
    const pedir = estado.fase === PASSO.PEDIR || estado.fase === PASSO.PEDINDO;
    const tentar = COM_PROBLEMA.includes(estado.fase);
    return { permitir: pedir, ocupado: estado.fase === PASSO.PEDINDO, tentar, agoraNao: !estado.agoraNao && (pedir || tentar) };
  }

  function criar({ abridor, storage }) {
    const { RESULTADO } = abridor;
    let conversa = conversaInicial();
    const ouvintes = new Set();
    let iniciada = false;

    function despachar(tipo, dados = {}) {
      const antes = conversa;
      conversa = proximaConversa(conversa, { tipo, ...dados });
      if (conversa === antes) return;
      ouvintes.forEach(ouvinte => ouvinte());
      if (conversa.fase === antes.fase) return;
      if (conversa.fase === PASSO.LENDO) {
        abridor.temPermissao().catch(() => false).then(tem => despachar(PEDIDO.PERMISSAO, { tem }));
      } else if (conversa.fase === PASSO.PROCURANDO) {
        abridor.conferirOAnki().then(async ({ resultado, detalhe }) => {
          if (resultado !== RESULTADO.SEM_PERMISSAO && conversa.agoraNao) await abridor.guardarAgoraNao(false);
          despachar(PEDIDO.CONFERIU, { resultado, detalhe });
        });
      }
    }

    function iniciar() {
      if (iniciada) return;
      iniciada = true;
      abridor.lerAgoraNao().then(valor => despachar(PEDIDO.AGORA_NAO, { valor }), () => {});
      storage.onChanged.addListener((mudancas, area) => {
        if (area === 'local' && 'pm_abridor' in mudancas) despachar(PEDIDO.AGORA_NAO, { valor: mudancas.pm_abridor.newValue?.agoraNao === true });
      });
    }

    function permitir() {
      if (conversa.fase !== PASSO.PEDIR) return;
      const pedido = abridor.pedirPermissao();
      despachar(PEDIDO.PERMITIR);
      pedido.then(dada => despachar(PEDIDO.RESPONDEU, { dada }));
    }

    function agoraNao() {
      despachar(PEDIDO.AGORA_NAO, { valor: true });
      abridor.guardarAgoraNao(true);
    }

    return {
      estado: () => conversa,
      resolvido: () => resolvido(conversa),
      respondida: () => respondida(conversa),
      ouvir: ouvinte => ouvintes.add(ouvinte),
      despachar, iniciar, permitir, agoraNao,
      ligou: () => despachar(PEDIDO.LIGOU),
      tentar: () => despachar(PEDIDO.TENTAR),
    };
  }

  raiz.ConversaComOAbridor = Object.freeze({ FASE: PASSO, EVENTO: PEDIDO, inicial: conversaInicial, proxima: proximaConversa, resolvido, acoes, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
