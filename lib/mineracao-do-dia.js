'use strict';

(function (raiz) {
  const IDIOMAS_DA_MINERACAO = Object.freeze(['en', 'ru']);

  const LIMITE_PADRAO = 20;
  const LIMITE_MINIMO = 1;
  const LIMITE_MAXIMO = 100;

  const CHAVES = Object.freeze({
    ajustes: 'pm_auto_miner_settings',
    diario: 'pm_auto_miner_daily',
    ultimoEvento: 'pm_auto_miner_last_event',
    estadoPublicado: 'pm_auto_miner_state_view',
  });

  const MENSAGEM_ESTADO_MUDOU = 'MINERACAO_AUTOMATICA_STATE_CHANGED';
  const TRANCA = 'pm-dia';
  const NIVEL_INICIANTE = 'iniciante';

  function ajustesPadrao() {
    return Object.fromEntries(IDIOMAS_DA_MINERACAO.map(lang => [lang, { enabled: false, dailyLimit: LIMITE_PADRAO }]));
  }

  function diaDe(momento = new Date()) {
    const mes = String(momento.getMonth() + 1).padStart(2, '0');
    const dia = String(momento.getDate()).padStart(2, '0');
    return `${momento.getFullYear()}-${mes}-${dia}`;
  }

  function prenderLimite(valor) {
    return Math.max(LIMITE_MINIMO, Math.min(LIMITE_MAXIMO, Number(valor || LIMITE_PADRAO)));
  }

  function normalizarAjustes(bruto) {
    const padrao = ajustesPadrao();
    return Object.fromEntries(IDIOMAS_DA_MINERACAO.map(lang => [lang, {
      enabled: Boolean(bruto?.[lang]?.enabled),
      dailyLimit: prenderLimite(bruto?.[lang]?.dailyLimit ?? padrao[lang].dailyLimit),
    }]));
  }

  function normalizarDiario(bruto, ajustes, agora = new Date()) {
    const hoje = diaDe(agora);
    const doDia = bruto && bruto.date === hoje ? bruto : null;
    return {
      date: hoje,
      ...Object.fromEntries(IDIOMAS_DA_MINERACAO.map(lang => [lang, {
        count: Math.min(Number(doDia?.[lang]?.count || 0), ajustes[lang].dailyLimit),
      }])),
    };
  }

  function contagemDeHoje(estado, lang, agora = new Date()) {
    if (estado?.daily?.date !== diaDe(agora)) return 0;
    return Number(estado.daily[lang]?.count || 0);
  }

  function ajusteDoIdioma(estado, lang) {
    return estado?.settings?.[lang];
  }

  function noLimiteDeHoje(estado, lang, agora = new Date()) {
    return contagemDeHoje(estado, lang, agora) >= Number(ajusteDoIdioma(estado, lang)?.dailyLimit || 0);
  }

  function idiomasLigados(estado) {
    return IDIOMAS_DA_MINERACAO.filter(lang => ajusteDoIdioma(estado, lang)?.enabled);
  }

  function podeMinerarAgora(estado, lang, agora = new Date()) {
    return Boolean(ajusteDoIdioma(estado, lang)?.enabled) && !noLimiteDeHoje(estado, lang, agora);
  }

  const recusadaPorSerRara = evento => evento?.action === 'skip' && evento.reason === 'fora_do_nivel' && evento.nivel === NIVEL_INICIANTE;

  function ultimaLegendaRaraParaOIniciante({ estado, evento, niveis }, agora = new Date()) {
    const ligados = idiomasLigados(estado);
    return recusadaPorSerRara(evento)
      && ligados.includes(evento.lang)
      && niveis?.[evento.lang] === NIVEL_INICIANTE
      && ligados.every(lang => contagemDeHoje(estado, lang, agora) === 0);
  }

  function impedimentoDe(estado, lang, agora = new Date()) {
    if (!ajusteDoIdioma(estado, lang)?.enabled) return 'disabled';
    if (noLimiteDeHoje(estado, lang, agora)) return 'daily_limit';
    return null;
  }

  function criar({ armazenamento, tranca, relogio, avisar }) {
    const agora = () => new Date(relogio.agora());

    async function lerDoArmazenamento() {
      const dados = await armazenamento.get({ [CHAVES.ajustes]: ajustesPadrao(), [CHAVES.diario]: null });
      const settings = normalizarAjustes(dados[CHAVES.ajustes]);
      return { settings, daily: normalizarDiario(dados[CHAVES.diario], settings, agora()) };
    }

    async function publicar(state) {
      const publicado = { settings: state.settings, daily: state.daily, updatedAt: relogio.agora() };
      await armazenamento.set({ [CHAVES.estadoPublicado]: publicado }).catch(erro => console.warn('[Dia] publicar falhou:', erro?.message));
      avisar({ type: MENSAGEM_ESTADO_MUDOU, state });
    }

    const ler = lerDoArmazenamento;

    const ajustar = parcial => tranca(async () => {
      const atual = await lerDoArmazenamento();
      const settings = normalizarAjustes({
        ...Object.fromEntries(IDIOMAS_DA_MINERACAO.map(lang => [lang, { ...atual.settings[lang], ...(parcial?.[lang] || {}) }])),
      });
      const state = { settings, daily: normalizarDiario(atual.daily, settings, agora()) };
      await armazenamento.set({ [CHAVES.ajustes]: state.settings, [CHAVES.diario]: state.daily });
      await publicar(state);
      return state;
    });

    const minerarSeCouber = (lang, gravar) => tranca(async () => {
      const atual = await lerDoArmazenamento();
      const impedimento = impedimentoDe(atual, lang, agora());
      if (impedimento) return { impedimento, state: atual };

      const frase = await gravar();
      if (!frase) return { impedimento: 'duplicate', state: atual };

      atual.daily[lang].count += 1;
      await armazenamento.set({ [CHAVES.diario]: atual.daily });
      await publicar(atual);
      return { frase, state: atual };
    });

    const virouODia = () => tranca(async () => publicar(await lerDoArmazenamento()));

    function badge(state) {
      const ligados = idiomasLigados(state);
      if (!ligados.length) return null;

      const total = ligados.reduce((soma, lang) => soma + contagemDeHoje(state, lang, agora()), 0);
      const todosNoLimite = ligados.every(lang => noLimiteDeHoje(state, lang, agora()));
      return {
        texto: String(total),
        titulo: todosNoLimite ? raiz.textoDaVoz('MIN-09.noLimite') : raiz.textoDaVoz('MIN-09.contador', { n: total }),
      };
    }

    return Object.freeze({ ler, ajustar, minerarSeCouber, virouODia, badge });
  }

  raiz.MineracaoDoDia = Object.freeze({
    IDIOMAS_DA_MINERACAO,
    CHAVES,
    MENSAGEM_ESTADO_MUDOU,
    TRANCA,
    criar,
    normalizarAjustes,
    normalizarDiario,
    impedimentoDe,
    diaDe,
    contagemDeHoje,
    noLimiteDeHoje,
    idiomasLigados,
    podeMinerarAgora,
    ultimaLegendaRaraParaOIniciante,
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
