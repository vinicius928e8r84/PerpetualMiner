'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { abrirOQuiz } = require('../apoio-do-quiz');

const CHAVE = 'ankiBridgePresets';
const PREVIA = '/anki/card-preview';
const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };
const OS_DOIS = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: 20 } };
const INICIANTE = 'Ela parou de fumar ano passado.';
const INTERMEDIARIO = 'Desistir de fazer algo, parar de tentar.';
const AVANCADO = 'To stop doing or trying something';

const lista = page => page.getByRole('navigation', { name: 'Passos da configuração' });
const itemDaLista = (page, nome) => lista(page).getByRole('button', { name: new RegExp(`^${nome}`) });
const card = page => page.locator('.bv-card');
const botaoDoCard = (page, nome) => card(page).getByRole('button', { name: nome, exact: true });
const grupo = (page, idioma) => card(page).getByRole('group', { name: idioma });
const estilo = (page, idioma) => grupo(page, idioma).getByRole('radiogroup', { name: 'Nível' });
const nivel = (page, idioma, nome) => estilo(page, idioma).getByRole('radio', { name: nome });
const escolher = (page, idioma, nome) => estilo(page, idioma).locator('label', { hasText: nome }).click();
const previaUnica = page => card(page).locator('.previa');
const cartao = page => previaUnica(page).frameLocator('iframe').locator('body');
const pedidosDaPrevia = fakes => fakes.anki.requisicoes.filter(r => r.caminho === PREVIA).map(r => r.dados);

async function abrirONivel(page, extensao, { automatica = SO_O_INGLES, gravado = {} } = {}) {
  await extensao.gravarStorage({ pm_auto_miner_settings: automatica, ...gravado });
  await page.goto(extensao.url('painel.html#boas-vindas/nivel'));
  await expect(card(page).getByRole('heading', { level: 2 })).toHaveText('Escolher o nível do cartão');
}

// Exceção de teste: sem-estado-guardado
test('sem idioma ligado, o passo diz onde ligar e leva à mineração automática', async ({ page, extensao }) => {
  await abrirONivel(page, extensao, { automatica: { en: { enabled: false, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } } });

  await expect(card(page)).toContainText('Nenhum idioma está ligado. Ligue a mineração automática em um idioma para escolher o nível dele aqui');
  await expect(card(page).locator('.previa')).toHaveCount(0);
  await expect(card(page).getByRole('link', { name: 'Mais estilos em Ajustes de envio' })).toBeVisible();
  await botaoDoCard(page, 'Ligar a mineração automática').click();
  await expect(page).toHaveURL(/#boas-vindas\/automatica$/);
});

test('com o inglês ligado, o passo mostra o Iniciante e a prévia do Cartão; escolher o Intermediário salva o nível e troca a prévia', async ({ page, extensao, fakes }) => {
  await abrirONivel(page, extensao);

  await expect(grupo(page, 'Inglês')).toBeVisible();
  await expect(grupo(page, 'Russo')).toHaveCount(0);
  await expect(nivel(page, 'Inglês', 'Iniciante')).toBeChecked();
  await expect(previaUnica(page)).toContainText('Exemplo do Iniciante em inglês, como o Anki mostra.');
  await expect(cartao(page)).toContainText(INICIANTE);
  await expect(cartao(page)).toContainText('She gave up smoking last year.');
  await expect(itemDaLista(page, 'Escolher o nível do cartão')).not.toHaveAccessibleName(/feito/);

  await escolher(page, 'Inglês', 'Intermediário');
  await expect(previaUnica(page)).toContainText('Exemplo do Intermediário em inglês, como o Anki mostra.');
  await expect(cartao(page)).toContainText(INTERMEDIARIO);
  await expect(cartao(page)).not.toContainText(INICIANTE);

  await expect(itemDaLista(page, 'Escolher o nível do cartão')).toHaveAccessibleName(/feito$/);
  await expect.poll(() => pedidosDaPrevia(fakes)).toEqual([{ lang: 'en', nivel: 'iniciante' }, { lang: 'en', nivel: 'intermediario' }]);
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'intermediario', versao: 1 }, ru: { nivel: 'iniciante', versao: 0 } } });
});

