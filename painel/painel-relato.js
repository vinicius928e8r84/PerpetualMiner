'use strict';

(function (raiz) {
  const { textoDaVoz, Atalhos, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoDaFrase, RelatoEnvio, RelatoFila, RelatoGuardado, RelatoCaptura, Shell, Conta, ConexaoAnki, Configuracao, ConversaComOAnki, PedidoAoAnki, LogRecenteDoContexto } = raiz;
  const { RESULTADO } = RelatoEnvio;
  const { MENSAGEM } = RelatoFila;
  const { SITUACAO } = ConexaoAnki;

  const porId = id => document.getElementById(id);
  const gravado = RelatoGravado.criar(chrome.storage.local);
  const PRAZO_DO_PLANO_MS = 2000;

  let passoDaBoasVindas = null;
  Configuracao.acompanhar(retrato => { passoDaBoasVindas = retrato.passoQueFalta; });

  function ambienteDoPainel() {
    return {
      versao: chrome.runtime.getManifest().version,
      agente: navigator.userAgent,
      idioma: navigator.language,
      janela: { largura: window.innerWidth, altura: window.innerHeight },
      tema: document.documentElement.getAttribute('data-tema'),
    };
  }

  function daConexao() {
    const saude = ConexaoAnki.saude();
    const pareamento = ConexaoAnki.pareamento();
    const situacao = ConexaoAnki.situacao();
    return {
      respondeu: situacao === SITUACAO.CONECTANDO ? null : situacao === SITUACAO.LIGADA,
      versao: saude?.versao ?? null,
      pareada: pareamento === null ? null : pareamento === 'pareada',
      perfilEscolhido: saude ? Boolean(saude.perfil) : null,
      outrasCopias: saude ? saude.outrasCopias : null,
    };
  }

  function doEnvio(armazenamento) {
    const acompanhado = raiz.Envio?.paraORelato();
    if (acompanhado) return acompanhado;
    const envios = armazenamento.pm_envio?.envios;
    if (!Array.isArray(envios) || !envios.length) return null;
    const cartoes = envios.reduce((soma, { ids }) => soma + (Array.isArray(ids) ? ids.length : 0), 0);
    return { etapa: null, terminouComo: null, cartoes, falhas: null, codigos: [] };
  }

  async function daIA() {
    const situacao = ConexaoAnki.situacao();
    if (situacao === SITUACAO.CONECTANDO) return { planoDoChatGPT: null };
    if (situacao !== SITUACAO.LIGADA) return { planoDoChatGPT: false };
    const { status, dados } = await ConversaComOAnki.pedir(PedidoAoAnki.estadoDoChatGPT(), { prazoMs: PRAZO_DO_PLANO_MS });
    return { planoDoChatGPT: status === 200 && typeof dados?.conectada === 'boolean' ? dados.conectada : null };
  }

  async function lerAsFontes(doPasso) {
    const armazenamento = await chrome.storage.local.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO);
    return {
      armazenamento,
      conexao: daConexao(),
      envio: doEnvio(armazenamento),
      sync: Conta.sincronizacaoAtual(),
      boasVindas: { passo: passoDaBoasVindas, ...doPasso },
      ia: await daIA(),
      log: await LogRecenteDoContexto.ler(),
    };
  }

  async function montarORelato(descricao, { por, codigo, frase, tela, doPasso, anexos, captura, cliqueEm }) {
    return RelatoMontagem.montar({
      instalacao: await gravado.instalacao(),
      descricao,
      origem: { tela: tela ?? Shell.telaAtual(), por, codigo },
      ambiente: ambienteDoPainel(),
      fontes: await lerAsFontes(doPasso),
      frase,
      anexos,
      captura,
      agora: Date.now(),
      cliqueEm,
    });
  }

  function avisarDoResultado(resposta) {
    if (resposta.resultado === RESULTADO.ENVIADO) {
      const ligacao = resposta.url ? { rotulo: textoDaVoz('REL-04.ver'), href: resposta.url } : null;
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'), { ligacao });
    } else if (resposta.resultado === RESULTADO.EM_REVISAO) {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'));
    } else if (resposta.resultado === RelatoFila.GUARDADO) {
      Veio.mostrarToastDeSucesso(RelatoGuardado.textoDoGuardado(resposta, textoDaVoz));
    } else {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.naoDeu'), { tom: 'erro' });
    }
  }

  async function pedirAoFundo(pedido) {
    try {
      const resposta = await chrome.runtime.sendMessage(pedido);
      return resposta?.ok === true ? resposta : null;
    } catch {
      return null;
    }
  }

  async function enviar(descricao, deOnde) {
    try {
      const resposta = await pedirAoFundo({ type: MENSAGEM.ENVIAR, relato: await montarORelato(descricao, deOnde) });
      avisarDoResultado(resposta?.desfecho ?? { resultado: RESULTADO.INDISPONIVEL });
    } catch {
      avisarDoResultado({ resultado: RESULTADO.INDISPONIVEL });
    }
  }

  async function abrirDepoisDaCaptura({ frase = null, tela = null, doPasso = null, codigo = null, por = frase ? 'frase-da-lista' : 'lugar-fixo' } = {}) {
    const cliqueEm = Date.now();
    const captura = await RelatoCaptura.pedir();
    const deOnde = { por, codigo, frase: frase && RelatoDaFrase.montar(frase), tela, doPasso, captura, cliqueEm };
    CaixinhaDeRelato.abrir({
      textos: CaixinhaDeRelato.textosDaVoz(textoDaVoz),
      consentido: await gravado.consentiu(),
      aoConsentir: () => gravado.consentir(),
      aoEnviar: (descricao, anexos) => enviar(descricao, { ...deOnde, anexos }),
    });
  }

  const abrir = RelatoCaptura.umPedidoPorVez(abrirDepoisDaCaptura);

  const semModalAberto = () => !document.querySelector('.veio-scrim:not([hidden])');
  let daTelaDaFrente = () => null;

  let guardados = 0;
  let faixa = null;

  const tentarAgora = () => pedirAoFundo({ type: MENSAGEM.TENTAR_AGORA });

  function montarAFaixa() {
    const aviso = Veio.montarAviso({
      texto: '',
      tom: 'info',
      acao: { rotulo: textoDaVoz('REL-05.tentarAgora'), aoUsar: tentarAgora },
      fechavel: false,
    });
    aviso.id = 'relato-faixa';
    aviso.classList.add('relato-faixa');
    document.querySelector('.shell-conteudo').prepend(aviso);
    return aviso;
  }

  function desenharAFila() {
    const texto = guardados ? textoDaVoz('REL-05.guardados', { n: guardados }) : '';
    porId('relato-selo').hidden = guardados === 0;
    porId('relato-selo').textContent = guardados || '';
    porId('relato-guardados-descricao').textContent = texto;
    if (!guardados) {
      faixa?.remove();
      faixa = null;
      return;
    }
    faixa ??= montarAFaixa();
    faixa.querySelector('.veio-aviso__texto').textContent = texto;
  }

  function guardarAContagem(valor) {
    const novo = RelatoFila.quantos(valor);
    if (novo === guardados) return;
    guardados = novo;
    desenharAFila();
  }

  function acompanharAFila() {
    chrome.storage.local.get({ [RelatoFila.CHAVE]: null }).then(lido => guardarAContagem(lido[RelatoFila.CHAVE]));
    chrome.storage.onChanged.addListener((mudancas, area) => {
      if (area === 'local' && RelatoFila.CHAVE in mudancas) guardarAContagem(mudancas[RelatoFila.CHAVE].newValue);
    });
    window.addEventListener('online', () => { if (guardados) tentarAgora(); });
  }

  function iniciar() {
    const item = porId('relato-abrir');
    item.title = textoDaVoz('REL-01.nome');
    item.addEventListener('click', () => abrir());
    Veio.reportarNosAvisos({
      rotulo: textoDaVoz('REL-06.reportar'),
      titulo: textoDaVoz('REL-01.nome'),
      aoReportar: ({ codigo }) => abrir({ por: 'aviso-de-erro', codigo, ...daTelaDaFrente() }),
    });
    Atalhos.ouvirOAtalho(Atalhos.ACOES.REPORTAR, () => abrir({ por: 'atalho', ...daTelaDaFrente() }), { quando: semModalAberto });
    acompanharAFila();
  }

  iniciar();

  function usarATelaDaFrente(deOnde) {
    daTelaDaFrente = deOnde;
  }

  raiz.RelatoDoPainel = Object.freeze({ abrir, usarATelaDaFrente });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
