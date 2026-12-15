'use strict';

const { test, expect } = require('../fixtures');
const {
  quiz, responder, fraseDaPergunta, CERTA, OS_DOIS, grupo, CINCO_CERTAS_E_UMA_ERRADA, naParte2, chegarAoNivelSugerido,
  numerosDoResultado, conquistasDoResultado,
} = require('../apoio-do-quiz');

const SEIS_CERTAS = ['certo', 'certo', 'certo', 'certo', 'certo', 'certo'];
const ACORDE = [523.25, 659.25, 783.99, 1046.5];
const BRILHO = [1046.5, 1318.51, 1567.98, 2093];
const trilha = page => quiz(page, 'Inglês').locator('.quiz__cristal').evaluateAll(lista => lista.map(no => no.dataset.marca).join(' '));
const sequencia = page => quiz(page, 'Inglês').locator('.quiz__sequencia');
const corDoToken = (page, token) => page.evaluate((nome) => {
  const amostra = document.body.appendChild(document.createElement('i'));
  amostra.style.color = `var(${nome})`;
  const cor = getComputedStyle(amostra).color;
  amostra.remove();
  return cor;
}, token);
const ultimasNotas = async page => (await page.evaluate(() => window.__sons)).notas.slice(-4).map(n => n.hz);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const sons = window.__sons = { contextos: 0, notas: [] };
    window.AudioContext = class {
      constructor() { sons.contextos++; this.currentTime = 0; this.state = 'running'; this.destination = {}; }
      createOscillator() {
        const o = { type: '', frequency: { value: 0 }, connect() {}, stop() {}, start() { sons.notas.push({ hz: o.frequency.value, tipo: o.type }); } };
        return o;
      }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
      resume() {}
    };
  });
});

const sons = page => page.evaluate(() => window.__sons);
const botaoDeSom = (page, idioma = 'Inglês') => quiz(page, idioma).getByRole('button', { name: 'Som', exact: true });

test.describe('o som', () => {
  test('nada toca antes do primeiro toque, e o botão de som está à vista em toda tela do quiz', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    await relogioParado();
    await extensao.gravarStorage({ pm_auto_miner_settings: OS_DOIS });
    await page.goto(extensao.url('painel.html#boas-vindas/nivel'));
    await expect(page.locator('.bv-card h2')).toHaveText('Escolher o nível do cartão');
    expect(await sons(page)).toEqual({ contextos: 0, notas: [] });

    await grupo(page, 'Russo').getByRole('button', { name: 'Não sei meu nível, quero descobrir' }).click();
    await expect(botaoDeSom(page, 'Russo')).toBeVisible();
    await expect(botaoDeSom(page, 'Russo')).toHaveAttribute('aria-pressed', 'true');
    await quiz(page, 'Russo').getByRole('button', { name: 'Já leio' }).click();
    await expect(botaoDeSom(page, 'Russo')).toBeVisible();
    expect(await sons(page)).toEqual({ contextos: 0, notas: [] });
  });

  test('cada acerto seguido toca uma nota mais alta, e errar não toca nada', async ({ page, extensao, fakes, relogioParado }) => {
    const partida = await naParte2({ page, extensao, fakes, relogioParado });

    await responder(partida, 'certo');
    const primeiro = (await sons(page)).notas;
    await responder(partida, 'certo');
    const depois = (await sons(page)).notas;
    expect(primeiro).toHaveLength(2);
    expect(depois).toHaveLength(4);
    expect(depois[2].hz).toBeGreaterThan(primeiro[0].hz);

    await responder(partida, 'errado');
    expect((await sons(page)).notas.slice(0, 4)).toEqual(depois);
    expect((await sons(page)).notas.length).toBeGreaterThan(4);
  });

  test('o chute errado e “Não sei” não tocam a nota de acerto', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    const partida = await naParte2({ page, extensao, fakes, relogioParado });

    await responder(partida, 'errado');
    expect((await sons(page)).notas).toEqual([]);
    await quiz(page, 'Inglês').getByRole('button', { name: 'Não sei', exact: true }).click();
    expect((await sons(page)).notas).toEqual([{ hz: 330, tipo: 'triangle' }]);
  });

  test('o terceiro acerto seguido ganha uma terceira nota, e errar depois dele continua mudo', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    const partida = await naParte2({ page, extensao, fakes, relogioParado });

    await responder(partida, 'certo');
    await responder(partida, 'certo');
    expect((await sons(page)).notas).toHaveLength(4);
    await responder(partida, 'certo');
    const noTerceiro = (await sons(page)).notas;
    expect(noTerceiro).toHaveLength(7);
    expect(noTerceiro[6].hz).toBeGreaterThan(noTerceiro[5].hz);

    const certa = CERTA[await fraseDaPergunta(page, 'Inglês', fakes)];
    await quiz(page, 'Inglês').locator('.quiz__opcao').filter({ hasNotText: certa }).first().click();
    await expect(quiz(page, 'Inglês').locator('.quiz__opcao[data-estado="errada"]')).toHaveCount(1);
    expect((await sons(page)).notas).toHaveLength(7);
  });

  test('com o som desligado, o acerto não toca nada e o botão diz que está desligado', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    const partida = await naParte2({ page, extensao, fakes, relogioParado });

    await botaoDeSom(page).click();
    await expect(botaoDeSom(page)).toHaveAttribute('aria-pressed', 'false');
    await responder(partida, 'certo');
    await expect(quiz(page, 'Inglês')).toContainText('Pontos: 10');
    expect(await sons(page)).toEqual({ contextos: 0, notas: [] });
  });
});

