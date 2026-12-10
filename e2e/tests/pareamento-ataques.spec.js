'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');
const { abrirPainel } = require('../apoio-do-envio');
const { faixa, conectar, campo, confirmar, ponto, codigoNoAnki, quantosPareados, credencialGuardada } = require('../apoio-do-pareamento');

const NAO_CONFIRMOU = 'Algo na porta do Anki não se confirmou. Nada foi enviado';

test.describe('quem não é a Conexão', () => {
  test.use({ pareada: true });
  test.beforeEach(({ conexaoDoTeste }) => test.skip(Boolean(conexaoDoTeste), 'o impostor ocupa a porta no lugar do fake'));

  async function impostorNaPorta(context, fakes, resposta = () => ({ status: 200, corpo: {} })) {
    const vistos = [];
    await context.route(fakes.anki.padrao, async route => {
      const req = route.request();
      const caminho = new URL(req.url()).pathname;
      vistos.push({ metodo: req.method(), caminho, corpo: req.postData() });
      const { status, corpo } = caminho === '/health' ? { status: 200, corpo: { ok: true, versao: '9.9.9', perfil: 'Impostor' } } : resposta(caminho);
      await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
    });
    return vistos;
  }

  test('o impostor na porta só vê o desafio: a chave digitada não sai, o ponto não fica verde, o Painel diz que a porta não se confirmou e a aba do ChatGPT não abre', async ({ page, context, extensao, fakes }) => {
    const vistos = await impostorNaPorta(context, fakes);
    await abrirPainel(page, extensao, '#configuracoes/ia');
    await expect(faixa(page)).toContainText(NAO_CONFIRMOU);
    await expect(faixa(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    await expect(ponto(page)).toHaveAttribute('data-estado', 'nao_confirmada');
    await expect(page.locator('#shell-conexao-descricao')).toHaveText(NAO_CONFIRMOU);

    await page.locator('#cfg-ia').getByRole('textbox', { name: 'Chave da OpenAI' }).fill('sk-proj-chave-que-nao-pode-vazar-1234');
    await page.locator('#cfg-ia').getByRole('button', { name: 'Conferir e salvar' }).click();
    await page.locator('#cfg-ia').getByRole('button', { name: 'Continuar com o ChatGPT' }).click();

    await estadoFinalEm('o que o impostor da porta recebeu', () => [...new Set(vistos.map(v => v.caminho))].sort(), ['/health', '/pareamento/conferir']);
    expect(JSON.stringify(vistos)).not.toContain('sk-proj-chave-que-nao-pode-vazar');
    expect(context.pages().filter(p => p.url().startsWith('https://auth.openai.com'))).toHaveLength(0);
    expect(fakes.anki.requisicoes).toEqual([]);
    await estadoFinal(extensao, { pm_chave_openai: null });
  });

  test('o impostor que responde 401 pairing_required a quem já está pareado só leva a Conectar sem enviar nada além do conferir, e se recusa o pedido do código não há campo e a credencial fica', async ({ page, context, extensao, fakes }) => {
    const vistos = await impostorNaPorta(context, fakes, () => ({ status: 401, corpo: { error: 'pairing_required' } }));
    const antes = (await credencialGuardada(extensao)).cliente;
    await abrirPainel(page, extensao, '#frases');

    await expect(faixa(page)).toContainText('Conecte este navegador ao Anki');
    await expect(ponto(page)).toHaveAttribute('data-estado', 'a_parear');
    await expect(campo(page)).toHaveCount(0);
    await estadoFinalEm('o que o impostor da porta recebeu sem ninguém clicar', () => [...new Set(vistos.map(v => v.caminho))].sort(), ['/health', '/pareamento/conferir']);

    await conectar(page).click();
    await expect(faixa(page)).toContainText(NAO_CONFIRMOU);
    await expect(campo(page)).toHaveCount(0);
    await estadoFinalEm('o que o impostor da porta recebeu', () => [...new Set(vistos.map(v => v.caminho))].sort(), ['/health', '/pareamento/comecar', '/pareamento/conferir']);
    expect((await credencialGuardada(extensao)).cliente).toBe(antes);
  });
});

test.describe('quem pede código sem parar', () => {
  test.use({ pareada: false });

  test('três códigos que gastaram as tentativas bloqueiam o seguinte: o Painel diz que a porta não se confirmou e o Anki não abre outro diálogo', async ({ page, extensao, fakes, conexaoDoTeste }) => {
    await abrirPainel(page, extensao, '#frases');
    for (let vez = 0; vez < 3; vez += 1) {
      await conectar(page).click();
      await expect(campo(page)).toBeVisible();
      for (let erro = 0; erro < 5; erro += 1) {
        await campo(page).fill('AAA-AAA');
        await confirmar(page).click();
        if (erro < 4) await expect(faixa(page)).toContainText(`Restam ${4 - erro}`.replace('Restam 1', 'Resta 1'));
      }
      await expect(faixa(page)).toContainText('O código venceu. Peça outro');
    }

    await conectar(page).click();

    await expect(faixa(page)).toContainText(NAO_CONFIRMOU);
    await expect(campo(page)).toHaveCount(0);
    expect(await codigoNoAnki(fakes, conexaoDoTeste)).toBeNull();
    if (!conexaoDoTeste) expect(fakes.anki.pareamento.codigosMostrados()).toHaveLength(3);
    await estadoFinalEm('os navegadores que a Conexão tem pareados', () => quantosPareados(fakes, conexaoDoTeste), 0);
  });
});

test.describe('uma Conexão de antes do pareamento', () => {
  test.use({ pareada: true });

  test('o 404 no conferir dá o aviso de atualizar, sem ação além do Reportar, o ponto não fica verde e nada sai para ela além do conferir', async ({ page, extensao, fakes, conexaoDoTeste }) => {
    test.skip(Boolean(conexaoDoTeste), 'a Conexão real tem o pareamento');
    fakes.anki.pareamento.antigo();
    fakes.anki.definirAtualizacao({ ankiweb: 'com_versao_nova' });
    await abrirPainel(page, extensao, '#anki/custos');

    await expect(page.locator('#painel-conexao-versao')).toContainText('A Conexão com o Anki está desatualizada');
    await expect(faixa(page)).toHaveCount(0);
    await expect(ponto(page)).toHaveAttribute('data-estado', 'nao_confirmada');
    await expect(page.locator('#painel-conexao-versao').getByRole('button')).toHaveText(['Reportar']);
    await estadoFinalEm('os pedidos que a Conexão antiga recebeu', () => [...new Set(fakes.anki.requisicoes.map(r => r.caminho))], ['/health']);
  });
});

test.describe('uma Conexão de antes do pareamento, diante de quem nunca se pareou', () => {
  test.use({ pareada: false });

  test('quem vem da main vê o aviso de versão, não o convite a conectar, e só o conferir chega a ela', async ({ page, extensao, fakes, conexaoDoTeste }) => {
    test.skip(Boolean(conexaoDoTeste), 'a Conexão real tem o pareamento');
    fakes.anki.pareamento.antigo();
    fakes.anki.definirAtualizacao({ ankiweb: 'com_versao_nova' });
    await abrirPainel(page, extensao, '#anki/custos');

    await expect(page.locator('#painel-conexao-versao')).toContainText('A Conexão com o Anki está desatualizada');
    await expect(page.locator('#painel-conexao-versao').getByRole('button')).toHaveText(['Reportar']);
    await expect(faixa(page)).toHaveCount(0);
    await expect(conectar(page)).toHaveCount(0);
    await estadoFinalEm('os pedidos de pareamento que a Conexão antiga recebeu', () => [...new Set(fakes.anki.pareamento.recebidos().map(r => r.caminho))], ['/pareamento/conferir']);
    await estadoFinalEm('os pedidos que a Conexão antiga recebeu', () => [...new Set(fakes.anki.requisicoes.map(r => r.caminho))], ['/health']);
  });
});
