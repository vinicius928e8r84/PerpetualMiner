'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');
const { abrirOChromium, abrirABolhaComoOCliqueNoIcone, ate } = require('./981-bolha');

const LEGENDA = 'The quiet harbor woke before the gulls did.';
const SEGREDO = 'token-secreto-da-ana';
const NOME_DO_CIRCULO = 'Sem suporte · Minere a seleção ou peça o site';
const INICIO_DA_DESCRICAO = 'Site sem suporte. ';
const YOUTUBE = `https://www.youtube.com/watch?v=prova983&t=42s&sessao=${SEGREDO}`;
const UM_MINUTO_E_POUCO = 66_000;
const MEIO_MINUTO = 30_000;
const CAIXINHA = '[role="dialog"]';

const ESTILO = `body{margin:0;background:#111;font-family:sans-serif}.player,#movie_player{position:relative;width:640px;height:360px;margin:24px}
video{width:640px;height:360px;background:#000;display:block}.janela{position:absolute;left:0;right:0;bottom:36px;text-align:center}
.texto,.ytp-caption-segment{color:#fff;font-size:22px;background:rgba(0,0,0,.6);padding:2px 8px}`;
const pagina = (titulo, corpo) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${titulo}</title><style>${ESTILO}</style></head><body>${corpo}</body></html>`;
const PAGINAS = {
  '/sem-legenda.html': pagina('Curso sem legenda', '<div class="player"><video muted></video></div>'),
  '/com-legenda.html': pagina('Player com legenda', `<div class="player"><video muted></video><div class="janela"><span class="texto">${LEGENDA}</span></div></div>`),
  '/com-track.html': pagina('Player com track', '<video muted><track kind="subtitles" srclang="en" label="English" src="/legenda.vtt" default></video>'),
  '/legenda.vtt': `WEBVTT\n\n00:30:00.000 --> 00:30:02.000\n${LEGENDA}\n`,
};
const YOUTUBE_SEM_LEGENDA = pagina('Vídeo de prova - YouTube',
  '<div id="movie_player" class="html5-video-player"><video class="html5-main-video" muted></video><div class="ytp-caption-window-container"></div></div>');

const passo = texto => console.log(`ok: ${texto}`);
const esperar = ms => new Promise(fim => setTimeout(fim, ms));

function subirAsPaginas() {
  const servidor = http.createServer((pedido, resposta) => {
    const caminho = new URL(pedido.url, 'http://x').pathname;
    const corpo = PAGINAS[caminho];
    resposta.writeHead(corpo ? 200 : 404, { 'content-type': caminho.endsWith('.vtt') ? 'text/vtt' : 'text/html; charset=utf-8' });
    resposta.end(corpo || '');
  });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    url: caminho => `http://127.0.0.1:${servidor.address().port}${caminho}?sessao=${SEGREDO}#minuto-3`,
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

async function reservarUmaPorta(pasta) {
  const provisorio = await subir({ arquivoDosRelatos: path.join(pasta, 'provisorio.jsonl') });
  const { porta } = provisorio;
  await provisorio.fechar();
  return porta;
}

function aba(page) {
  const overlay = page.locator('perpetualminer-overlay');
  return {
    page,
    botao: page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true }),
    circulo: page.getByRole('button', { name: NOME_DO_CIRCULO, exact: true }),
    nome: overlay.locator('.pm-sem-suporte__nome'),
    aviso: overlay.getByRole('status'),
    caixinha: page.getByRole('dialog', { name: 'Pedir este site' }),
    async foto(nome) {
      await page.bringToFront();
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) });
    },
  };
}

async function abrir(context, endereco) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1000, height: 480 });
  await page.goto(endereco);
  const a = aba(page);
  await a.botao.waitFor({ timeout: 8000 }).catch(async () => {
    await page.reload();
    await a.botao.waitFor();
  });
  return a;
}

async function tocar({ page }) {
  const tocando = await page.evaluate(() => {
    const video = document.querySelector('video');
    const tela = document.createElement('canvas');
    tela.getContext('2d').fillRect(0, 0, 1, 1);
    video.srcObject = tela.captureStream();
    video.play().catch(() => {});
    return !video.paused;
  });
  assert.ok(tocando, 'o vídeo toca');
}

const visivel = locator => locator.isVisible();

async function semSuporte(a, motivo) {
  await a.circulo.waitFor({ timeout: 8000 });
  assert.strictEqual(await visivel(a.botao), false, `${motivo}: o botão de minerar dá lugar ao círculo`);
}