test.describe('a festa do acerto', () => {
  test('o acerto pula, solta confete, mostra os pontos e sobe o placar; a sequência faz os pontos crescerem', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    const partida = await naParte2({ page, extensao, fakes, relogioParado });
    await expect(quiz(page, 'Inglês')).toContainText('Pontos: 0');

    const certa = quiz(page, 'Inglês').locator('.quiz__opcao[data-estado="certa"]');
    await quiz(page, 'Inglês').locator('.quiz__opcao').nth(1).click();
    await expect(certa.locator('.quiz__ganho')).toHaveText('+10');
    await expect(quiz(page, 'Inglês').locator('.quiz__ganho')).toHaveCount(1);
    await expect(certa).toHaveAttribute('data-pulo', '');
    await expect(certa.locator('.quiz__pedaco').first()).toBeAttached();
    const primeiro = await certa.locator('.quiz__pedaco').count();
    await expect(quiz(page, 'Inglês')).toContainText('Pontos: 10');
    await expect(certa).toHaveCSS('opacity', '1');
    await expect(quiz(page, 'Inglês').locator('.quiz__opcao:disabled:not([data-estado])').first()).toHaveCSS('opacity', '0.45');
    await partida.relogio.avancar(1000);

    const certa2 = CERTA[await fraseDaPergunta(page, 'Inglês', fakes)];
    await quiz(page, 'Inglês').locator('.quiz__opcao').getByText(certa2, { exact: true }).click();
    await expect(quiz(page, 'Inglês').locator('.quiz__ganho').last()).toHaveText('+20');
    await expect(quiz(page, 'Inglês')).toContainText('Pontos: 30');
    expect(await certa.locator('.quiz__pedaco').count()).toBeGreaterThan(primeiro);
  });

  test('errar mostra a certa marcada, sem pulo, sem confete e sem pontos', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado — a festa é só o que aparece na tela; nada é guardado até Usar este nível.
    await naParte2({ page, extensao, fakes, relogioParado });

    await quiz(page, 'Inglês').locator('.quiz__opcao').nth(0).click();
    await expect(quiz(page, 'Inglês').locator('.quiz__opcao[data-estado="certa"]')).toHaveCount(1);
    await expect(quiz(page, 'Inglês').locator('.quiz__opcao[data-pulo]')).toHaveCount(0);
    await expect(quiz(page, 'Inglês').locator('.quiz__pedaco')).toHaveCount(0);
    await expect(quiz(page, 'Inglês').locator('.quiz__ganho')).toHaveCount(0);
    await expect(quiz(page, 'Inglês')).toContainText('Pontos: 0');
  });
});

