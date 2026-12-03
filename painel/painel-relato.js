'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoEnvio, RelatoFila, Shell, Conta, ConexaoAnki, Configuracao, ConversaComOAnki, PedidoAoAnki } = raiz;
  const { RESULTADO } = RelatoEnvio;
  const { MENSAGEM } = RelatoFila;
  const { SITUACAO } = ConexaoAnki;

  const porId = id => document.getElementById(id);
  const gravado = RelatoGravado.criar(chrome.storage.local);
  const PRAZO_DO_PLANO_MS = 2000;

  let passoDaBoasVindas = null;
  Configuracao.acompanhar(retrato => { passoDaBoasVindas = retrato.passoQueFalta; });

  const textosDaCaixinha = () => ({
    titulo: textoDaVoz('REL-02.titulo'),
    rotuloDoCampo: textoDaVoz('REL-02.rotuloDoCampo'),
    dicaDoCampo: textoDaVoz('REL-02.dicaDoCampo'),
    enviar: textoDaVoz('REL-02.enviar'),
    fechar: textoDaVoz('REL-02.fechar'),
    consentimento: textoDaVoz('REL-03.consentimento'),
    entendi: textoDaVoz('REL-03.entendi'),
  });

  function areaDoPainel() {
    const { area, aba, secao } = Shell.enderecoAtual();
    if (area === 'anki') return `painel/anki/${aba}`;
    if (area === 'configuracoes') return secao ? `painel/configuracoes/${secao}` : 'painel/configuracoes';
    return `painel/${area}`;
  }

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
    };
  }

  function doEnvio(armazenamento) {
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

  async function lerAsFontes() {
    const armazenamento = await chrome.storage.local.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO);
    return {
      armazenamento,
      conexao: daConexao(),
      envio: doEnvio(armazenamento),
      sync: Conta.sincronizacaoAtual(),
      boasVindas: { passo: passoDaBoasVindas },
      ia: await daIA(),
    };
  }

  async function montarORelato(descricao) {
    return RelatoMontagem.montar({
      instalacao: await gravado.instalacao(),
      descricao,
      origem: { tela: areaDoPainel(), por: 'lugar-fixo' },
      ambiente: ambienteDoPainel(),
      fontes: await lerAsFontes(),
      agora: Date.now(),
    });
  }

  function avisarDoResultado(resposta) {
    if (resposta.resultado === RESULTADO.ENVIADO) {
      const ligacao = resposta.url ? { rotulo: textoDaVoz('REL-04.ver'), href: resposta.url } : null;
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'), { ligacao });
    } else if (resposta.resultado === RESULTADO.EM_REVISAO) {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.enviado'));
    } else if (resposta.resultado === RelatoFila.GUARDADO) {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.guardado'));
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

  async function enviar(descricao) {
    try {
      const resposta = await pedirAoFundo({ type: MENSAGEM.ENVIAR, relato: await montarORelato(descricao) });
      avisarDoResultado(resposta?.desfecho ?? { resultado: RESULTADO.INDISPONIVEL });
    } catch {
      avisarDoResultado({ resultado: RESULTADO.INDISPONIVEL });
    }
  }

  async function abrir() {
    CaixinhaDeRelato.abrir({
      textos: textosDaCaixinha(),
      consentido: await gravado.consentiu(),
      aoConsentir: () => gravado.consentir(),
      aoEnviar: enviar,
    });
  }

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
    item.addEventListener('click', abrir);
    acompanharAFila();
  }

  iniciar();

  raiz.RelatoDoPainel = Object.freeze({ abrir });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
