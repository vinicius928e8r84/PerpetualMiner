'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinalEm } = require('../estado-final');

const TEXTO_DO_ERRO = 'falha de teste';
const ARQUIVO_DO_ERRO = 'lib/idioma.js';
const linhaDoErro = 26;
const LEGENDA = 'The quiet harbor woke before the gulls did.';

const doPacote = (contexto, extras = {}) => ({ contexto, nome: 'Error', arquivo: ARQUIVO_DO_ERRO, linha: linhaDoErro, vezes: 1, ...extras });

const guardados = async extensao => (await extensao.lerStorage(['pm_log_erros'])).pm_log_erros ?? [];
const lerAnel = extensao => async () => (await guardados(extensao)).map(({ quando, mensagem, id, ...resto }) => resto);
const lerTrilha = (extensao, tipos = null) => async () => ((await extensao.lerStorage(['pm_log_trilha'])).pm_log_trilha ?? [])
  .filter(passo => !tipos || tipos.includes(passo.tipo)).map(passo => `${passo.tipo} ${passo.codigo}`);

const lancarDoPacote = ({ texto, arquivo, linha }) => {
  const erro = new Error(texto);
  erro.stack = `Error: ${texto}\n    at f (${chrome.runtime.getURL(arquivo)}:${linha}:5)`;
  setTimeout(() => { throw erro; }, 0);
};
const quebrarNoPacote = (alvo, texto = TEXTO_DO_ERRO) => alvo.evaluate(lancarDoPacote, { texto, arquivo: ARQUIVO_DO_ERRO, linha: linhaDoErro });

async function noScriptDeConteudo(page, extensao, expressao) {
  const sessao = await page.context().newCDPSession(page);
  const mundos = [];
  sessao.on('Runtime.executionContextCreated', ({ context }) => mundos.push(context));
  await sessao.send('Runtime.enable');
  const mundo = mundos.find(candidato => candidato.origin === `chrome-extension://${extensao.id}` && candidato.auxData?.type === 'isolated');
  expect(mundo, 'o script de conteúdo da extensão tem o seu mundo na página').toBeTruthy();
  await sessao.send('Runtime.evaluate', { expression: expressao, contextId: mundo.id });
}

const recusarSo = (extensao, chaves) => extensao.serviceWorker.evaluate(proibidas => {
  const gravar = chrome.storage.local.set.bind(chrome.storage.local);
  globalThis.__tentativasRecusadas = 0;
  chrome.storage.local.set = (valores, ...resto) => {
    if (!proibidas.some(chave => chave in valores)) return gravar(valores, ...resto);
    globalThis.__tentativasRecusadas += 1;
    throw new Error('QUOTA_BYTES quota exceeded');
  };
}, chaves);

const botaoFlutuante = page => page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
const feedback = page => page.getByRole('status');

async function abrirPlayer(page, paginas) {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
}

test.describe('O log recente: anel de erros', () => {
  test('um erro lançado no Painel entra no anel com contexto, arquivo e linha do pacote', async ({ page, extensao }) => {
    await page.goto(extensao.url('painel.html#frases'));
    await quebrarNoPacote(page);

    await estadoFinalEm('o anel do Painel', lerAnel(extensao), [doPacote('painel')]);
  });

  test('um erro lançado no popup entra no anel', async ({ page, extensao }) => {
    await page.goto(extensao.url('popup/popup.html'));
    await quebrarNoPacote(page);

    await estadoFinalEm('o anel do popup', lerAnel(extensao), [doPacote('popup')]);
  });

  test('um erro lançado no service worker entra no anel', async ({ extensao }) => {
    await quebrarNoPacote(extensao.serviceWorker);

    await estadoFinalEm('o anel do service worker', lerAnel(extensao), [doPacote('service-worker')]);
  });

  test('um erro lançado em Minerar de uma foto entra no anel', async ({ page, extensao }) => {
    await page.goto(extensao.url('bookreader/bookreader.html'));
    await quebrarNoPacote(page);

    await estadoFinalEm('o anel de Minerar de uma foto', lerAnel(extensao), [doPacote('foto')]);
  });

  test('uma promessa recusada no Painel também entra, com o nome do erro', async ({ page, extensao }) => {
    await page.goto(extensao.url('painel.html#frases'));
    await page.evaluate(() => { Promise.reject(Object.assign(new RangeError('x'), { stack: `RangeError: x\n    at f (${chrome.runtime.getURL('painel/painel.js')}:7:3)` })); });

    await estadoFinalEm('o anel do Painel', lerAnel(extensao), [{ contexto: 'painel', nome: 'RangeError', arquivo: 'painel/painel.js', linha: 7, vezes: 1 }]);
  });

  test('no script de conteúdo entra o erro da extensão e não entra o da página', async ({ page, paginas, extensao }) => {
    await abrirPlayer(page, paginas);
    await page.evaluate(() => {
      setTimeout(() => { throw new TypeError('quebra do site'); }, 0);
      Promise.reject(new Error('promessa do site'));
    });
    await noScriptDeConteudo(page, extensao, `(${lancarDoPacote})(${JSON.stringify({ texto: TEXTO_DO_ERRO, arquivo: ARQUIVO_DO_ERRO, linha: linhaDoErro })})`);

    await estadoFinalEm('o anel do script de conteúdo', lerAnel(extensao), [doPacote('pagina')]);
  });

  test('o mesmo erro repetido soma em "vezes" sem ocupar mais lugares', async ({ page, extensao }) => {
    await page.goto(extensao.url('painel.html#frases'));
    for (let i = 0; i < 3; i += 1) {
      await quebrarNoPacote(page);
      await page.waitForTimeout(400);
    }

    await estadoFinalEm('o anel do Painel', lerAnel(extensao), [doPacote('painel', { vezes: 3 })]);
  });

  test('o 21º erro diferente tira o mais velho', async ({ page, extensao }) => {
    await page.goto(extensao.url('painel.html#frases'));
    await page.evaluate(() => {
      for (let linha = 1; linha <= 21; linha += 1) {
        const erro = new Error('um de vinte e um');
        erro.stack = `Error: um de vinte e um\n    at f (${chrome.runtime.getURL('lib/idioma.js')}:${linha}:1)`;
        setTimeout(() => { throw erro; }, 0);
      }
    });

    await estadoFinalEm('as linhas do anel', async () => (await lerAnel(extensao)()).map(erro => erro.linha).sort((a, b) => a - b),
      Array.from({ length: 20 }, (_, i) => i + 2));
  });
});