test('clicar no Iniciante que já vem marcado salva o nível, marca o passo e o Tudo pronto o resume (#504)', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);
  await expect(nivel(page, 'Inglês', 'Iniciante')).toBeChecked();
  await expect(itemDaLista(page, 'Escolher o nível do cartão')).not.toHaveAccessibleName(/feito/);

  await escolher(page, 'Inglês', 'Iniciante');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'iniciante', versao: 1 }, ru: { nivel: 'iniciante', versao: 0 } } });
  await expect(itemDaLista(page, 'Escolher o nível do cartão')).toHaveAccessibleName(/feito$/);

  await botaoDoCard(page, 'Continuar').click();
  await page.goto(extensao.url('painel.html#boas-vindas/pronto'));
  await expect(card(page).getByRole('listitem').filter({ hasText: 'Escolher o nível do cartão' })).toContainText('Inglês: Iniciante');
  await expect(card(page).getByRole('listitem').filter({ hasText: 'Escolher o nível do cartão' })).not.toContainText('falta');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'iniciante', versao: 1 } } });
});

test('clicar de novo no nível já salvo não grava outra versão', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);
  await escolher(page, 'Inglês', 'Iniciante');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'iniciante', versao: 1 } } });
  await escolher(page, 'Inglês', 'Iniciante');
  await escolher(page, 'Inglês', 'Intermediário');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'intermediario', versao: 2 } } });
});

test('a prévia tem as duas faces: a Frente só com a Frase e o botão de áudio, e o Verso com o resto do Cartão', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);

  await expect(cartao(page)).toContainText(INICIANTE);
  await previaUnica(page).locator('label', { hasText: 'Frente' }).click();
  await expect(cartao(page)).toContainText('She gave up smoking last year.');
  await expect(cartao(page)).not.toContainText(INICIANTE);
  await expect(cartao(page).locator('.pm-tocar')).toHaveCount(1);
  await previaUnica(page).locator('label', { hasText: 'Verso' }).click();
  await expect(cartao(page)).toContainText(INICIANTE);
  await expect(cartao(page).locator('img')).toHaveAttribute('src', /^data:image\//);
  // Exceção de teste: sem-estado-guardado
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toBeUndefined();
});

test('o Avançado diz o nome do idioma no texto, e o Cartão dele é monolíngue', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);

  await escolher(page, 'Inglês', 'Avançado');
  await expect(estilo(page, 'Inglês')).toHaveAccessibleDescription('Entendo o inglês explicado em inglês');
  await expect(cartao(page)).toContainText(AVANCADO);
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'avancado', versao: 1 } } });
});

test('com os dois idiomas ligados, cada um tem o seu nível e a sua prévia', async ({ page, extensao, fakes }) => {
  await abrirONivel(page, extensao, { automatica: OS_DOIS });

  await expect(grupo(page, 'Inglês')).toBeVisible();
  await expect(grupo(page, 'Russo')).toBeVisible();
  await expect(nivel(page, 'Russo', 'Iniciante')).toBeChecked();
  await expect(previaUnica(page)).toContainText('Prévia do cartão · Inglês');
  await nivel(page, 'Russo', 'Iniciante').focus();
  await expect(previaUnica(page)).toContainText('Prévia do cartão · Russo');
  await expect(cartao(page)).toContainText('Я не мальчик!');
  await expect(cartao(page)).toContainText('Eu não sou um menino!');

  await escolher(page, 'Inglês', 'Avançado');
  await expect(cartao(page)).toContainText(AVANCADO);
  await expect(itemDaLista(page, 'Escolher o nível do cartão')).not.toHaveAccessibleName(/feito/);
  await escolher(page, 'Russo', 'Intermediário');
  await expect(cartao(page)).toContainText('To come or to arrive on foot');
  await expect(cartao(page)).not.toContainText('Eu não sou um menino!');
  await expect(itemDaLista(page, 'Escolher o nível do cartão')).toHaveAccessibleName(/feito$/);
  await expect.poll(() => pedidosDaPrevia(fakes)).toEqual(expect.arrayContaining([{ lang: 'ru', nivel: 'iniciante' }, { lang: 'en', nivel: 'avancado' }, { lang: 'ru', nivel: 'intermediario' }]));
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'avancado', versao: 1 }, ru: { nivel: 'intermediario', versao: 1 } } });
});

