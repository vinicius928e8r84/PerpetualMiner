'use strict';

const { textoDaVoz, Atalhos, AjustesDeEnvio, TxtDeFrases } = PerpetualMiner;
const { rotuloDoDia } = PerpetualMiner.Contexto;
const { montarTecla } = PerpetualMiner.Veio;
const Shell = PerpetualMiner.Shell;
const Conta = PerpetualMiner.Conta;
const Perigo = PerpetualMiner.Perigo;
const Envio = PerpetualMiner.Envio;
const MinerarFrases = PerpetualMiner.MinerarFrases;
const FrasesCartao = PerpetualMiner.FrasesCartao;
const FrasesAcoes = PerpetualMiner.FrasesAcoes;
const FrasesNuvem = PerpetualMiner.FrasesNuvem;
const FrasesSelecao = PerpetualMiner.FrasesSelecao;
const FrasesFiltros = PerpetualMiner.FrasesFiltros;
const { Sincronizacao, EntradaComGoogle, Historico, RelatoDoPainel } = PerpetualMiner;
const { mostrarToastDeSucesso, abrirModal, montarAviso, criar } = PerpetualMiner.Veio;
const { filtrarFrases } = PerpetualMiner.FiltroDasFrases;
const { POR_PAGINA } = PerpetualMiner.ListaDeFrases;

const lista = PerpetualMiner.ListaDeFrases.criar({ historico: Historico, filtrar: filtrarFrases });
const apagadas = PerpetualMiner.FrasesApagadas.criar({ armazenamento: Sincronizacao.armazenamentoDoChrome(chrome.storage), lista });

let atalhoDeLegenda = Atalhos.ATALHOS_PADRAO.legenda;

let usuarioLogado = null;

let modalAberto        = null;

const ACOES_DA_LISTA = [
  { seletor: '[data-action="copy"]', fazer: alvo => copiarFrase(alvo.dataset.id) },
  { seletor: '[data-action="report"]', fazer: alvo => RelatoDoPainel.abrir({ frase: lista.frases().find(f => String(f.id) === alvo.dataset.id) }) },
  { seletor: '[data-action="delete"]', fazer: alvo => FrasesAcoes.pedirParaApagar([Number(alvo.dataset.id)]) },
  { seletor: '[data-action="edit"]', fazer: alvo => FrasesAcoes.abrirEditarContexto([Number(alvo.dataset.id)]) },
  { seletor: '[data-action="salvar-texto"], [data-action="cancelar-texto"]', fazer: alvo => FrasesCartao.terminarEdicaoDeTexto(alvo.dataset.action === 'salvar-texto') },
  { seletor: '[data-action="edit-text"]', fazer: alvo => FrasesCartao.editarTextoFrase(Number(alvo.dataset.id)) },
  { seletor: '[data-action="clear-kw"]', fazer: alvo => FrasesCartao.clearKeywords(Number(alvo.dataset.id)) },
  { seletor: '[data-action="add-sep"]', fazer: alvo => FrasesCartao.addSeparator(Number(alvo.dataset.id)) },
  { seletor: '.veio-palavra-clicavel', fazer: alvo => FrasesCartao.escolherPalavra(alvo) },
];

document.addEventListener('DOMContentLoaded', () => {
  setupListeners();
  AjustesDeEnvio.acompanhar(ajustes => {
    PerpetualMiner.Baralhos.usarBaralhos({ en: ajustes.en.deckName, ru: ajustes.ru.deckName });
  });
  Conta.aoPedir({ entrar: loginGoogle, sair: logout, tentarDeNovo: FrasesNuvem.carregarDaNuvem });
  setupStorageSyncListener();
  Atalhos.acompanharAtalhos(({ legenda }) => {
    atalhoDeLegenda = legenda;
    if (lista.frases().length === 0) renderizar();
  });
  inicializarAuth();
});