async function comOBotao(a, motivo) {
  assert.strictEqual(await visivel(a.botao), true, `${motivo}: o botão de minerar segue na tela`);
  assert.strictEqual(await a.page.locator('perpetualminer-overlay .pm-sem-suporte').count(), 1, 'o círculo está montado, escondido');
  assert.strictEqual(await visivel(a.circulo), false, `${motivo}: sem o círculo do site sem suporte`);
}

async function tentarSemLegenda(a) {
  await a.page.bringToFront();
  await a.page.keyboard.press('Alt+KeyS');
  await ate(async () => (await a.aviso.textContent()).includes('Nenhuma legenda na tela'), 'o aviso MIN-04');
  await a.page.keyboard.press('Escape');
  await ate(async () => (await a.aviso.textContent()) === '', 'o aviso fechar');
}

async function receber(worker, quantos) {
  await ate(() => worker.relatos().length >= quantos, `o Worker receber ${quantos} relato(s)`, { vezes: 60, intervalo: 100 });
  assert.strictEqual(worker.relatos().length, quantos, `o Worker devia ter ${quantos} relato(s)`);
  const { corpo } = worker.relatos()[quantos - 1];
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  assert.deepStrictEqual(validar(corpo, ESQUEMA_DO_RELATO), corpo, 'o Worker aceita o relato sem tirar nenhum campo');
  assert.ok(!JSON.stringify(corpo).includes(SEGREDO), 'o endereço sai limpo, sem o ? e o #');
  return corpo;
}

function guardar(nome, corpo) {
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, nome), `${JSON.stringify(corpo, null, 2)}\n`);
}

function doSiteSemSuporte(corpo, { tela, tabela, endereco }) {
  const { publico, privado } = corpo;
  assert.strictEqual(publico.tela, tela);
  assert.strictEqual(publico.por, 'site-sem-suporte');
  assert.strictEqual(publico.video.leitor, 'nenhum');
  assert.strictEqual(publico.video.haVideo, true);
  assert.strictEqual(publico.video.tentado.tabela, tabela);
  assert.strictEqual(publico.video.tentado.haviaTrack, false);
  assert.strictEqual(typeof publico.video.tentado.candidatosVisuais, 'number');
  assert.strictEqual(privado.endereco, endereco, 'o endereço limpo vai na parte privada');
  const hostDoEndereco = new URL(endereco).host;
  assert.ok(!JSON.stringify(publico).includes(hostDoEndereco), 'o endereço não sai na parte pública');
  assert.ok(corpo.descricao.startsWith(INICIO_DA_DESCRICAO.trim()), 'a descrição começa por "Site sem suporte"');
}

async function umaTentativaSemLegenda(context, paginas) {
  const a = await abrir(context, paginas.url('/sem-legenda.html'));
  await comOBotao(a, 'antes de tentar');
  await tentarSemLegenda(a);
  await semSuporte(a, 'depois de uma tentativa sem legenda');
  await a.page.mouse.move(5, 5);
  assert.strictEqual(await visivel(a.nome), false, 'sem o mouse, o nome não aparece');
  await a.foto('1-circulo-depois-da-tentativa.png');
  await a.circulo.hover();
  await ate(() => visivel(a.nome), 'o nome sair com o mouse');
  assert.strictEqual(await a.nome.textContent(), NOME_DO_CIRCULO);
  const ponto = await a.circulo.evaluate(no => getComputedStyle(no, '::after').backgroundColor);
  assert.notStrictEqual(ponto, 'rgba(0, 0, 0, 0)', 'o ponto âmbar está no círculo');
  await a.foto('2-circulo-com-o-nome.png');
  passo(`página com vídeo e sem legenda: uma tentativa (Alt+S, MIN-04) troca o botão pelo círculo com o ponto âmbar (${ponto}); o nome "${NOME_DO_CIRCULO}" sai com o mouse`);
  await a.page.mouse.move(5, 5);
  await tentarSemLegenda(a);
  await semSuporte(a, 'o Alt+S de novo');
  passo('o Alt+S segue tentando minerar e mostrando MIN-04 no site sem suporte');
  return a;
}

