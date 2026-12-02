'use strict';

(function (raiz) {
  const FORMATO = 1;
  const { FiltroDoRelato, MineracaoDoDia, AjustesDeEnvio, Atalhos } = raiz;

  const POR_ONDE = Object.freeze(['lugar-fixo', 'aviso-de-erro', 'frase-errada', 'frase-da-lista', 'atalho', 'site-sem-suporte']);
  const TELAS = Object.freeze(['overlay', 'popup', 'minerar-foto', 'boas-vindas', 'painel']);
  const AREAS_DO_PAINEL = Object.freeze([
    'painel/frases', 'painel/anki', 'painel/anki/custos', 'painel/anki/baralhos', 'painel/anki/vocabulario', 'painel/anki/ajustes',
    'painel/configuracoes', ...['conta', 'atalhos', 'ia', 'chave', 'anki', 'aparencia', 'perigo'].map(secao => `painel/configuracoes/${secao}`),
  ]);
  const PASSOS_DA_BOAS_VINDAS = Object.freeze(Array.from({ length: 9 }, (_, i) => `boas-vindas/passo-${i + 1}`));
  const AREAS = Object.freeze([...TELAS.filter(tela => tela !== 'painel'), ...AREAS_DO_PAINEL, ...PASSOS_DA_BOAS_VINDAS]);

  const CHAVES_DO_ARMAZENAMENTO = Object.freeze([
    MineracaoDoDia.CHAVES.ajustes, MineracaoDoDia.CHAVES.diario, MineracaoDoDia.CHAVES.ultimoEvento,
    'pm_boas_vindas', 'pm_anki_ja_conectou', AjustesDeEnvio.CHAVE, 'geminiApiKey', 'pm_chave_openai', 'pm_user_info',
    'pm_atalho_legenda', 'pm_atalho',
  ]);

  const FORMAS = Object.freeze({
    versao: /^\d{1,4}(?:\.\d{1,4}){0,3}$/,
    idioma: /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/,
    codigoDaVoz: /^[A-Z]{3}-\d{1,3}$/,
    palavra: /^[a-z][a-z0-9_]{0,39}$/,
    rotuloDeAtalho: /^[\p{L}\p{N}+ ]{1,30}$/u,
  });

  const SISTEMAS = Object.freeze([[/Android/, 'Android'], [/CrOS/, 'ChromeOS'], [/Windows/, 'Windows'], [/Macintosh|Mac OS X/, 'macOS'], [/Linux/, 'Linux']]);
  const TEMAS = Object.freeze(['escuro', 'claro']);
  const IDIOMAS = MineracaoDoDia.IDIOMAS_DA_MINERACAO;
  const IMAGENS = Object.freeze({ [AjustesDeEnvio.IMAGENS.FOTO_REAL]: 'foto-real', [AjustesDeEnvio.IMAGENS.GERADA_POR_IA]: 'gerada-por-ia' });
  const SOTAQUES = Object.freeze(Object.values(AjustesDeEnvio.SOTAQUES).flat().map(([tld]) => tld));
  const LIMITE_DOS_CODIGOS = 5;
  const TETO_DE_NUMERO = 99999;

  const dentroDe = (lista, valor) => (lista.includes(valor) ? valor : null);
  const comForma = (forma, valor) => (typeof valor === 'string' && forma.test(valor) ? valor : null);
  const numero = valor => (Number.isFinite(valor) ? Math.min(TETO_DE_NUMERO, Math.max(0, Math.trunc(valor))) : null);
  const logico = valor => (typeof valor === 'boolean' ? valor : null);
  const porIdioma = ler => Object.fromEntries(IDIOMAS.map(lang => [lang, ler(lang)]));
  const aoMinuto = momento => `${new Date(momento).toISOString().slice(0, 16)}Z`;

  function doChrome(agente) {
    const [, maior] = /Chrome\/(\d{1,4})\./.exec(agente || '') || [];
    return { chrome: maior ? Number(maior) : null, sistema: SISTEMAS.find(([forma]) => forma.test(agente || ''))?.[1] || 'outro' };
  }

  function daJanela(janela) {
    return { largura: numero(janela?.largura), altura: numero(janela?.altura) };
  }

  function daMineracao(armazenamento, agora) {
    const [ajustes, diario] = [MineracaoDoDia.CHAVES.ajustes, MineracaoDoDia.CHAVES.diario].map(chave => armazenamento[chave]);
    const normalizados = MineracaoDoDia.normalizarAjustes(ajustes);
    const hoje = MineracaoDoDia.normalizarDiario(diario, normalizados, new Date(agora));
    const evento = armazenamento[MineracaoDoDia.CHAVES.ultimoEvento];
    return {
      ...porIdioma(lang => ({ ligada: normalizados[lang].enabled, hoje: hoje[lang].count, limite: normalizados[lang].dailyLimit })),
      ultimoEvento: evento && typeof evento === 'object' ? {
        quando: Number.isFinite(evento.at) ? aoMinuto(evento.at) : null,
        acao: dentroDe(['saved', 'skip'], evento.action),
        motivo: comForma(FORMAS.palavra, evento.reason),
        idioma: dentroDe(IDIOMAS, evento.lang),
      } : null,
    };
  }

  function daBoasVindas(armazenamento, fontes) {
    const passos = raiz.Configuracao.PASSOS.map(passo => passo.id);
    return {
      passo: dentroDe([...passos, 'pronto'], fontes.boasVindas?.passo),
      terminou: armazenamento.pm_boas_vindas?.concluida === true,
      jaConectouAoAnki: armazenamento.pm_anki_ja_conectou === true,
    };
  }

  function daConexao(conexao) {
    return {
      respondeu: logico(conexao?.respondeu),
      versao: comForma(FORMAS.versao, conexao?.versao),
      pareada: logico(conexao?.pareada),
      perfilEscolhido: logico(conexao?.perfilEscolhido),
    };
  }

  function doEnvio(envio) {
    if (!envio) return null;
    return {
      etapa: comForma(FORMAS.palavra, envio.etapa),
      terminouComo: comForma(FORMAS.palavra, envio.terminouComo),
      cartoes: numero(envio.cartoes),
      falhas: numero(envio.falhas),
      codigos: (Array.isArray(envio.codigos) ? envio.codigos : []).map(codigo => comForma(FORMAS.palavra, codigo)).filter(Boolean).slice(0, LIMITE_DOS_CODIGOS),
    };
  }

  function dosAjustesDeEnvio(armazenamento) {
    const ajustes = AjustesDeEnvio.normalizar(armazenamento[AjustesDeEnvio.CHAVE]);
    return porIdioma(lang => ({
      nivel: dentroDe(AjustesDeEnvio.NIVEIS, ajustes[lang].nivel),
      imagens: IMAGENS[ajustes[lang].imageSource] || null,
      vozDaPalavra: dentroDe(SOTAQUES, ajustes[lang].ttsWordTld),
      vozDaFrase: dentroDe(SOTAQUES, ajustes[lang].ttsPhraseTld),
      reserva: dentroDe(AjustesDeEnvio.RESERVAS, ajustes[lang].ttsReserva),
      frente: dentroDe(AjustesDeEnvio.FRENTES, ajustes[lang].frente),
    }));
  }

  function daIA(armazenamento, ia) {
    const comChave = Boolean(armazenamento.pm_chave_openai?.ultimos4);
    const modo = ia?.planoDoChatGPT === true ? 'plano-do-chatgpt' : comChave ? 'chave-da-openai' : 'nenhum';
    return { modo, geminiConfigurado: Boolean(armazenamento.geminiApiKey) };
  }

  function daConta(armazenamento, sync) {
    return {
      entrou: Boolean(armazenamento.pm_user_info),
      sync: sync ? { estado: comForma(FORMAS.palavra, sync.estado), codigo: comForma(FORMAS.palavra, sync.codigo) } : null,
    };
  }

  function doAtalho(armazenamento, chave, padrao) {
    const gravado = chave in armazenamento ? armazenamento[chave] : padrao;
    return comForma(FORMAS.rotuloDeAtalho, gravado?.label);
  }

  function dosAtalhos(armazenamento) {
    const { LEGENDA, SELECAO } = Atalhos.ACOES;
    return {
      legenda: doAtalho(armazenamento, 'pm_atalho_legenda', Atalhos.ATALHOS_PADRAO[LEGENDA]),
      selecao: doAtalho(armazenamento, 'pm_atalho', Atalhos.ATALHOS_PADRAO[SELECAO]),
    };
  }

  function daOrigem(origem) {
    const area = dentroDe(AREAS, origem?.tela) || 'outra';
    return { tela: area, por: dentroDe(POR_ONDE, origem?.por), ...(comForma(FORMAS.codigoDaVoz, origem?.codigo) && { codigo: origem.codigo }) };
  }

  function montarPublico({ origem, ambiente, fontes, agora }) {
    const armazenamento = fontes.armazenamento || {};
    return {
      versao: comForma(FORMAS.versao, ambiente?.versao),
      navegador: doChrome(ambiente?.agente),
      idioma: comForma(FORMAS.idioma, ambiente?.idioma),
      janela: daJanela(ambiente?.janela),
      tema: dentroDe(TEMAS, ambiente?.tema),
      ...daOrigem(origem),
      mineracaoAutomatica: daMineracao(armazenamento, agora),
      boasVindas: daBoasVindas(armazenamento, fontes),
      conexao: daConexao(fontes.conexao),
      envio: doEnvio(fontes.envio),
      ajustesDeEnvio: dosAjustesDeEnvio(armazenamento),
      ia: daIA(armazenamento, fontes.ia),
      conta: daConta(armazenamento, fontes.sync),
      atalhos: dosAtalhos(armazenamento),
      hora: aoMinuto(agora),
    };
  }

  function montar({ instalacao, descricao, origem, ambiente, fontes = {}, agora }) {
    return {
      formato: FORMATO,
      instalacao,
      publico: montarPublico({ origem, ambiente, fontes, agora }),
      privado: {},
      descricao: FiltroDoRelato.filtrar(descricao).texto,
    };
  }

  raiz.RelatoMontagem = Object.freeze({ FORMATO, POR_ONDE, AREAS, CHAVES_DO_ARMAZENAMENTO, montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