async function inicializarAuth() {
  const data = await chromeGet({ pm_user_info: null });
  const credenciais = await Sincronizacao.lerCredenciais();
  if (data.pm_user_info && credenciais?.uid === data.pm_user_info.uid) {
    usuarioLogado = { ...data.pm_user_info };
    FrasesNuvem.conectar(credenciais);
    atualizarUIAuth(usuarioLogado);
    FrasesNuvem.sincronizarAChave();
    await FrasesNuvem.carregarDaNuvem();
  } else {
    if (data.pm_user_info) await chrome.storage.local.remove('pm_user_info');
    FrasesNuvem.carregarLocal();
  }
}

let entradaComGoogleAberta = null;

function loginGoogle() {
  entradaComGoogleAberta ??= entrarComGoogle().finally(() => { entradaComGoogleAberta = null; });
  return entradaComGoogleAberta;
}

async function entrarComGoogle() {
  Conta.mostrarFalhaNoLogin(null);
  try {
    const { usuario, credenciais } = await EntradaComGoogle.entrar();
    usuarioLogado = usuario;
    await Sincronizacao.guardarCredenciais(credenciais);
    FrasesNuvem.conectar(credenciais);
    await chrome.storage.local.set({ pm_user_info: { ...usuario } });

    atualizarUIAuth(usuarioLogado);
    FrasesNuvem.sincronizarAChave();

    const { pm_migrated = '' } = await chromeGet({ pm_migrated: '' });
    if (pm_migrated !== usuarioLogado.uid) {
      await FrasesNuvem.migrar();
      chrome.storage.local.set({ pm_migrated: usuarioLogado.uid });
    } else {
      await FrasesNuvem.carregarDaNuvem();
    }
  } catch (err) {
    if (EntradaComGoogle.foiCancelado(err)) return;
    console.error('[Login] falhou:', err);
    Conta.mostrarFalhaNoLogin(err.message || String(err));
  }
}

async function logout() {
  if (!usuarioLogado) return;
  usuarioLogado = null;
  FrasesNuvem.desconectar();
  await Sincronizacao.apagarCredenciais();
  await chrome.storage.local.remove(['pm_firebase_auth', 'pm_user_info']);
  atualizarUIAuth(null);
  FrasesNuvem.carregarLocal();
}

function atualizarUIAuth(user) {
  Conta.mostrarConta(user);
  Perigo.mostrarConta(Boolean(user));
}

function aoMudarALista(tipo) {
  if (tipo === 'carregou') {
    atualizarTotal();
    FrasesFiltros.construirFiltroDeFonte();
    renderizar();
    comecarEnvio();
  } else if (tipo === 'apagou') {
    atualizarTotal();
    renderizar();
  } else if (tipo === 'contexto') {
    FrasesFiltros.construirFiltroDeFonte();
    renderizar();
  } else if (tipo === 'mudou') {
    renderizar();
  }
}

function atualizarTotal() {
  Shell.mostrarTotalDeFrases(lista.frases().length);
  Perigo.mostrarFrases(lista.frases());
}

function setupStorageSyncListener() {
  chrome.storage.onChanged.addListener(apagadas.aoMudarOArmazenamento);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.frases) return;
    lista.receberDoArmazenamento(changes.frases.newValue || [], { comConta: Boolean(usuarioLogado) });
  });
}

function setupListeners() {
  Perigo.aoApagarTudo(FrasesAcoes.apagarTudo);
  ligarOsModulosDeFrases();
  configurarModaisDeFrases();
  document.getElementById('btn-first').addEventListener('click', () => lista.irPara(1));
  document.getElementById('btn-prev').addEventListener('click',  () => lista.irPara(lista.pagina() - 1));
  document.getElementById('btn-next').addEventListener('click',  () => lista.irPara(lista.pagina() + 1));
  document.getElementById('btn-last').addEventListener('click',  () => lista.irPara(lista.totalPaginas()));

  const area = document.getElementById('frases-lista');
  area.addEventListener('click', aoClicarNaLista);
  area.addEventListener('keydown', FrasesCartao.aoTeclarNaFrase);
  area.addEventListener('keydown', FrasesCartao.aoTeclarNaEdicaoDeTexto);
  area.addEventListener('input', FrasesCartao.aoDigitarNaEdicao);
}

