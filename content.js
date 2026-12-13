const { detectarIdioma, Atalhos, Overlay, textoDaVoz, IDIOMAS, Mineracao, ContextoDoSite, LegendaDaPagina, LegendaDaAmazon, MineracaoAutomaticaNaPagina, CaixinhaDeRelato, RelatoGravado, RelatoGuardado, RelatoDoVideo, RelatoCaptura, LogRecenteDoContexto, ProcuraDaLegenda } = PerpetualMiner;
const { lugarDaLegenda, normalizarTexto, obterVideoAtivo, videoVisivel } = LegendaDaPagina;
const POR_SITE_SEM_SUPORTE = 'site-sem-suporte';

let _atalhos = { ...Atalhos.ATALHOS_PADRAO };

Atalhos.acompanharAtalhos(atalhos => {
  _atalhos = atalhos;
  const tecla = Atalhos.rotuloDoAtalho(atalhos.legenda);
  Overlay.definirRotulo(tecla ? textoDaVoz('MIN-07.comAtalho', { atalho: tecla }) : textoDaVoz('MIN-07.semAtalho'),
    { nome: textoDaVoz('MIN-07.semAtalho'), tecla });
});

Overlay.aoClicar(evento => minerarLegenda(evento));
Overlay.aoReportar(origem => reportar(origem));
Atalhos.ouvirOAtalho(Atalhos.ACOES.REPORTAR, () => reportar({ por: 'atalho' }), { quando: () => Boolean(obterVideoAtivo()) });

let ultimaTentativa = null;
let ultimaFrase = null;
let idiomaDaUltimaCaptura = null;

const mineracaoAutomatica = MineracaoAutomaticaNaPagina.criar({
  lerLegenda, lugarDaLegenda, normalizar: normalizarTexto, codigoDoIdioma, siglaDoIdioma,
  videoAtivo: obterVideoAtivo, contexto: extrairContexto, origem: origemDaPagina, palavraDe,
});
mineracaoAutomatica.ligar();

const procuraDaLegenda = ProcuraDaLegenda.criar({
  aoMudar: estado => Overlay.mostrarSemSuporte(estado === ProcuraDaLegenda.ESTADO.SEM_FONTE),
});

const estaTocando = video => Boolean(video && !video.paused && !video.ended);
const temTextoParaMinerar = legenda => Boolean(legenda?.texto && legenda.texto.length > 2);
const achouFonteDeLegenda = legenda => temTextoParaMinerar(legenda) || LegendaDaPagina.temFaixaLigada();

function lerSemMinerar() {
  const video = obterVideoAtivo();
  if (!video || !procuraDaLegenda.precisaLer()) return;
  procuraDaLegenda.leu({
    achou: achouFonteDeLegenda(lerLegenda()),
    tocando: estaTocando(video),
    passouMs: ProcuraDaLegenda.LEITURA_A_CADA_MS,
  });
}
setInterval(lerSemMinerar, ProcuraDaLegenda.LEITURA_A_CADA_MS);

document.addEventListener('mousedown', (e) => {
  if (Atalhos.correspondeAoAtalho(_atalhos.legenda, e) && lerLegenda()?.texto) {
    _tomarOBotao(e);
    minerarLegenda(e);
    return;
  }
  if (!Atalhos.correspondeAoAtalho(_atalhos.selecao, e)) return;

  const texto = window.getSelection()?.toString().trim();
  if (!texto) return;

  _tomarOBotao(e);
  _ativarCaptura(texto, e);
}, true);

function _tomarOBotao(e) {
  e.preventDefault();
  e.stopImmediatePropagation();
  Atalhos.guardarSolturaDoBotao(e.button);
}

document.addEventListener('keydown', (e) => {
  if (!Atalhos.correspondeAoAtalho(_atalhos.selecao, e)) return;
  if (Atalhos.digitandoNumCampo(e)) return;

  const texto = window.getSelection()?.toString().trim();
  if (!texto) {
    if (e.isTrusted) dizerSeNaoHaVideo();
    return;
  }

  e.preventDefault();
  _ativarCaptura(texto, e);
}, true);

function _ativarCaptura(texto, evento) {
  if (!evento?.isTrusted) return;
  minerarCaptura({
    texto,
    contexto: Mineracao.contextoDaSelecao({
      url: window.location.href,
      titulo: document.title,
      preservarTitulo: true,
    }),
    idioma: detectarIdioma(texto),
    lugar:  lugarDaSelecao(texto),
  });
}

const ESPERA_DA_RESPOSTA_EM_MS = 2500;

