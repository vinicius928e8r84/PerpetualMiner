'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, CaixinhaDeRelato, RelatoGravado, RelatoMontagem, RelatoEnvio, Shell, Conta, ConexaoAnki, Configuracao, ConversaComOAnki, PedidoAoAnki } = raiz;
  const { RESULTADO } = RelatoEnvio;
  const { SITUACAO } = ConexaoAnki;

  const gravado = RelatoGravado.criar(chrome.storage.local);
  const mensageiro = RelatoEnvio.criar();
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
    } else {
      Veio.mostrarToastDeSucesso(textoDaVoz('REL-04.naoDeu'), { tom: 'erro' });
    }
  }

  async function enviar(descricao) {
    try {
      avisarDoResultado(await mensageiro.enviar(await montarORelato(descricao)));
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

  function iniciar() {
    const item = document.getElementById('relato-abrir');
    item.title = textoDaVoz('REL-01.nome');
    item.addEventListener('click', abrir);
  }

  iniciar();

  raiz.RelatoDoPainel = Object.freeze({ abrir });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