test('Tudo pronto resume o nível de cada idioma ligado', async ({ page, extensao }) => {
  await abrirONivel(page, extensao, { gravado: { [CHAVE]: { en: { nivel: 'intermediario', versao: 2 } } } });
  await expect(nivel(page, 'Inglês', 'Intermediário')).toBeChecked();
  await expect(cartao(page)).toContainText(INTERMEDIARIO);

  await page.goto(extensao.url('painel.html#boas-vindas/pronto'));
  await expect(card(page).getByRole('listitem').filter({ hasText: 'Escolher o nível do cartão' })).toContainText('Inglês: Intermediário');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'intermediario', versao: 2 } } });
});

test('Agora não deixa o passo para depois, sem salvar nível nenhum', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);

  await botaoDoCard(page, 'Agora não').click();
  await expect(page).toHaveURL(/#boas-vindas\/chave$/);
  await expect(itemDaLista(page, 'Escolher o nível do cartão')).toHaveAccessibleName(/agora não$/);
  await estadoFinal(extensao, { pm_boas_vindas: { agoraNao: ['nivel'] } });
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toBeUndefined();
});

test('Mais estilos em Ajustes de envio leva à aba dos Ajustes, onde o nível escolhido está salvo', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);
  await escolher(page, 'Inglês', 'Intermediário');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'intermediario' } } });

  await card(page).getByRole('link', { name: 'Mais estilos em Ajustes de envio' }).click();
  await expect(page).toHaveURL(/#anki\/ajustes$/);
  await expect(page.getByRole('form', { name: 'Ajustes de envio · Inglês' }).getByRole('radio', { name: 'Intermediário' })).toBeChecked();
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'intermediario', versao: 1 } } });
});

test.describe('quando a prévia não vem', () => {
  // Exceção de teste: sem-estado-guardado
  test('com a Conexão desligada, a prévia diz que precisa dela e Tentar de novo a mostra quando ela volta', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await abrirONivel(page, extensao);

    await expect(previaUnica(page)).toContainText('A prévia aparece com a Conexão com o Anki ligada.');
    await expect(nivel(page, 'Inglês', 'Intermediário')).toBeEnabled();
    fakes.anki.ligar();
    await previaUnica(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(cartao(page)).toContainText(INICIANTE);
  });

  // Exceção de teste: sem-estado-guardado
  test('trocar Frente/Verso com a prévia sem cartão não lança erro, e a face escolhida vale quando Tentar de novo a monta', async ({ page, extensao, fakes }) => {
    const erros = [];
    page.on('pageerror', erro => erros.push(erro.message));
    fakes.anki.desligar();
    await abrirONivel(page, extensao);
    await expect(previaUnica(page)).toContainText('A prévia aparece com a Conexão com o Anki ligada.');

    await previaUnica(page).locator('label', { hasText: 'Frente' }).click();

    await expect(previaUnica(page).getByRole('radio', { name: 'Frente' })).toBeChecked();
    await expect(previaUnica(page)).toContainText('A prévia aparece com a Conexão com o Anki ligada.');
    expect(erros).toEqual([]);
    fakes.anki.ligar();
    await previaUnica(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(cartao(page)).toContainText('She gave up smoking last year.');
    await expect(cartao(page)).not.toContainText(INICIANTE);
  });

  test('com o Anki na tela de perfis, a prévia também espera a Conexão ligada', async ({ page, extensao, fakes }) => {
    fakes.anki.abrirPerfil(null);
    await abrirONivel(page, extensao);

    await expect(previaUnica(page)).toContainText('A prévia aparece com a Conexão com o Anki ligada.');
  });

  test('uma Conexão sem a rota da prévia pede para atualizar, sem botão de tentar de novo', async ({ page, extensao, fakes }) => {
    fakes.anki.responder('POST', PREVIA, () => ({ status: 404, json: { error: 'not_found' } }));
    await abrirONivel(page, extensao);

    await expect(previaUnica(page)).toContainText('Atualize a Conexão com o Anki para ver a prévia.');
    await expect(previaUnica(page).getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0);
  });

  // Exceção de teste: sem-estado-guardado
  test('um erro da Conexão diz que não deu para montar a prévia e Tentar de novo a monta', async ({ page, extensao, fakes }) => {
    fakes.anki.responder('POST', PREVIA, () => ({ status: 500, json: { error: 'internal_error' } }));
    await abrirONivel(page, extensao);

    await expect(previaUnica(page)).toContainText('Não deu para montar a prévia. Tente de novo.');
    fakes.anki.pararDeResponder('POST', PREVIA);
    await previaUnica(page).getByRole('button', { name: 'Tentar de novo' }).click();
    await expect(cartao(page)).toContainText(INICIANTE);
  });

  // Exceção de teste: sem-estado-guardado — a prévia só desenha o que a Conexão respondeu.
  test('uma prévia que vem sem o CSS do Cartão diz que não deu para montar', async ({ page, extensao, fakes }) => {
    fakes.anki.responder('POST', PREVIA, () => ({ status: 200, json: { front: '<b>frente</b>', back: '<i>verso</i>' } }));
    await abrirONivel(page, extensao);

    await expect(previaUnica(page)).toContainText('Não deu para montar a prévia. Tente de novo.');
    await expect(previaUnica(page).locator('iframe')).toHaveCount(0);
  });

  test('sem a prévia, o nível ainda se escolhe e se salva', async ({ page, extensao, fakes }) => {
    fakes.anki.responder('POST', PREVIA, () => ({ status: 500, json: { error: 'internal_error' } }));
    await abrirONivel(page, extensao);

    await escolher(page, 'Inglês', 'Avançado');
    await expect(previaUnica(page)).toContainText('Não deu para montar a prévia. Tente de novo.');
    await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'avancado', versao: 1 } } });
  });
});