async function sessentaSegundosTocando(context, paginas) {
  await context.route('https://www.youtube.com/**', rota => rota.fulfill({ contentType: 'text/html; charset=utf-8', body: YOUTUBE_SEM_LEGENDA }));
  const semLegenda = await abrir(context, paginas.url('/sem-legenda.html'));
  const youtube = await abrir(context, YOUTUBE);
  const comLegenda = await abrir(context, paginas.url('/com-legenda.html'));
  const comTrack = await abrir(context, paginas.url('/com-track.html'));
  const parada = await abrir(context, paginas.url('/sem-legenda.html'));
  for (const a of [semLegenda, youtube, comLegenda, comTrack]) await tocar(a);
  await ate(() => comTrack.page.evaluate(() => document.querySelector('video').textTracks[0]?.mode === 'showing'), 'a <track> ligar');
  const inicio = Date.now();

  await esperar(MEIO_MINUTO);
  for (const [a, motivo] of [[semLegenda, 'sem legenda, 30 s tocando'], [youtube, 'YouTube com a legenda desligada, 30 s tocando'], [comLegenda, 'com legenda'], [comTrack, 'com <track>']]) {
    await comOBotao(a, motivo);
  }
  passo('com 30 s de vídeo tocando, ainda procurando: o botão normal fica em todas as abas');

  await esperar(UM_MINUTO_E_POUCO - (Date.now() - inicio));
  await semSuporte(semLegenda, 'sem legenda, 60 s tocando');
  await semLegenda.foto('3-sem-tentativa-60s-tocando.png');
  passo(`sem tentativa, ${Math.round((Date.now() - inicio) / 1000)} s de vídeo tocando sem legenda trocam o botão pelo círculo`);
  await semSuporte(youtube, 'YouTube com a legenda desligada, 60 s tocando');
  await youtube.foto('4-youtube-legenda-desligada.png');
  passo('YouTube com a legenda desligada e 60 s tocando vira Site sem suporte (a tabela de players não decide)');
  await comOBotao(comLegenda, 'com legenda, 60 s tocando');
  await comOBotao(comTrack, 'página web com <track>, 60 s tocando, a próxima fala só aos 30 min');
  assert.deepStrictEqual(await comTrack.page.evaluate(() => document.querySelector('video').textTracks[0].activeCues.length), 0, 'entre falas: nenhuma fala ativa');
  await comTrack.foto('5-track-entre-falas-com-o-botao.png');
  passo('em player com legenda e numa página web com <track> (sem fala na tela) o botão de minerar nunca some');
  await comOBotao(parada, 'o vídeo parado não conta');
  passo('com o vídeo parado o tempo não conta: o botão fica');
  await parada.page.close();
  await comTrack.page.close();
  return { semLegenda, youtube, comLegenda };
}

async function ligarALegendaDoYouTube(youtube, worker) {
  await youtube.circulo.click();
  await youtube.caixinha.waitFor();
  await youtube.caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  const corpo = await receber(worker, 1);
  guardar('relato-youtube-legenda-desligada.json', corpo);
  doSiteSemSuporte(corpo, { tela: 'overlay', tabela: true, endereco: 'https://www.youtube.com/watch?v=prova983' });
  passo('o relato do YouTube com a legenda desligada diz site-sem-suporte, leitor nenhum e tentado.tabela verdadeiro; endereço só com o id do vídeo');

  await youtube.page.mouse.move(5, 5);
  await ate(async () => (await youtube.aviso.textContent()) === '', 'o aviso do relato fechar', { vezes: 120 });
  await semSuporte(youtube, 'YouTube com a legenda desligada, o aviso do relato fechado');

  await youtube.page.evaluate(legenda => {
    const janela = document.createElement('div');
    janela.style.cssText = 'position:absolute;left:0;right:0;bottom:40px;text-align:center';
    janela.innerHTML = '<span class="captions-text"><span class="ytp-caption-segment"></span></span>';
    janela.querySelector('.ytp-caption-segment').textContent = legenda;
    document.querySelector('.ytp-caption-window-container').append(janela);
  }, LEGENDA);
  const ligou = Date.now();
  await youtube.botao.waitFor({ timeout: 8000 });
  await comOBotao(youtube, 'YouTube depois de ligar a legenda');
  assert.strictEqual(await youtube.aviso.textContent(), '', 'o botão volta sozinho, sem aviso aberto');
  await youtube.foto('6-youtube-legenda-ligada-botao-de-volta.png');
  passo(`ligar a legenda do YouTube volta o botão normal em ${((Date.now() - ligou) / 1000).toFixed(1)} s`);
  await youtube.page.keyboard.press('Alt+KeyS');
  await ate(async () => (await youtube.aviso.textContent()).includes('Frase minerada'), 'a frase minerada');
  passo('e minera a legenda: "Frase minerada"');
}

async function caixinhaDoCirculo(a, paginas, worker) {
  await a.page.bringToFront();
  await a.circulo.click();
  await a.caixinha.waitFor();
  const campo = a.caixinha.getByRole('textbox', { name: 'O que aconteceu?' });
  assert.strictEqual(await campo.inputValue(), INICIO_DA_DESCRICAO, 'a descrição já começa com "Site sem suporte"');
  await a.foto('7-caixinha-enviar-como-bug.png');
  await a.page.keyboard.type('Curso da faculdade, player próprio.');
  await a.caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  const corpo = await receber(worker, 2);
  guardar('relato-do-circulo.json', corpo);
  doSiteSemSuporte(corpo, { tela: 'overlay', tabela: false, endereco: paginas.url('/sem-legenda.html').replace(/\?.*$/, '') });
  assert.strictEqual(corpo.descricao, `${INICIO_DA_DESCRICAO}Curso da faculdade, player próprio.`);
  passo('o clique no círculo abre "Pedir este site" com "Site sem suporte." no início; o relato chega com site-sem-suporte, leitor nenhum, tentado e o endereço só no privado');
}