test.describe('a trilha e a sequência', () => {
  test('cada pergunta vira um cristal com o desfecho dela, e a da vez fica marcada', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado — a trilha é só o que aparece na tela; nada é guardado até Usar este nível.
    const partida = await naParte2({ page, extensao, fakes, relogioParado });
    await expect.poll(() => trilha(page)).toBe('atual falta falta');
    await expect(quiz(page, 'Inglês').locator('.quiz__trilha')).toHaveAttribute('aria-hidden', 'true');

    await responder(partida, 'certo');
    await expect.poll(() => trilha(page)).toBe('acertou atual falta');
    await responder(partida, 'errado');
    await expect.poll(() => trilha(page)).toBe('acertou errou atual');
    await quiz(page, 'Inglês').getByRole('button', { name: 'Não sei', exact: true }).click();
    await expect(quiz(page, 'Inglês').locator('.quiz__feedback')).toHaveText('A certa está marcada.');
    await expect.poll(() => trilha(page)).toBe('acertou errou pulou');
  });

  test('a sequência esquenta até o terceiro acerto seguido, a fala conta as seguidas e o erro esfria tudo', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    const partida = await naParte2({ page, extensao, fakes, relogioParado });
    await expect(sequencia(page)).toHaveAttribute('data-calor', '0');

    for (const [calor, fala] of [['1', 'Certo.'], ['2', 'Certo. 2 seguidas.'], ['3', 'Certo. 3 seguidas.']]) {
      const certa = CERTA[await fraseDaPergunta(page, 'Inglês', fakes)];
      await quiz(page, 'Inglês').locator('.quiz__opcao').getByText(certa, { exact: true }).click();
      await expect(sequencia(page)).toHaveAttribute('data-calor', calor);
      await expect(quiz(page, 'Inglês').locator('.quiz__feedback')).toHaveText(fala);
      await partida.relogio.avancar(1000);
    }
    await expect(quiz(page, 'Inglês')).toContainText('Pergunta 4 de 6');
    await expect(quiz(page, 'Inglês')).toHaveCSS('border-top-color', await corDoToken(page, '--veio-accent'));

    await responder(partida, 'errado');
    await expect(sequencia(page)).toHaveAttribute('data-calor', '0');
    await expect(sequencia(page)).toHaveText('Sequência: 0');
  });
});

test.describe('a Revelação', () => {
  test('as portas enchem até o nível, o acorde e o confete grande vêm, e os números entram depois', async ({ page, extensao, fakes, relogioParado }) => {
    await chegarAoNivelSugerido({ page, extensao, fakes, relogioParado }, CINCO_CERTAS_E_UMA_ERRADA);

    const portas = quiz(page, 'Inglês').locator('.quiz__porta');
    await expect(portas).toHaveCount(3);
    await expect(quiz(page, 'Inglês').locator('.quiz__porta[data-cheia]')).toHaveCount(2);
    await expect(quiz(page, 'Inglês').locator('.quiz__porta[data-alvo]')).toHaveText('Intermediário');
    await expect(quiz(page, 'Inglês').locator('.quiz__confete--revelacao .quiz__pedaco').first()).toBeAttached();
    const [alvo, outra] = await portas.evaluateAll(lista => [lista[1], lista[2]].map(no => getComputedStyle(no).backgroundColor));
    expect(alvo).toBe(outra);
    await expect(quiz(page, 'Inglês').locator('.quiz__confete--revelacao .quiz__pedaco').first()).toHaveCSS('opacity', '0');
    await expect(numerosDoResultado(page)).toHaveText(['Certas5 de 6', 'Melhor sequência5', 'Escuta2 de 2', 'Pontos150']);
    await expect(conquistasDoResultado(page)).toHaveText(['Sequência de 5', 'Bom ouvido']);
    expect((await sons(page)).notas.filter(n => n.tipo === 'triangle').length).toBeGreaterThanOrEqual(10);
    expect(await ultimasNotas(page)).toEqual(ACORDE);
    await expect(quiz(page, 'Inglês').locator('.quiz__confete--perfeita')).toHaveCount(0);
  });

  test('a rodada perfeita ganha a conquista, o brilho depois do acorde e um segundo confete; os pontos contam até o total', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    await chegarAoNivelSugerido({ page, extensao, fakes, relogioParado }, SEIS_CERTAS);

    await expect(conquistasDoResultado(page)).toHaveText(['Rodada perfeita', 'Sequência de 6', 'Bom ouvido']);
    await expect(numerosDoResultado(page)).toHaveText(['Certas6 de 6', 'Melhor sequência6', 'Escuta2 de 2', 'Pontos200']);
    await expect(quiz(page, 'Inglês').locator('.quiz__confete--perfeita .quiz__pedaco').first()).toBeAttached();
    expect(await ultimasNotas(page)).toEqual(BRILHO);
    const contador = quiz(page, 'Inglês').locator('.quiz__valor[data-conta]');
    await expect.poll(() => contador.evaluate(no => getComputedStyle(no).getPropertyValue('--quiz-n').trim())).toBe('200');
  });

  test('quem não ganhou conquista não vê a lista delas, só os números', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    await chegarAoNivelSugerido({ page, extensao, fakes, relogioParado }, ['errado', 'errado', 'nao sei']);

    await expect(numerosDoResultado(page)).toHaveText(['Certas0 de 3', 'Melhor sequência0', 'Escuta0 de 1', 'Pontos0']);
    await expect(quiz(page, 'Inglês').getByRole('list', { name: 'Conquistas' })).toHaveCount(0);
  });
});