test.describe('O log recente: trilha de passos', () => {
  test('minerar numa página de teste e mostrar MIN-03 deixa a ação e a mensagem na trilha', async ({ page, context, paginas, extensao }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: paginas.origem });
    await abrirPlayer(page, paginas);
    await recusarSo(extensao, ['frases']);

    await page.keyboard.press('Alt+KeyS');

    await expect(feedback(page)).toContainText('Não deu para minerar');
    await estadoFinalEm('a trilha', lerTrilha(extensao), ['acao MINERAR falhou', 'mensagem MIN-03']);
    expect(await extensao.frases()).toEqual([]);
  });

  test('trocar de área do Painel deixa a tela na trilha', async ({ page, extensao }) => {
    await page.goto(extensao.url('painel.html#frases'));
    await page.evaluate(() => { location.hash = '#anki/custos'; });

    await estadoFinalEm('as telas da trilha', lerTrilha(extensao, ['tela']), ['tela painel/frases', 'tela painel/anki/custos']);
  });

  test('falhar ao gravar o anel e a trilha não muda o resultado de minerar', async ({ page, context, paginas, extensao }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: paginas.origem });
    await abrirPlayer(page, paginas);
    await recusarSo(extensao, ['pm_log_trilha', 'pm_log_erros']);

    await page.keyboard.press('Alt+KeyS');

    await expect(feedback(page)).toContainText('Frase minerada e copiada');
    await estadoFinalEm('as frases', async () => (await extensao.frases()).map(frase => frase.texto), [LEGENDA]);
    await estadoFinalEm('as gravações do log recusadas', () => extensao.serviceWorker.evaluate(() => globalThis.__tentativasRecusadas > 0), true);
    await estadoFinalEm('a trilha guardada', lerTrilha(extensao), []);
  });
});

test.describe('O log recente no relato', () => {
  test('o anel sai sem a mensagem na parte pública, e a mensagem filtrada vai na privada', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await page.goto(extensao.url('painel.html#frases'));
    await quebrarNoPacote(page, `${TEXTO_DO_ERRO} ana@exemplo.com`);
    await estadoFinalEm('o anel do Painel', lerAnel(extensao), [doPacote('painel')]);
    const [{ id, mensagem }] = await guardados(extensao);
    expect(id).toMatch(/^e-[0-9a-f]{4}$/);
    expect(mensagem).toContain('ana@exemplo.com');

    await page.getByRole('button', { name: /Reportar bug/ }).click();
    await page.getByRole('dialog', { name: 'Reportar um problema' }).getByRole('button', { name: 'Enviar', exact: true }).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico.erros).toEqual([{ contexto: 'painel', nome: 'Error', arquivo: ARQUIVO_DO_ERRO, linha: linhaDoErro, vezes: 1, fundo: true, quando: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/) }]);
    expect(corpo.publico.idDoUltimoErro).toBe(id);
    expect(corpo.publico.trilha).toEqual([{ ha: expect.any(Number), tipo: 'tela', codigo: 'painel/frases' }]);
    expect(JSON.stringify(corpo.publico)).not.toContain('ana@');
    expect(JSON.stringify(corpo.publico)).not.toContain(TEXTO_DO_ERRO);
    expect(corpo.privado.mensagensDosErros).toHaveLength(1);
    expect(corpo.privado.mensagensDosErros[0]).toContain(TEXTO_DO_ERRO);
    expect(corpo.privado.mensagensDosErros[0]).not.toContain('ana@');
    await estadoFinalEm('o consentimento', async () => (await extensao.lerStorage(['pm_relato_consentido'])).pm_relato_consentido, true);
  });
});
