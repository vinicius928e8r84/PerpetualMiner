'use strict';

(function (raiz) {
  const FORMATO = 2;
  const { FiltroDoRelato, MineracaoDoDia, AjustesDeEnvio, Atalhos, RelatoDoLog, RelatoAnexos } = raiz;

  const POR_ONDE = Object.freeze(['lugar-fixo', 'aviso-de-erro', 'frase-errada', 'frase-da-lista', 'atalho', 'site-sem-suporte']);
  const AREAS = Object.freeze([
    'overlay', 'popup', 'minerar-foto',
    'painel/frases', 'painel/anki', 'painel/anki/custos', 'painel/anki/baralhos', 'painel/anki/vocabulario', 'painel/anki/ajustes',
    'painel/configuracoes', ...['conta', 'atalhos', 'ia', 'chave', 'anki', 'aparencia', 'perigo'].map(secao => `painel/configuracoes/${secao}`),
  ]);

  const CHAVES_DO_ARMAZENAMENTO = Object.freeze([
    MineracaoDoDia.CHAVES.ajustes, MineracaoDoDia.CHAVES.diario, MineracaoDoDia.CHAVES.ultimoEvento,
    'pm_boas_vindas', 'pm_anki_ja_conectou', AjustesDeEnvio.CHAVE, 'geminiApiKey', 'pm_chave_openai', 'pm_user_info',
    'pm_atalho_legenda', 'pm_atalho', 'pm_atalho_reportar', 'pm_envio',
  ]);

  const FORMAS = Object.freeze({
    versao: /^\d{1,4}(?:\.\d{1,4}){0,3}$/,
    idioma: /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/,
    codigoDaVoz: /^[A-Z]{3}-\d{1,3}$/,
    palavra: /^[a-z][a-z0-9_]{0,39}$/,
    rotuloDeAtalho: /^[\p{L}\p{N}+ ]{1,30}$/u,
    tag: /^[A-Za-z][A-Za-z0-9-]{0,29}$/,
  });

  const SISTEMAS = Object.freeze([[/Android/, 'Android'], [/CrOS/, 'ChromeOS'], [/Windows/, 'Windows'], [/Macintosh|Mac OS X/, 'macOS'], [/Linux/, 'Linux']]);
  const TEMAS = Object.freeze(['escuro', 'claro']);
  const IDIOMAS = MineracaoDoDia.IDIOMAS_DA_MINERACAO;
  const { CODIGOS_DOS_IDIOMAS } = raiz;
  const IMAGENS = Object.freeze({ [AjustesDeEnvio.IMAGENS.FOTO_REAL]: 'foto-real', [AjustesDeEnvio.IMAGENS.GERADA_POR_IA]: 'gerada-por-ia' });
  const SOTAQUES = Object.freeze(Object.values(AjustesDeEnvio.SOTAQUES).flat().map(([tld]) => tld));
  const LIMITE_DOS_CODIGOS = 5;
  const TETO_DE_NUMERO = 99999;
  const FONTES_DO_VIDEO = Object.freeze(['youtube', 'netflix', 'primevideo', 'max', 'disneyplus', 'starplus', 'kinopoisk', 'web']);
  const LEITORES_DA_LEGENDA = Object.freeze(['tabela', 'faixa-nativa', 'visual', 'nenhum']);
  const BOTOES_DO_VIDEO = Object.freeze(['no-player', 'no-canto']);
  const RESULTADOS_SEM_CODIGO = Object.freeze(['sem-resposta']);
  const PALAVRAS_DA_FRASE = Object.freeze(['auto', 'termo']);
  const ESTADOS_DA_FRASE = Object.freeze(['enviada', 'pendente']);
  const ESTADOS_DOS_QUADROS = Object.freeze(['carregando', 'falhou', 'desligada', 'ligada', 'no_limite', 'esperando_o_anki']);
  const AVISOS_DO_POPUP = Object.freeze(['POP-16', 'POP-17']);
  const ESTADOS_DO_PASSO = Object.freeze(['falhou', 'esperando']);
  const ESTADOS_DA_FOTO = Object.freeze(['lida', 'falhou']);
  const TIPOS_DA_FOTO = Object.freeze(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);
  const TELA_DA_BOAS_VINDAS = /^boas-vindas\/passo-\d{1,2}$/;
  const TETO_DO_TAMANHO_DA_FOTO = 99999999;
  const TETO_DE_FOTOS = 10;
  const TETO_DO_TEMPO_DO_VIDEO = 864000;
  const CAPTURA_EM_JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
  const TETO_DA_CAPTURA_EM_BYTES = 2 * 1024 * 1024;
  const LIMITES = Object.freeze({
    endereco: 2048, legenda: 1000, tentativa: 500, frase: 1000, palavras: 20, palavra: 100, contexto: 300, fonteDoContexto: 100,
    elementosDaForma: 4, classes: 10, classe: 80, atributos: 20, atributo: 60,
  });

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
    const passos = (raiz.Configuracao?.PASSOS || []).map(passo => passo.id);
    return {
      passo: dentroDe([...passos, 'pronto'], fontes.boasVindas?.passo),
      terminou: armazenamento.pm_boas_vindas?.concluida === true,
      jaConectouAoAnki: armazenamento.pm_anki_ja_conectou === true,
      ...doEstadoDoPasso(fontes.boasVindas),
    };
  }

  function doEstadoDoPasso(boasVindas) {
    const estadoDoPasso = dentroDe(ESTADOS_DO_PASSO, boasVindas?.estadoDoPasso);
    return estadoDoPasso ? semVazios({ estadoDoPasso, codigo: comForma(FORMAS.codigoDaVoz, boasVindas.codigo) }) : {};
  }

  function daConexao(conexao) {
    return {
      respondeu: logico(conexao?.respondeu),
      versao: comForma(FORMAS.versao, conexao?.versao),
      pareada: logico(conexao?.pareada),
      perfilEscolhido: logico(conexao?.perfilEscolhido),
      outrasCopias: numero(conexao?.outrasCopias),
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
    const modo = ia?.planoDoChatGPT === null ? null : ia?.planoDoChatGPT === true ? 'plano-do-chatgpt' : comChave ? 'chave-da-openai' : 'nenhum';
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
    const { LEGENDA, SELECAO, REPORTAR } = Atalhos.ACOES;
    return {
      legenda: doAtalho(armazenamento, 'pm_atalho_legenda', Atalhos.ATALHOS_PADRAO[LEGENDA]),
      selecao: doAtalho(armazenamento, 'pm_atalho', Atalhos.ATALHOS_PADRAO[SELECAO]),
      reportar: doAtalho(armazenamento, 'pm_atalho_reportar', Atalhos.ATALHOS_PADRAO[REPORTAR]),
    };
  }

  const cortar = (valor, limite) => (typeof valor === 'string' && valor ? [...valor].slice(0, limite).join('') : null);
  const semVazios = objeto => Object.fromEntries(Object.entries(objeto).filter(([, valor]) => valor !== null && valor !== undefined));
  const listaDe = (valor, limite) => (Array.isArray(valor) ? valor.slice(0, limite) : []);
  const textosDe = (valor, itens, tamanho) => listaDe(valor, itens).map(texto => cortar(texto, tamanho)).filter(Boolean);
  const segundos = valor => (Number.isFinite(valor) ? Math.min(TETO_DO_TEMPO_DO_VIDEO, Math.max(0, Math.round(valor * 10) / 10)) : null);

  function daVideo(dados) {
    const video = dados || {};
    return {
      fonte: dentroDe(FONTES_DO_VIDEO, video.fonte),
      leitor: dentroDe(LEITORES_DA_LEGENDA, video.leitor),
      haVideo: logico(video.haVideo),
      videos: numero(video.videos),
      telaCheia: logico(video.telaCheia),
      tocando: logico(video.tocando),
      idiomaDaCaptura: dentroDe(CODIGOS_DOS_IDIOMAS, video.idiomaDaCaptura),
      ultimaTentativa: dentroDe(RESULTADOS_SEM_CODIGO, video.ultimaTentativa) ?? comForma(FORMAS.codigoDaVoz, video.ultimaTentativa),
      botao: dentroDe(BOTOES_DO_VIDEO, video.botao),
      ...(video.tentado && { tentado: doQueFoiTentado(video.tentado) }),
    };
  }

  function doQueFoiTentado(tentado) {
    return { tabela: logico(tentado.tabela), haviaTrack: logico(tentado.haviaTrack), candidatosVisuais: numero(tentado.candidatosVisuais) };
  }

  function doPopup(dados) {
    return {
      quadrosDaMineracao: porIdioma(lang => dentroDe(ESTADOS_DOS_QUADROS, dados.quadrosDaMineracao?.[lang])),
      aviso: dentroDe(AVISOS_DO_POPUP, dados.aviso),
    };
  }

  function daFoto(foto) {
    const estado = dentroDe(ESTADOS_DA_FOTO, foto?.estado);
    return {
      estado,
      codigo: estado === 'falhou' ? comForma(FORMAS.codigoDaVoz, foto.codigo) : null,
      tipo: dentroDe(TIPOS_DA_FOTO, foto?.tipo),
      tamanho: Number.isFinite(foto?.tamanho) ? Math.min(TETO_DO_TAMANHO_DA_FOTO, Math.max(0, Math.trunc(foto.tamanho))) : null,
    };
  }

  function dasFotos(fotos) {
    const lista = Array.isArray(fotos) ? fotos : [];
    return { quantas: numero(lista.length), itens: lista.slice(0, TETO_DE_FOTOS).map(daFoto) };
  }

  function daFormaDoElemento(elemento) {
    const tag = comForma(FORMAS.tag, elemento?.tag);
    return tag && { tag, classes: textosDe(elemento.classes, LIMITES.classes, LIMITES.classe), atributos: textosDe(elemento.atributos, LIMITES.atributos, LIMITES.atributo) };
  }

  function daLegendaPrivada(legenda) {
    const texto = cortar(legenda?.texto, LIMITES.legenda);
    if (!texto) return null;
    return { texto, forma: listaDe(legenda.forma, LIMITES.elementosDaForma).map(daFormaDoElemento).filter(Boolean) };
  }

  function daFrasePrivada(frase) {
    const texto = cortar(frase?.texto, LIMITES.frase);
    if (!texto) return null;
    const contexto = semVazios({
      fonte: cortar(frase.contexto?.fonte, LIMITES.fonteDoContexto),
      titulo: cortar(frase.contexto?.titulo, LIMITES.contexto),
      detalhe: cortar(frase.contexto?.detalhe, LIMITES.contexto),
    });
    return { texto, palavras: textosDe(frase.palavras, LIMITES.palavras, LIMITES.palavra), contexto };
  }

  function daFrasePublica(frase) {
    return {
      fonte: dentroDe(FONTES_DO_VIDEO, frase?.fonte),
      idioma: dentroDe(CODIGOS_DOS_IDIOMAS, frase?.idioma),
      palavra: dentroDe(PALAVRAS_DA_FRASE, frase?.palavra),
      estado: dentroDe(ESTADOS_DA_FRASE, frase?.estado),
      termos: numero(frase?.termos),
    };
  }

  function tempoDoVideoPrivado(tempo) {
    const medido = semVazios({ atual: segundos(tempo?.atual), duracao: segundos(tempo?.duracao) });
    return Object.keys(medido).length ? medido : null;
  }

  function privadoDoVideo(dados) {
    const privado = dados || {};
    return semVazios({
      endereco: cortar(privado.endereco, LIMITES.endereco),
      legenda: daLegendaPrivada(privado.legenda),
      tempoDoVideo: tempoDoVideoPrivado(privado.tempoDoVideo),
      ultimaTentativaDeMinerar: cortar(privado.ultimaTentativaDeMinerar, LIMITES.tentativa),
      frase: daFrasePrivada(privado.frase),
    });
  }

  const bytesDoBase64 = dataUrl => Math.floor((dataUrl.length - dataUrl.indexOf(',') - 1) * 3 / 4);

  function daCaptura(captura) {
    const valida = typeof captura === 'string' && CAPTURA_EM_JPEG.test(captura) && bytesDoBase64(captura) <= TETO_DA_CAPTURA_EM_BYTES;
    return valida ? captura : null;
  }

  function daOrigem(origem) {
    const area = dentroDe(AREAS, origem?.tela) || comForma(TELA_DA_BOAS_VINDAS, origem?.tela) || 'outra';
    return { tela: area, por: dentroDe(POR_ONDE, origem?.por), ...(comForma(FORMAS.codigoDaVoz, origem?.codigo) && { codigo: origem.codigo }) };
  }

  function doQueSeViu({ video, frase, popup, fotos }) {
    return semVazios({ video: video && daVideo(video.publico), frase: frase && daFrasePublica(frase.publico), popup: popup && doPopup(popup), fotos: fotos && dasFotos(fotos) });
  }

  function montarPublico({ origem, ambiente, fontes, video, frase, popup, fotos, agora, cliqueEm }) {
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
      ...RelatoDoLog.publicoDoLog(fontes.log, { agora, areas: AREAS, cliqueEm }),
      hora: aoMinuto(agora),
      ...doQueSeViu({ video, frase, popup, fotos }),
    };
  }

  function dosAnexos(anexos) {
    const aceitos = RelatoAnexos.doCorpo(anexos);
    return aceitos.length ? { anexos: aceitos } : {};
  }

  function montarPrivado({ fontes, video, frase, anexos, captura }) {
    return {
      ...RelatoDoLog.privadoDoLog(fontes.log),
      ...(video && privadoDoVideo(video.privado)),
      ...semVazios({ frase: frase && daFrasePrivada(frase.privado), captura: daCaptura(captura) }),
      ...dosAnexos(anexos),
    };
  }

  function montar({ instalacao, descricao, origem, ambiente, fontes = {}, video = null, frase = null, popup = null, fotos = null, anexos = [], captura = null, agora, cliqueEm }) {
    return {
      formato: FORMATO,
      instalacao,
      publico: montarPublico({ origem, ambiente, fontes, video, frase, popup, fotos, agora, cliqueEm }),
      privado: montarPrivado({ fontes, video, frase, anexos, captura }),
      descricao: FiltroDoRelato.filtrar(descricao).texto,
    };
  }

  function ambienteDoContexto({ janela, tema }) {
    return { versao: chrome.runtime.getManifest().version, agente: navigator.userAgent, idioma: navigator.language, janela, tema };
  }

  raiz.RelatoMontagem = Object.freeze({ FORMATO, POR_ONDE, AREAS, ESTADOS_DOS_QUADROS, CHAVES_DO_ARMAZENAMENTO, montar, ambienteDoContexto });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