function aoClicarNaLista(e) {
  for (const { seletor, fazer } of ACOES_DA_LISTA) {
    const alvo = e.target.closest(seletor);
    if (alvo) {
      fazer(alvo);
      return;
    }
  }
}

function ligarOsModulosDeFrases() {
  FrasesNuvem.iniciar({ lista });
  FrasesCartao.iniciar({ lista, salvarNaNuvem: FrasesNuvem.salvarNaNuvem });
  FrasesAcoes.iniciar({
    lista,
    usuarioLogado: () => usuarioLogado,
    abrirModal: abrirModalDeFrases,
    fecharModal: () => modalAberto.fechar(),
    avisar: mostrarAvisoNaArea,
    tirarAviso: tirarAvisoDaArea,
  });
  MinerarFrases.iniciar({
    frases: lista.frases,
    sincronizacao: FrasesNuvem.sincronizacao,
    abrirModal: abrirModalDeFrases,
    avisar: mostrarAvisoNaArea,
    tirarAviso: tirarAvisoDaArea,
    falhaNaNuvem: FrasesNuvem.mostrarFalha,
    sincronizado: FrasesNuvem.mostrarSincronizado,
  });
  FrasesSelecao.iniciar({ lista });
  FrasesFiltros.iniciar({ lista });
  lista.assinar(aoMudarALista);
}

function renderizar() {
  if (!lista.carregada()) return;
  const area   = document.getElementById('frases-lista');
  const totPag = lista.totalPaginas();

  const total  = lista.visiveis().length;
  const inicio = (lista.pagina() - 1) * POR_PAGINA;
  const fim    = Math.min(inicio + POR_PAGINA, total);
  const pagina = lista.visiveis().slice(inicio, fim);

  area.removeAttribute('aria-busy');
  renderizarPaginacao(inicio, fim, total, totPag);

  if (total === 0) {
    area.replaceChildren(montarVazio());
    FrasesSelecao.atualizarContador();
    return;
  }

  const foco = FrasesCartao.chaveDoFoco(document.activeElement);
  const nos = [];
  let diaAnterior = null;
  for (const f of pagina) {
    const dia = rotuloDoDia(f.data);
    if (dia && dia !== diaAnterior) nos.push(criar('div', 'veio-cabecalho-de-data', dia));
    diaAnterior = dia;
    nos.push(FrasesCartao.montarCartao(f));
  }
  area.replaceChildren(...nos);
  FrasesCartao.restaurarFoco(foco);
  FrasesSelecao.atualizarContador();
}

function renderizarPaginacao(inicio, fim, total, totPag) {
  document.getElementById('frases-paginas').hidden = total === 0;
  if (total === 0) return;
  document.getElementById('paginas-intervalo').textContent =
    textoDaVoz('PAI-07', { inicio: inicio + 1, fim, total });
  document.getElementById('paginas-atual').textContent =
    textoDaVoz('PAI-26.pagina', { atual: lista.pagina(), total: totPag });
  const atual = lista.pagina();
  document.getElementById('btn-first').disabled = atual === 1;
  document.getElementById('btn-prev').disabled  = atual === 1;
  document.getElementById('btn-next').disabled  = atual >= totPag;
  document.getElementById('btn-last').disabled  = atual >= totPag;
}