async function minerarCaptura(captura, { copia = false } = {}) {
  const semResposta = setTimeout(() => mostrarFalha('MIN-12', captura.texto, 'sem-resposta'), ESPERA_DA_RESPOSTA_EM_MS);
  const respondeu = Mineracao.minerar(captura).finally(() => clearTimeout(semResposta));
  const [copiou, resposta] = await Promise.all([copia && copiar(captura.texto), respondeu]);
  if (!resposta?.ok) {
    mostrarFalha('MIN-03', captura.texto);
    return;
  }
  let codigo = 'MIN-05';
  if (copia) codigo = copiou ? 'MIN-01' : 'MIN-02';
  LogRecenteDoContexto.visto(textoDaVoz(codigo));
  ultimaTentativa = { codigo, texto: null };
  ultimaFrase = { texto: captura.texto, palavras: palavraDe(resposta.frase).palavras, contexto: captura.contexto };
  Overlay.mostrar({
    fraseErrada: true,
    tipo: 'sucesso',
    icone: copia ? 'legenda' : 'selecao',
    titulo: textoDaVoz(codigo),
    frase: captura.texto,
    ...palavraDe(resposta.frase),
    meta: copia ? siglaDoIdioma(captura.idioma) : textoDaVoz('PAI-29.web'),
    lugar: captura.lugar,
  });
}

function siglaDoIdioma(idioma) {
  return codigoDoIdioma(idioma).toUpperCase();
}

function mostrarFalha(id, textoTentado = null, resultado = id) {
  LogRecenteDoContexto.mensagem(id);
  ultimaTentativa = { codigo: resultado, texto: textoTentado };
  Overlay.mostrar({ tipo: 'erro', icone: 'alerta', titulo: textoDaVoz(`${id}.titulo`), dica: textoDaVoz(`${id}.dica`), codigo: id });
}

async function dizerSeNaoHaVideo() {
  if (obterVideoAtivo() || await haVideoEmOutroFrame()) return;
  mostrarFalha('MIN-10');
}

function haVideoEmOutroFrame() {
  if (window === window.top && window.frames.length === 0) return Promise.resolve(false);
  return new Promise(resolve => {
    try {
      chrome.runtime.sendMessage({ type: 'HA_VIDEO_EM_OUTRO_FRAME' }, resposta => {
        resolve(!chrome.runtime.lastError && resposta?.temVideo === true);
      });
    } catch {
      resolve(false);
    }
  });
}

function origemDaPagina() {
  return window.location.hostname.replace('www.', '').split('.')[0];
}

function codigoDoIdioma(idioma) {
  return idioma === IDIOMAS.RUSSO ? 'ru' : 'en';
}

async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    if (window === window.top) return false;
    return new Promise(resolve => {
      try {
        chrome.runtime.sendMessage({ type: 'COPIAR_NO_FRAME_DE_CIMA', texto }, resposta => {
          resolve(!chrome.runtime.lastError && resposta?.ok === true);
        });
      } catch {
        resolve(false);
      }
    });
  }
}

function palavraDe(frase) {
  const palavras = [];
  for (const chave of frase?.keywords || []) {
    if (chave === '|') {
      if (palavras.length) break;
      continue;
    }
    if (chave) palavras.push(String(chave).split('@')[0]);
  }
  return { palavras, palavraDetectada: frase?.autoKeyword !== false };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'COPIAR_PARA_CLIPBOARD') return;
    if (sender.id !== chrome.runtime.id || window !== window.top) return;
    if (typeof message.texto !== 'string' || !message.texto.trim()) return;
    navigator.clipboard.writeText(message.texto)
        .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }));
    return true;
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'TEM_VIDEO_NESTE_FRAME' || sender.id !== chrome.runtime.id) return;
    const video = obterVideoAtivo();
    if (video && videoVisivel(video)) sendResponse({ temVideo: true });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== 'SITE_SEM_SUPORTE' || sender.id !== chrome.runtime.id) return;
    if (!procuraDaLegenda.semFonte()) return;
    sendResponse({ semSuporte: true, video: dadosDoVideoParaORelato({ por: POR_SITE_SEM_SUPORTE, tocando: estaTocando(obterVideoAtivo()) }) });
});

document.addEventListener('keydown', function(event) {
    if (!Atalhos.correspondeAoAtalho(_atalhos.legenda, event)) return;
    if (Atalhos.digitandoNumCampo(event)) return;
    event.preventDefault();
    minerarLegenda(event);
});

setInterval(() => {
    const video = obterVideoAtivo();
    if (!video) return;
    const container = containerDoPlayer(video);
    if (!container) return;
    Overlay.mostrarBotao(container);
    mineracaoAutomatica.atualizarSelo();
}, 1000);

function containerDoPlayer(video) {
    if (window.location.hostname.includes('youtube.com')) {
        return document.querySelector('#movie_player') || document.querySelector('.html5-video-player');
    }
    return video.parentElement;
}

function lerLegenda() {
    return LegendaDaPagina.lerLegenda({ amazon: LegendaDaAmazon.ler });
}

