'use strict';

const assert = require('assert');
const test = require('node:test');
const { montarPagina } = require('./pagina-com-video.js');

const respostaDe = mensagem => (mensagem.type === 'MINERAR' ? { ok: true, frase: { texto: mensagem.texto } } : undefined);

const paginaComFaixa = (texto, opcoes) => {
  const p = montarPagina({ hostname: 'exemplo.com', aoMandar: respostaDe, ...opcoes });
  p.pagina.faixas = [{ mode: 'showing', language: '', activeCues: [{ text: texto }] }];
  return p;
};

const mineradoDaFaixa = texto => {
  const p = paginaComFaixa(texto);
  p.clicar();
  return p.mineradas().map(m => [m.texto, m.idioma]);
};

for (const [idioma, texto] of [
  ['Japonês', '何をしたいのか分からない。'],
  ['Japonês', 'はい'],
  ['Chinês', '我不知道你想做什么。'],
  ['Coreano', '네가 뭘 원하는지 모르겠어.'],
  ['Coreano', '가자'],
]) {
  test(`a legenda "${texto}" de um site qualquer é lida e gravada em ${idioma}`, () => {
    assert.deepStrictEqual(mineradoDaFaixa(texto), [[texto, idioma]]);
  });
}

const MENU_E_BOTAO = ['字幕', '次のエピソード', '日本語', '한국어 [CC]', '中文（简体）', '다음 에피소드', '跳过片头'];

test('o nome de um idioma no menu e o botão do player não são legenda', () => {
  for (const texto of MENU_E_BOTAO) assert.deepStrictEqual(mineradoDaFaixa(texto), [], texto);
  assert.strictEqual(mineradoDaFaixa('日本語が話せますか。').length, 1, 'a fala que cita o idioma é legenda');
});

const mineradoDaTela = (hostname, ...textos) => {
  const p = montarPagina({ hostname, aoMandar: respostaDe });
  p.textosEmbaixoDoVideo(...textos);
  p.clicar();
  return p.mineradas().map(m => [m.texto, m.idioma]);
};

test('o Prime Video sem os seletores diretos lê a legenda japonesa pela posição, e não o menu de idiomas', () => {
  assert.deepStrictEqual(mineradoDaTela('www.primevideo.com', '何をしたいのか分からない。', '中文（简体）', '한국어 [CC]'), [['何をしたいのか分からない。', 'Japonês']]);
});

test('a leitura visual aceita a fala asiática curta, e não o selo de duas letras', () => {
  assert.deepStrictEqual(mineradoDaTela('exemplo.com', '大丈夫か'), [['大丈夫か', 'Japonês']]);
  assert.deepStrictEqual(mineradoDaTela('exemplo.com', '新着'), []);
  assert.deepStrictEqual(mineradoDaTela('exemplo.com', 'GIF'), []);
});

const INGLESA = 'She went to the other side.';
const JAPONESA = '何をしたいのか分からない。';
const faixa = texto => ({ mode: 'showing', language: '', activeCues: [{ text: texto }] });

test('com duas legendas na tela, a que já era lida continua valendo antes da asiática', () => {
  const p = montarPagina({ hostname: 'exemplo.com', aoMandar: respostaDe });
  p.legendasNaPagina(JAPONESA, INGLESA);
  p.clicar();
  p.legendasNaPagina();
  p.pagina.faixas = [faixa(JAPONESA), faixa(INGLESA)];
  p.clicar();
  p.legendasNaPagina('写真の説明です。');
  p.clicar();
  p.pagina.faixas = [];
  p.clicar();
  assert.deepStrictEqual(p.mineradas().map(m => m.texto), [INGLESA, INGLESA, INGLESA, '写真の説明です。'], 'dois elementos; duas faixas; a faixa antes do texto asiático da página; só ele');
});

test('na leitura pela posição, o texto asiático só vale quando não há outro', () => {
  for (const hostname of ['www.primevideo.com', 'exemplo.com']) {
    for (const textos of [[JAPONESA, INGLESA], [INGLESA, JAPONESA]]) assert.deepStrictEqual(mineradoDaTela(hostname, ...textos), [[INGLESA, 'Inglês']], hostname);
  }
});

test('a Mineração automática não manda a legenda asiática que passou a ser lida', () => {
  const hoje = { settings: { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: 20 } }, daily: {} };
  const p = paginaComFaixa(JAPONESA, { estado: hoje });
  p.olhar(0);
  p.olhar(700);
  assert.deepStrictEqual(p.candidatas(), []);
  p.pagina.faixas = [faixa(INGLESA)];
  p.olhar(1400);
  p.olhar(2100);
  assert.deepStrictEqual(p.candidatas().map(c => c.texto), [INGLESA]);
});

test('com uma faixa asiática ligada, a legenda inglesa ou russa da tela continua sendo a lida', () => {
  for (const [texto, idioma] of [[INGLESA, 'Inglês'], ['Я не знаю, что делать.', 'Russo']]) {
    const p = paginaComFaixa(JAPONESA);
    p.textosEmbaixoDoVideo(texto);
    p.clicar();
    assert.deepStrictEqual(p.mineradas().map(m => [m.texto, m.idioma]), [[texto, idioma]]);
  }
});

const CUE_DA_MAX = '[class^="TextCue-Fuse-Web-Play"],[class*=" TextCue-Fuse-Web-Play"]';

test('no Max, a legenda asiática do player não passa na frente da inglesa de outro elemento', () => {
  const p = montarPagina({ hostname: 'play.hbomax.com', aoMandar: respostaDe });
  p.noSeletor(CUE_DA_MAX, JAPONESA);
  p.noSeletor('[data-testid*="subtitle" i]', INGLESA);
  p.clicar();
  p.noSeletor('[data-testid*="subtitle" i]');
  p.clicar();
  assert.deepStrictEqual(p.mineradas().map(m => m.texto), [INGLESA, JAPONESA]);
});

test('no Prime Video, entre duas candidatas pela posição vale a última da página', () => {
  assert.deepStrictEqual(mineradoDaTela('www.primevideo.com', 'The first one here.', 'The second one here.'), [['The second one here.', 'Inglês']]);
});

test('uma linha asiática no meio não faz a Mineração automática pular a fala inglesa curta seguinte', () => {
  const hoje = { settings: { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } }, daily: {} };
  const p = montarPagina({ estado: hoje, aoMandar: respostaDe });
  [INGLESA, JAPONESA, 'Okay.'].forEach((texto, i) => {
    p.legenda(texto);
    p.olhar(i * 1400);
    p.olhar(i * 1400 + 700);
  });
  assert.deepStrictEqual(p.candidatas().map(c => c.texto), [INGLESA, 'Okay.']);
});