function montarVazio() {
  const vazio = criar('div', 'veio-vazio');
  const acoes = criar('div', 'frases-vazio__acoes');

  if (lista.frases().length === 0) {
    const texto = criar('p', 'veio-vazio__texto');
    const MARCA = '\u0000';
    const [antes, depois] = textoDaVoz('PAI-02.texto', { atalho: MARCA }).split(MARCA);
    texto.append(antes, ...atalhoDoVazio(), depois);
    acoes.append(botaoDoVazio(textoDaVoz('PAI-02.acao'), () => MinerarFrases.abrir('colar'), 'veio-botao--primario'));
    vazio.append(criar('p', 'veio-vazio__titulo', textoDaVoz('PAI-02.titulo')), texto);
  } else if (lista.criterio().busca.trim()) {
    vazio.append(criar('p', 'veio-vazio__titulo', textoDaVoz('PAI-04.texto', { termo: lista.criterio().busca.trim() })));
    acoes.append(botaoDoVazio(textoDaVoz('PAI-04.acao'), FrasesFiltros.limparBusca));
    if (FrasesFiltros.ligados()) acoes.append(botaoDoVazio(textoDaVoz('PAI-03.acao'), FrasesFiltros.limpar));
  } else {
    vazio.append(criar('p', 'veio-vazio__titulo', textoDaVoz('PAI-03.texto')));
    acoes.append(botaoDoVazio(textoDaVoz('PAI-03.acao'), FrasesFiltros.limpar));
  }

  vazio.append(acoes);
  return vazio;
}

function atalhoDoVazio() {
  const tecla = montarTecla(Atalhos.rotuloDoAtalho(atalhoDeLegenda), { seVazia: textoDaVoz('GLB-02.semAtalho') });
  if (atalhoDeLegenda) return [tecla];
  const definir = criar('a', 'frases-vazio__definir-atalho', textoDaVoz('GLB-02.definir'));
  definir.href = '#configuracoes/atalhos';
  return [tecla, ' ', definir];
}

function botaoDoVazio(rotulo, aoClicar, variante = 'veio-botao--contorno') {
  const botao = criar('button', `veio-botao ${variante}`, rotulo);
  botao.type = 'button';
  botao.addEventListener('click', aoClicar);
  return botao;
}

async function copiarFrase(id) {
  const frase = lista.frases().find(f => String(f.id) === String(id));
  if (!frase) return;
  try {
    await navigator.clipboard.writeText(frase.texto);
    mostrarToastDeSucesso(textoDaVoz('PAI-17.sucesso'));
  } catch (err) {
    mostrarAvisoNaArea('copiar', { texto: textoDaVoz('PAI-17.falha'), erro: err });
  }
}

function mostrarAvisoNaArea(chave, { erro, ...opcoes }) {
  tirarAvisoDaArea(chave);
  const aviso = montarAviso({
    ...opcoes,
    ...(erro ? { detalhes: String(erro.message || erro) } : {}),
    rotuloDeFechar: textoDaVoz('PAI-34'),
  });
  aviso.dataset.aviso = chave;
  document.getElementById('frases-avisos').append(aviso);
}

function tirarAvisoDaArea(chave) {
  document.querySelector(`#frases-avisos [data-aviso="${chave}"]`)?.remove();
}

function comecarEnvio() {
  Envio.usar({
    selecionadas: () => lista.frases().filter(f => lista.selecionada(f.id)),
    frasesPorId: lista.frasesPorId,
    queExistem: apagadas.queExistem,
    linha: linhaParaOAnki,
    conta: () => usuarioLogado?.uid || '',
    apagar: ids => FrasesAcoes.apagarFrases(ids, { toast: false }),
    marcarComoEnviadas,
  });
}

async function marcarComoEnviadas(ids) {
  const marcadas = await lista.marcarEnviadas(ids);
  if (marcadas.length === 0) return;
  FrasesNuvem.nuvem()?.gravarFrases(marcadas).catch(err => FrasesNuvem.mostrarFalha(err));
}

function configurarModaisDeFrases() {
  for (const botao of document.querySelectorAll('[data-fechar-modal]')) {
    botao.addEventListener('click', () => modalAberto?.fechar());
  }
}

function abrirModalDeFrases(id, aoFechar) {
  modalAberto = abrirModal(document.getElementById(id), {
    aoFechar: () => { modalAberto = null; aoFechar(); },
  });
  return modalAberto;
}

function linhaParaOAnki(frase) {
  return TxtDeFrases.escreverParaOAnki(frase, lista.palavras(frase.id));
}

function chromeGet(defaults) {
  return new Promise(resolve => chrome.storage.local.get(defaults, resolve));
}
