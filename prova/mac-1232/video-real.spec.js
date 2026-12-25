'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect, botaoFlutuante } = require('../../e2e/fixtures');
const { fotografar, registrarEstado } = require('../../e2e/evidencias-mineracao');

const VIDEO = 'https://commons.wikimedia.org/wiki/File:Will_Wikipedia_exist_in_20_years-.webm?embedplayer=yes';
const PALAVRAS_NOVAS = ['lunch', 'fortune', 'charity', 'sister', 'bank', 'team', 'welfare', 'déjeuner', 'chance', 'directrice', 'projets', 'banque', 'santé', 'équipe'];
const FIM_DO_TRECHO_S = 66;
const PASTA = process.env.PM_EVIDENCE_DIR;
const NA_BASE = process.env.PM_PRODUTO === 'base';

const legendaBaixada = lang => fs.readFileSync(path.join(process.env.PM_LEGENDAS, `${lang}.srt`), 'utf8');
const normal = texto => texto.replace(/\s+/g, ' ').trim();
const falasDe = srt => srt.replace(/\r/g, '').split(/\n\n+/).map(bloco => normal(bloco.split('\n').slice(2).join(' '))).filter(Boolean);

const inglesas = new Set(falasDe(legendaBaixada('en')));
const francesas = falasDe(legendaBaixada('fr')).slice(0, 9);
const vocabulario = [...new Set(['en', 'fr'].flatMap(lang => legendaBaixada(lang).toLowerCase().match(/\p{L}+/gu)))]
  .filter(palavra => !PALAVRAS_NOVAS.includes(palavra));
const temFrances = texto => francesas.some(fala => texto.includes(fala));

const hoje = () => {
  const agora = new Date();
  return [agora.getFullYear(), String(agora.getMonth() + 1).padStart(2, '0'), String(agora.getDate()).padStart(2, '0')].join('-');
};

async function prepararMineracao(extensao, fakes) {
  fakes.anki.definirVocabulario('en', vocabulario);
  await extensao.gravarStorage({
    pm_auto_miner_settings: { en: { enabled: true, dailyLimit: 100 }, ru: { enabled: false, dailyLimit: 20 } },
    pm_auto_miner_daily: { date: hoje(), en: { count: 0 }, ru: { count: 0 } },
    ankiBridgePresets: { en: { nivel: 'intermediario' } },
  });
  await extensao.serviceWorker.evaluate(() => {
    globalThis.eventos = [];
    chrome.storage.onChanged.addListener(mudou => {
      if (mudou.pm_auto_miner_last_event) globalThis.eventos.push(mudou.pm_auto_miner_last_event.newValue);
    });
  });
}

async function tocarDoComeco(page, lang) {
  await page.goto(VIDEO, { waitUntil: 'load' });
  await page.locator('.mw-tmh-play, .vjs-big-play-button').first().click({ timeout: 20000 })
    .catch(() => page.evaluate(() => document.querySelector('video').play()));
  await page.waitForFunction(() => [...document.querySelectorAll('video')].some(v => !v.paused && v.textTracks.length >= 2), null, { timeout: 90000 });
  await page.evaluate(async idioma => {
    const video = [...document.querySelectorAll('video')].find(v => v.textTracks.length >= 2);
    globalThis.falas = [];
    for (const faixa of video.textTracks) {
      faixa.mode = faixa.language === idioma ? 'showing' : 'disabled';
      faixa.addEventListener('cuechange', () => {
        for (const cue of faixa.activeCues || []) if (!globalThis.falas.includes(cue.text)) globalThis.falas.push(cue.text);
      });
    }
    video.muted = true;
    video.currentTime = 0;
    await video.play();
  }, lang);
}

const tocouAte = (page, segundos) => page.waitForFunction(
  s => [...document.querySelectorAll('video')].some(v => v.textTracks.length >= 2 && v.currentTime >= s), segundos, { timeout: 200000 });

function fotografarATela(nome) {
  if (process.platform !== 'darwin') return;
  try {
    execFileSync('screencapture', ['-x', path.join(PASTA, nome)], { timeout: 20000 });
  } catch (erro) {
    console.log(`sem foto da tela inteira: ${erro.message}`);
  }
}

async function ondeRodou(page) {
  return {
    plataforma: process.platform,
    processador: process.arch,
    sistema: os.release(),
    comJanela: Boolean(process.env.HEADED),
    navegador: page.context().browser()?.version() || await page.evaluate(() => navigator.userAgent),
  };
}

async function tocarEResumir({ page, extensao, fakes }, lang) {
  await page.context().route(/^https:\/\/[a-z.]*wikimedia\.org\//, rota => rota.continue());
  await prepararMineracao(extensao, fakes);
  await tocarDoComeco(page, lang);
  await tocouAte(page, 13.5);
  await expect(botaoFlutuante(page)).toBeVisible();
  await fotografar(page, `video-${lang}.png`);
  fotografarATela(`tela-${lang}.png`);
  await tocouAte(page, FIM_DO_TRECHO_S);
  await registrarEstado(extensao, `estado-${lang}.json`);
  const resumo = {
    onde: await ondeRodou(page),
    produto: NA_BASE ? 'base' : 'pr',
    falas: await page.evaluate(() => globalThis.falas),
    mandadas: (await extensao.serviceWorker.evaluate(() => globalThis.eventos)).map(({ action, reason, lang: idioma, texto }) => ({ action, reason, idioma, texto })),
    frases: (await extensao.frases()).map(({ texto, idioma, keywords }) => ({ texto, idioma, keywords })),
  };
  fs.writeFileSync(path.join(PASTA, `resumo-${lang}.json`), `${JSON.stringify(resumo, null, 1)}\n`);
  const contagem = { falas: resumo.falas.length, mandadas: resumo.mandadas.length, francesasMandadas: resumo.mandadas.filter(m => temFrances(m.texto)).length,
    frases: resumo.frases.length, francesasSalvas: resumo.frases.filter(f => temFrances(f.texto)).length };
  console.log(`CONTAGEM ${resumo.produto} ${lang} ${JSON.stringify(contagem)}`);
  return { ...resumo, contagem };
}

test('as nove falas de controle são só da faixa francesa', () => {
  expect(francesas).toHaveLength(9);
  expect(francesas.filter(fala => inglesas.has(fala))).toEqual([]);
});

test('vídeo público com a legenda em inglês: as falas em inglês são mandadas e gravadas', async ({ page, extensao, fakes }) => {
  test.skip(NA_BASE, 'a base só serve de controle para a faixa francesa');
  const { contagem, frases, falas } = await tocarEResumir({ page, extensao, fakes }, 'en');
  expect(contagem.mandadas).toBeGreaterThanOrEqual(falas.length - 3);
  expect(frases.length).toBeGreaterThanOrEqual(4);
  expect(frases.every(f => f.idioma === 'Inglês')).toBe(true);
});

test('vídeo público com a legenda em francês', async ({ page, extensao, fakes }) => {
  const { contagem, falas } = await tocarEResumir({ page, extensao, fakes }, 'fr');
  expect(falas.map(normal).filter(temFrances)).toHaveLength(9);
  if (NA_BASE) {
    expect(contagem.francesasMandadas).toBeGreaterThanOrEqual(7);
    expect(contagem.francesasSalvas).toBeGreaterThanOrEqual(3);
    return;
  }
  expect(contagem.francesasMandadas).toBe(0);
  expect(contagem.francesasSalvas).toBe(0);
  expect(contagem.mandadas).toBeGreaterThanOrEqual(5);
  expect(contagem.frases).toBeGreaterThanOrEqual(1);
});