function lugarDaSelecao(texto) {
    const selecao = window.getSelection();
    if (!selecao?.rangeCount) return null;
    const faixa = selecao.getRangeAt(0).cloneRange();
    const capturado = normalizarTexto(texto);
    return () => (normalizarTexto(faixa.toString()) === capturado ? faixa : null);
}

function minerarLegenda(evento) {
    if (!evento?.isTrusted) return;
    if (!obterVideoAtivo()) {
        dizerSeNaoHaVideo();
        return;
    }
    const legenda = lerLegenda();
    procuraDaLegenda.tentouMinerar({ achou: achouFonteDeLegenda(legenda) });
    if (!temTextoParaMinerar(legenda)) {
        mostrarFalha('MIN-04');
        return;
    }
    const { texto } = legenda;
    const idioma = detectarIdioma(texto);
    idiomaDaUltimaCaptura = codigoDoIdioma(idioma);
    mineracaoAutomatica.lembrarIdiomaDaLegenda(idiomaDaUltimaCaptura);
    minerarCaptura({
        texto,
        origem:   origemDaPagina(),
        contexto: extrairContexto(),
        idioma,
        lugar:    lugarDaLegenda(legenda),
    }, { copia: true });
}

let esperaDoContexto = null;
function lembrarDoContextoDepoisDoMouse() {
    if (esperaDoContexto) return;
    esperaDoContexto = setTimeout(() => {
        esperaDoContexto = null;
        extrairContexto();
    }, 500);
}
if (ContextoDoSite.lembraOUltimo(window.location.hostname)) {
    document.addEventListener('mousemove', lembrarDoContextoDepoisDoMouse, { capture: true, passive: true });
}

function extrairContexto() {
    return ContextoDoSite.ler(window.location.hostname, document);
}

async function relatarPelaCaixinha(descricao, anexos, { por, codigo, dados, cliqueEm }) {
    const pedido = {
        type: 'RELATAR_DO_VIDEO',
        descricao,
        anexos,
        por,
        codigo,
        cliqueEm,
        ambiente: { janela: { largura: window.innerWidth, altura: window.innerHeight } },
        video: dados,
    };
    const dizer = resposta => Overlay.mostrar(avisoDoRelato(resposta));
    try {
        await LogRecenteDoContexto.descarregar();
        chrome.runtime.sendMessage(pedido, resposta => dizer(chrome.runtime.lastError ? null : resposta));
    } catch {
        dizer(null);
    }
}

function avisoDoRelato(resposta) {
    if (!resposta?.ok) return { tipo: 'erro', icone: 'alerta', titulo: textoDaVoz('REL-04.naoDeu') };
    if (resposta.guardado) return { tipo: 'sucesso', icone: 'relato', titulo: RelatoGuardado.textoDoGuardado(resposta, textoDaVoz) };
    const ligacao = resposta.url ? { rotulo: textoDaVoz('REL-04.ver'), href: resposta.url } : null;
    return { tipo: 'sucesso', icone: 'relato', titulo: textoDaVoz('REL-04.enviado'), ligacao };
}

function dadosDoVideoParaORelato({ por, tocando }) {
    const video = obterVideoAtivo();
    return RelatoDoVideo.montar({
        documento: document,
        endereco: window.location.href,
        fonte: extrairContexto().fonte,
        legenda: lerLegenda(),
        video,
        botao: Overlay.temBotao() ? 'no-player' : 'no-canto',
        tocando,
        idiomaDaCaptura: idiomaDaUltimaCaptura,
        tentativa: ultimaTentativa,
        frase: por === 'frase-errada' ? ultimaFrase : null,
        tentado: por === POR_SITE_SEM_SUPORTE ? LegendaDaPagina.oQueFoiTentado() : null,
    });
}

async function reportarDepoisDaCaptura({ por, codigo = null }) {
    if (Overlay.relatando()) return;
    const cliqueEm = Date.now();
    const video = obterVideoAtivo();
    const tocando = estaTocando(video);
    const dados = dadosDoVideoParaORelato({ por, tocando });
    if (tocando) video.pause();
    const retomar = () => { if (tocando) video.play().catch(() => {}); };
    const gravado = RelatoGravado.criar(chrome.storage.local);
    try {
        await RelatoCaptura.pedirParaGuardar();
        Overlay.abrirCaixinha({
            textos: por === POR_SITE_SEM_SUPORTE ? CaixinhaDeRelato.textosDoSiteSemSuporte(textoDaVoz) : CaixinhaDeRelato.textosDaVoz(textoDaVoz),
            consentido: await gravado.consentiu(),
            aoConsentir: () => gravado.consentir(),
            aoEnviar: (descricao, anexos) => relatarPelaCaixinha(descricao, anexos, { por, codigo, dados, cliqueEm }),
            aoFechar: retomar,
        });
    } catch {
        retomar();
    }
}

const reportar = RelatoCaptura.umPedidoPorVez(reportarDepoisDaCaptura);