test('escolher um nível não refaz o controle: o foco fica no radio e a seta seguinte salva o nível seguinte', async ({ page, extensao }) => {
  await abrirONivel(page, extensao);
  await expect(nivel(page, 'Inglês', 'Iniciante')).toBeChecked();
  await estilo(page, 'Inglês').evaluate(no => { no.dataset.mesmoNo = 'sim'; });

  await nivel(page, 'Inglês', 'Iniciante').focus();
  await page.keyboard.press('ArrowRight');
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'intermediario', versao: 1 } } });
  await expect(nivel(page, 'Inglês', 'Intermediário')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(nivel(page, 'Inglês', 'Avançado')).toBeFocused();
  await estadoFinal(extensao, { [CHAVE]: { en: { nivel: 'avancado', versao: 2 } } });
  await expect(estilo(page, 'Inglês')).toHaveAttribute('data-mesmo-no', 'sim');
});

test.describe('num navegador nunca pareado', () => {
  test.use({ pareada: false });

  // Exceção de teste: sem-estado-guardado
  test('com a Conexão desligada, a prévia diz que precisa dela, não que não deu para montar', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await abrirONivel(page, extensao);

    await expect(previaUnica(page)).toContainText('A prévia aparece com a Conexão com o Anki ligada.');
    await expect(previaUnica(page)).not.toContainText('Não deu para montar a prévia');
  });
});

test.describe('numa tela de 1366×768 a página não rola', () => {
  const rolagem = page => page.evaluate(() => ({ pagina: document.documentElement.scrollHeight, janela: window.innerHeight }));
  const NIVEIS = nivelDoRusso => ({ [CHAVE]: { en: { nivel: 'intermediario', versao: 1 }, ru: { nivel: nivelDoRusso, versao: 1 } } });

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
  });

  for (const nivelDoRusso of ['iniciante', 'intermediario']) {
    test(`o passo do nível, com os dois idiomas ligados e o inglês no Intermediário (o texto mais comprido), cabe na janela (russo: ${nivelDoRusso})`, async ({ page, extensao }) => {
      await abrirONivel(page, extensao, { automatica: OS_DOIS, gravado: NIVEIS(nivelDoRusso) });
      await expect(estilo(page, 'Inglês')).toBeVisible();
      await expect(estilo(page, 'Russo')).toBeVisible();
      await expect(grupo(page, 'Inglês')).toContainText('Com legenda, entendo 30% ou mais');

      const { pagina, janela } = await rolagem(page);
      expect(pagina).toBeLessThanOrEqual(janela);
    });
  }

  // Exceção de teste: sem-estado-guardado
  test('o passo do primeiro Envio cabe na janela mesmo depois de abrir o quiz no passo do nível, sem recarregar', async ({ page, extensao, relogioParado }) => {
    await abrirOQuiz(page, extensao, relogioParado);
    await expect(card(page).locator('.bv-niveis--com-quiz')).toHaveCount(1);

    await itemDaLista(page, 'Enviar o primeiro cartão').click();
    await expect(card(page).getByRole('heading', { level: 2 })).toHaveText('Enviar o primeiro cartão');
    await expect(card(page).locator('.bv-envio')).toBeVisible();

    const { pagina, janela } = await rolagem(page);
    expect(pagina).toBeLessThanOrEqual(janela);
  });
});