test.describe('em 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a Revelação cabe no quiz: nada passa da borda e o nome de cada porta fica dentro dela', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    await chegarAoNivelSugerido({ page, extensao, fakes, relogioParado }, CINCO_CERTAS_E_UMA_ERRADA);

    const medidas = await quiz(page, 'Inglês').evaluate(no => {
      const caixa = no.getBoundingClientRect();
      const filhos = [...no.querySelectorAll('*:not(.quiz__confete, .quiz__confete *)')].map(f => f.getBoundingClientRect()).filter(r => r.width);
      return {
        passaDaDireita: Math.max(0, ...filhos.map(r => r.right - caixa.right)),
        rolagem: no.scrollWidth - no.clientWidth,
        portas: [...no.querySelectorAll('.quiz__porta')].map(porta => {
          const nome = document.createRange();
          nome.selectNodeContents(porta.querySelector('.quiz__porta-nome'));
          const t = nome.getBoundingClientRect();
          const p = porta.getBoundingClientRect();
          return Math.min(t.left - p.left, p.right - t.right);
        }),
      };
    });
    expect(medidas.passaDaDireita).toBeLessThanOrEqual(0);
    expect(medidas.rolagem).toBeLessThanOrEqual(0);
    expect(Math.min(...medidas.portas)).toBeGreaterThanOrEqual(2);
  });
});

test.describe('menos movimento', () => {
  test.use({ reducedMotion: 'reduce' });

  test('a certa só muda de cor: não pula, não solta confete nem mostra “+10”', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado — a festa é só o que aparece na tela; nada é guardado até Usar este nível.
    await naParte2({ page, extensao, fakes, relogioParado });

    await quiz(page, 'Inglês').locator('.quiz__opcao').nth(1).click();
    const certa = quiz(page, 'Inglês').locator('.quiz__opcao[data-estado="certa"]');
    await expect(certa).toHaveCount(1);
    await expect(certa).toHaveCSS('animation-name', 'none');
    await expect(certa).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(quiz(page, 'Inglês').locator('.quiz__pedaco')).toHaveCount(0);
    await expect(quiz(page, 'Inglês').locator('.quiz__ganho')).toBeHidden();
    await expect(quiz(page, 'Inglês')).toContainText('Pontos: 10');
  });

  test('a Revelação já mostra as portas no nível, sem confete e sem animação', async ({ page, extensao, fakes, relogioParado }) => {
    await chegarAoNivelSugerido({ page, extensao, fakes, relogioParado }, ['errado', 'certo', 'certo']);

    await expect(quiz(page, 'Inglês').locator('.quiz__porta[data-cheia]')).toHaveCount(1);
    await expect(quiz(page, 'Inglês').locator('.quiz__porta[data-alvo]')).toHaveText('Iniciante');
    await expect(quiz(page, 'Inglês').locator('.quiz__pedaco')).toHaveCount(0);
    await expect(quiz(page, 'Inglês').locator('.quiz__revelado')).toHaveCSS('animation-name', 'none');
    await expect(quiz(page, 'Inglês').locator('.quiz__porta-enchimento').first()).toHaveCSS('animation-name', 'none');
    await expect(quiz(page, 'Inglês').locator('.quiz__numero').first()).toHaveCSS('animation-name', 'none');
    await expect(quiz(page, 'Inglês').locator('.quiz__valor[data-conta]')).toHaveCSS('animation-name', 'none');
  });

  test('a pergunta entra parada, a errada não balança e a trilha não pulsa', async ({ page, extensao, fakes, relogioParado }) => {
    // Exceção de teste: sem-estado-guardado
    await naParte2({ page, extensao, fakes, relogioParado });
    await expect(quiz(page, 'Inglês').locator('.quiz__opcao').first()).toHaveCSS('animation-name', 'none');
    const daVez = quiz(page, 'Inglês').locator('.quiz__cristal[data-marca="atual"]');
    await expect(daVez).toHaveCSS('animation-name', 'none');
    expect(await daVez.evaluate(no => getComputedStyle(no, '::after').animationName)).toBe('none');

    const certa = CERTA[await fraseDaPergunta(page, 'Inglês', fakes)];
    await quiz(page, 'Inglês').locator('.quiz__opcao').filter({ hasNotText: certa }).first().click();
    const errada = quiz(page, 'Inglês').locator('.quiz__opcao[data-estado="errada"]');
    await expect(errada).toHaveCSS('animation-name', 'none');
    await expect(errada).not.toHaveCSS('border-top-color', await quiz(page, 'Inglês').locator('.quiz__opcao:not([data-estado])').first().evaluate(no => getComputedStyle(no).borderTopColor));
  });
});
