'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, Shell, ConexaoAnki, ConversaComOAnki, AjustesDeEnvio, CartaoDoEnvio, SituacaoDoEnvio, EnvioComOAnkiFechado, FaseDaRemessa, ResumoDoEnvio, Remessa, LogRecenteDoContexto } = raiz;
  const { nomeDoIdioma, nomeDaEtapa } = CartaoDoEnvio;
  const { MUDANCA } = Remessa;
  const { AREAS_DO_PAINEL } = Shell;
  const { SITUACAO: CONEXAO } = ConexaoAnki;
  const porId = id => document.getElementById(id);
  const conexaoDesligada = () => ConexaoAnki.situacao() === CONEXAO.DESLIGADA;

  const doPainel = {};
  let usado = false;
  let ankiFechado = null;
  let progresso = null;
  let conexaoCaiu = false;
  const assinaturas = new Map();

  const relogio = {
    agora: () => Date.now(),
    repetir: (funcao, ms) => {
      const id = setInterval(funcao, ms);
      return () => clearInterval(id);
    },
    depois: (funcao, ms) => setTimeout(funcao, ms),
  };

  const daConexao = {
    desligada: conexaoDesligada,
    jaConectou: () => ConexaoAnki.jaConectou(),
    conferir: async () => (await ConexaoAnki.conferir()) === CONEXAO.DESLIGADA,
    pedirOAnki: ids => ankiFechado.pedir(ids),
  };

  const remessa = Remessa.criar({
    conversa: ConversaComOAnki,
    armazenamento: chrome.storage.local,
    relogio,
    ajustes: AjustesDeEnvio,
    conexao: daConexao,
    doPainel,
    aoCriar: criou => LogRecenteDoContexto.acao('ENVIAR_AO_ANKI', criou ? 'ok' : 'falhou'),
  });
  const { montarCartao } = CartaoDoEnvio.criar({ remessa });
  const resumoDoEnvio = ResumoDoEnvio.criar({ remessa, doPainel, fecharOProgresso: () => progresso?.fechar() });

  async function usar(operacoes) {
    if (usado) return;
    usado = true;
    Object.assign(doPainel, operacoes, { atualizarOTeto: () => raiz.TetoDoMes.atualizar() });
    ligarOsBotoes();
    chrome.storage.onChanged.addListener((mudancas, area) => remessa.aoMudarOArmazenamento(mudancas, area));
    remessa.aoMudar(aoMudarARemessa);
    ConexaoAnki.acompanhar(situacao => {
      mostrarConexao(situacao);
      if (situacao !== CONEXAO.DESLIGADA) remessa.apagarAsFrases();
    });
    ankiFechado = EnvioComOAnkiFechado.criar({ aoLigar: ids => remessa.aoLigarOAnki(ids) });
    for (const area of AREAS_DO_PAINEL) Shell.aoEntrarNaArea(area, resumoDoEnvio.tentarAbrir);
    await remessa.retomar();
  }

  function enviarAsSelecionadas() {
    const selecionadas = doPainel.selecionadas();
    if (selecionadas.some(f => raiz.PerguntaDoIdioma.espera(f))) Veio.mostrarToastDeSucesso(textoDaVoz('MIN-13.foraDoAnki'), { tom: 'erro' });
    return remessa.enviar(selecionadas);
  }

  function ligarOsBotoes() {
    porId('btn-send-anki').addEventListener('click', () => enviarAsSelecionadas());
    porId('modal-envio-fechar').addEventListener('click', () => progresso?.fechar());
    porId('modal-resumo-fechar').addEventListener('click', () => resumoDoEnvio.fechar());
    porId('btn-resumo-manter').addEventListener('click', () => resumoDoEnvio.fechar());
    porId('btn-resumo-apagar').addEventListener('click', () => resumoDoEnvio.responder(ResumoDoEnvio.RESPOSTA.APAGAR));
  }

  function aoMudarARemessa(foto, mudanca) {
    if (mudanca === MUDANCA.ENCERROU) {
      progresso?.fechar();
      resumoDoEnvio.descartarSeAberto();
      return;
    }
    if (mudanca === MUDANCA.ABRIR) return abrirProgresso(foto);
    desenharProgresso(foto);
    resumoDoEnvio.tentarAbrir();
  }

  function abrirProgresso(foto) {
    if (foto.fase === FaseDaRemessa.FASE.RESUMO) return;
    desenharProgresso(foto, { mesmoFechado: true });
    if (progresso) return;
    progresso = Veio.abrirModal(porId('modal-envio'), { aoFechar: aoFecharProgresso });
    remessa.progressoAbriu();
  }

  function aoFecharProgresso() {
    progresso = null;
    assinaturas.clear();
    porId('modal-envio-lista').textContent = '';
    remessa.progressoFechou();
  }

  const desenhavel = (foto, mesmoFechado) => foto.ativa && (progresso || mesmoFechado);

  function desenharProgresso(foto, { mesmoFechado = false } = {}) {
    if (!desenhavel(foto, mesmoFechado)) return;
    desenharOResumoDaRemessa(foto);
    const lista = porId('modal-envio-lista');
    tirarOsCartoesQueSairam(lista, foto.envios);
    for (const item of foto.envios) desenharOCartao(lista, item);
  }

  function tirarOsCartoesQueSairam(lista, itens) {
    const ficam = new Set(itens.map(item => item.envio.id));
    for (const [id] of assinaturas) {
      if (ficam.has(id)) continue;
      assinaturas.delete(id);
      lista.querySelector(`[data-envio="${id}"]`)?.remove();
    }
  }

  function desenharOResumoDaRemessa(foto) {
    const idiomas = new Intl.ListFormat('pt-BR', { type: 'conjunction' })
      .format([...new Set(foto.envios.map(item => nomeDoIdioma(item.envio.lang)))]);
    porId('modal-envio-detalhe').textContent = textoDaVoz('ENV-06.detalhe', { n: foto.envios.length, idiomas });
    porId('modal-envio-sem-noticia').hidden = !foto.semNoticia || conexaoCaiu;
  }

  function desenharOCartao(lista, item) {
    const chave = item.envio.id;
    const cartao = montarCartao(item);
    const assinatura = cartao.dataset.assinatura;
    const atual = lista.querySelector(`[data-envio="${chave}"]`);
    cartao.dataset.envio = chave;
    if (atual && assinaturas.get(chave) === assinatura) return;
    const focoDentro = atual?.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    if (atual) atual.replaceWith(cartao);
    else lista.append(cartao);
    assinaturas.set(chave, assinatura);
    if (focoDentro) cartao.querySelector(`[data-foco="${focoDentro}"]`)?.focus();
  }

  function mostrarConexao(situacao) {
    conexaoCaiu = situacao === CONEXAO.DESLIGADA;
    const enviarAoAnki = porId('btn-send-anki');
    const dica = porId('envio-indisponivel');
    dica.textContent = textoDaVoz('PAI-32.enviarIndisponivel');
    if (conexaoCaiu && !ConexaoAnki.jaConectou()) {
      enviarAoAnki.setAttribute('aria-disabled', 'true');
      enviarAoAnki.setAttribute('aria-describedby', dica.id);
    } else {
      enviarAoAnki.removeAttribute('aria-disabled');
      enviarAoAnki.removeAttribute('aria-describedby');
    }
  }

  function paraORelato() {
    const foto = remessa.foto();
    return foto.ativa ? SituacaoDoEnvio.paraORelato(foto.envios) : null;
  }

  raiz.Envio = { usar, nomeDaEtapa, apagarTudo: () => remessa.apagarTudo(), paraORelato };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
