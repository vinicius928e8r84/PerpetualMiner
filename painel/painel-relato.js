'use strict';

(function (raiz) {
  const { textoDaVoz, Atalhos, Veio, Reportar, RelatoDaFrase, Shell, Conta, ConexaoAnki, Configuracao, ConversaComOAnki, PedidoAoAnki } = raiz;
  const { SITUACAO } = ConexaoAnki;

  const porId = id => document.getElementById(id);
  const reportar = Reportar.criar();
  const PRAZO_DO_PLANO_MS = 2000;

  let passoDaBoasVindas = null;
  Configuracao.acompanhar(retrato => { passoDaBoasVindas = retrato.passoQueFalta; });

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

  const dasFontes = doPasso => async armazenamento => ({
    conexao: daConexao(),
    envio: doEnvio(armazenamento),
    sync: Conta.sincronizacaoAtual(),
    boasVindas: { passo: passoDaBoasVindas, ...doPasso },
    ia: await daIA(),
  });

  function abrir({ frase = null, tela = null, doPasso = null, codigo = null, por = frase ? 'frase-da-lista' : 'lugar-fixo' } = {}) {
    return reportar.abrir({
      tela: () => tela ?? Shell.telaAtual(),
      por,
      codigo,
      captura: true,
      campos: () => ({ frase: frase && RelatoDaFrase.montar(frase) }),
      fontes: dasFontes(doPasso),
    });
  }

  const semModalAberto = () => !document.querySelector('.veio-scrim:not([hidden])');
  let daTelaDaFrente = () => null;

  let guardados = 0;
  let faixa = null;

  function montarAFaixa() {
    const aviso = Veio.montarAviso({
      texto: '',
      tom: 'info',
      acao: { rotulo: textoDaVoz('REL-05.tentarAgora'), aoUsar: reportar.tentarAgora },
      fechavel: false,
    });
    aviso.id = 'relato-faixa';
    aviso.classList.add('relato-faixa');
    document.querySelector('.shell-conteudo').prepend(aviso);
    return aviso;
  }

  function desenharAFila(quantos) {
    guardados = quantos;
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
    reportar.acompanharAFila(desenharAFila);
    window.addEventListener('online', () => { if (guardados) reportar.tentarAgora(); });
  }

  iniciar();

  function usarATelaDaFrente(deOnde) {
    daTelaDaFrente = deOnde;
  }

  raiz.RelatoDoPainel = Object.freeze({ abrir, usarATelaDaFrente });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