async function popupDoSiteSemSuporte(navegador, a, paginas, worker) {
  await a.page.bringToFront();
  const bolha = await abrirABolhaComoOCliqueNoIcone(navegador);
  await bolha.ate('!!document.querySelector("#sem-suporte")', 'o aviso do site sem suporte na bolha');
  const vista = await bolha.avaliar(`(() => {
    const aviso = document.querySelector('#sem-suporte');
    const corpo = document.querySelector('.popup-corpo');
    return {
      primeiro: corpo.firstElementChild === aviso,
      texto: aviso.textContent,
      botoes: [...aviso.querySelectorAll('button')].map(b => b.textContent),
      reportarDoCabecalho: getComputedStyle(document.querySelector('#relato-abrir')).display,
    };
  })()`);
  assert.ok(vista.primeiro, 'o popup começa pelo aviso');
  assert.ok(vista.texto.startsWith('Este site ainda não tem suporte.'), vista.texto);
  assert.deepStrictEqual(vista.botoes, ['Pedir este site'], 'um botão só');
  assert.strictEqual(vista.reportarDoCabecalho, 'none', 'o Reportar do cabeçalho some nessa tela');
  await bolha.foto(path.join(process.env.EVIDENCIAS, '8-popup-este-site-ainda-nao-tem-suporte.png'));
  passo("o popup (a bolha de verdade, pelo ícone) nessa aba começa por \"Este site ainda não tem suporte.\" com um botão só, \"Pedir este site\", e sem o Reportar do cabeçalho");
  await bolha.clicar('#sem-suporte button');
  await bolha.ate(`document.querySelector('${CAIXINHA} #relato-titulo')?.textContent === 'Pedir este site'`, 'a caixinha "Pedir este site" na bolha');
  assert.strictEqual(await bolha.avaliar(`document.querySelector('${CAIXINHA} textarea').value`), INICIO_DA_DESCRICAO);
  await bolha.clicar(`${CAIXINHA} .relato__enviar`);
  const corpo = await receber(worker, 3);
  guardar('relato-do-popup.json', corpo);
  doSiteSemSuporte(corpo, { tela: 'popup', tabela: false, endereco: paginas.url('/sem-legenda.html').replace(/\?.*$/, '') });
  passo('o "Pedir este site" do popup manda o relato com tela popup, site-sem-suporte, leitor nenhum e o que foi tentado');
  await bolha.fechar();
}

async function popupDeQuemMinera(navegador, a) {
  await a.page.bringToFront();
  const bolha = await abrirABolhaComoOCliqueNoIcone(navegador);
  await esperar(1500);
  const vista = await bolha.avaliar('({ aviso: !!document.querySelector("#sem-suporte"), reportar: getComputedStyle(document.querySelector("#relato-abrir")).display })');
  assert.deepStrictEqual(vista.aviso, false, 'numa aba que minera não há o aviso');
  assert.notStrictEqual(vista.reportar, 'none', 'o Reportar do cabeçalho fica');
  await bolha.foto(path.join(process.env.EVIDENCIAS, '9-popup-numa-aba-que-minera.png'));
  passo('o popup numa aba que minera não tem o aviso e mantém o Reportar do cabeçalho');
  await bolha.fechar();
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-983-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const porta = await reservarUmaPorta(pasta);
  const paginas = await subirAsPaginas();
  const navegador = await abrirOChromium({ pasta, portaDoWorker: porta, dominio: DOMINIO, portaDeDepuracao: 9383 });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl'), porta });
  const browser = await chromium.connectOverCDP(navegador.endereco);
  try {
    await navegador.sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
    const [context] = browser.contexts();
    const daTentativa = await umaTentativaSemLegenda(context, paginas);
    await daTentativa.page.close();
    const { semLegenda, youtube, comLegenda } = await sessentaSegundosTocando(context, paginas);
    await ligarALegendaDoYouTube(youtube, worker);
    await caixinhaDoCirculo(semLegenda, paginas, worker);
    await popupDoSiteSemSuporte(navegador, semLegenda, paginas, worker);
    await popupDeQuemMinera(navegador, comLegenda);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await browser.close().catch(() => {});
    await navegador.fechar();
    await worker.fechar();
    await paginas.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
