'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const AREAS = [
  { endereco: '#frases', tela: 'painel/frases' },
  { endereco: '#anki/custos', tela: 'painel/anki/custos' },
  { endereco: '#configuracoes', tela: 'painel/configuracoes' },
];

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const itemDoRelato = page => page.getByRole('button', { name: /Reportar bug/ });
const campo = page => caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const entendi = page => caixinha(page).getByRole('button', { name: 'Entendi' });

async function abrirOPainel(page, extensao, endereco = '#frases') {
  await page.goto(extensao.url(`painel.html${endereco}`));
  await expect(itemDoRelato(page)).toBeVisible();
}

async function abrirACaixinha(page) {
  await itemDoRelato(page).click();
  await expect(caixinha(page)).toBeVisible();
}

async function jaConsentiu(extensao) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
}

test.describe('Reportar bug no Painel', () => {
  for (const { endereco } of AREAS) {
    // Exceção de teste: sem-estado-guardado — só abre um modal; o que ele guarda é provado nos testes de envio e de consentimento.
    test(`o item "Reportar bug" está no pé da lateral em ${endereco} e um clique abre a caixinha`, async ({ page, extensao }) => {
      await abrirOPainel(page, extensao, endereco);

      await expect(itemDoRelato(page)).toContainText('Algo errado? Conte aqui.');
      await abrirACaixinha(page);
      await expect(campo(page)).toBeFocused();
    });
  }

  test('a caixinha tem só o Enviar, sem a tecla escrita em lugar nenhum, e Esc fecha sem enviar', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);

    await expect(caixinha(page).getByRole('button', { name: 'Enviar', exact: true })).toBeEnabled();
    await expect(caixinha(page).getByRole('button', { name: 'Cancelar' })).toHaveCount(0);
    await expect(page.getByText(/Ctrl\s*\+?\s*Enter/i)).toHaveCount(0);
    await expect(page.getByPlaceholder(/Ctrl/i)).toHaveCount(0);

    await campo(page).fill('quase mandei');
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => fakes.relatos.relatosRecebidos()).toEqual([]);
  });

  test('o consentimento aparece na primeira vez, o Enviar só vale depois de "Entendi" e a linha não volta', async ({ page, extensao, fakes }) => {
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);

    await expect(caixinha(page)).toContainText('O relato leva uma captura da tela e dados técnicos, que só o dono vê.');
    await expect(enviar(page)).toBeDisabled();
    await campo(page).press('Control+Enter');
    await expect(caixinha(page)).toBeVisible();
    await expect.poll(() => fakes.relatos.relatosRecebidos()).toEqual([]);

    await entendi(page).click();
    await estadoFinal(extensao, { pm_relato_consentido: true });
    await expect(entendi(page)).toHaveCount(0);
    await expect(enviar(page)).toBeEnabled();

    await page.keyboard.press('Escape');
    await page.reload();
    await abrirACaixinha(page);
    await expect(entendi(page)).toHaveCount(0);
    await expect(caixinha(page)).not.toContainText('só o dono vê');
    await expect(enviar(page)).toBeEnabled();
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('com a descrição vazia o relato sai, com a parte pública inteira e o identificador da instalação', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await abrirOPainel(page, extensao, '#anki/ajustes');
    await abrirACaixinha(page);
    await enviar(page).click();

    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ metodo, caminho, corpo }] = fakes.relatos.relatosRecebidos();
    const { pm_instalacao: instalacao } = await extensao.lerStorage(['pm_instalacao']);

    expect([metodo, caminho]).toEqual(['POST', '/relatos']);
    expect(corpo).toMatchObject({ formato: 1, instalacao, privado: { mensagensDosErros: [] }, descricao: '' });
    expect(instalacao).toMatch(/^[0-9a-f-]{36}$/);
    expect(Object.keys(corpo.publico).sort()).toEqual([
      'ajustesDeEnvio', 'atalhos', 'boasVindas', 'conexao', 'conta', 'envio', 'erros', 'hora', 'ia', 'idioma', 'janela', 'mineracaoAutomatica',
      'navegador', 'por', 'tela', 'tema', 'trilha', 'versao',
    ]);
    expect(corpo.publico).toMatchObject({
      tela: 'painel/anki/ajustes',
      por: 'lugar-fixo',
      navegador: { sistema: 'Linux' },
      idioma: expect.stringMatching(/^[a-z]{2}/),
      janela: { largura: expect.any(Number), altura: expect.any(Number) },
      conta: { entrou: false },
      ia: { modo: 'nenhum' },
      atalhos: { legenda: 'Alt+S', selecao: null },
      hora: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/),
    });
    await estadoFinal(extensao, { pm_instalacao: instalacao });
  });

  test('o Envio conta Cartões, a Boas-vindas diz o passo e a IA diz o plano do ChatGPT', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    fakes.chatgpt.definir('conectada');
    await extensao.gravarStorage({
      pm_plano_do_chatgpt_avisado: true,
      pm_envio: { envios: [{ id: 'a', lang: 'en', ids: [1, 2, 3], jobId: null, criadoEm: 1, falhaAoCriar: null }, { id: 'b', lang: 'ru', ids: [4], jobId: null, criadoEm: 1, falhaAoCriar: null }] },
    });
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico.envio.cartoes).toBe(4);
    expect(corpo.publico.boasVindas.passo).toBe('minerar');
    expect(corpo.publico.ia.modo).toBe('plano-do-chatgpt');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('se o relato falha antes de sair, a pessoa vê "Não deu para enviar agora" e nada chega ao Worker', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);
    await page.evaluate(() => { chrome.storage.local.get = () => Promise.reject(new Error('armazenamento fora do ar')); });
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: 'Não deu para enviar agora' })).toBeVisible();
    await expect(caixinha(page)).toHaveCount(0);
    expect(fakes.relatos.relatosRecebidos()).toEqual([]);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('a descrição sai filtrada e nada pessoal do armazenamento vai junto', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await extensao.semearSessao({ uid: 'uid-da-ana', email: 'ana.souza@example.com', displayName: 'Ana Souza' });
    await extensao.gravarStorage({
      geminiApiKey: 'AIzaSyCHAVE-DO-GEMINI-0123456789',
      frases: [{ id: 1, texto: 'Eu nunca vou esquecer aquela noite em Lisboa', idioma: 'Inglês' }],
      pm_auto_miner_last_event: { at: Date.now(), action: 'skip', reason: 'too_short', lang: 'en', texto: 'Eu nunca vou esquecer aquela noite em Lisboa' },
      ankiBridgePresets: { en: { deckName: 'PerpetualMiner::Baralho Secreto da Ana' } },
    });
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);
    await campo(page).fill('A legenda sumiu. Escrevi para ana.souza@example.com e abri https://exemplo.com/video?id=1');
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.descricao).toBe('A legenda sumiu. Escrevi para e abri');
    const emTexto = JSON.stringify(corpo);
    for (const proibido of ['AIza', 'uid-da-ana', 'ana.souza', 'Ana Souza', 'Lisboa', 'Secreto', 'exemplo.com']) expect(emTexto).not.toContain(proibido);
    expect(corpo.publico.conta.entrou).toBe(true);
    expect(corpo.publico.ia.geminiConfigurado).toBe(true);
    expect(corpo.publico.mineracaoAutomatica.ultimoEvento).toMatchObject({ acao: 'skip', motivo: 'too_short', idioma: 'en' });
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('Ctrl+Enter envia e fecha', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);
    await campo(page).fill('pelo teclado');
    await campo(page).press('Control+Enter');

    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => fakes.relatos.relatosRecebidos().map(relato => relato.corpo.descricao)).toEqual(['pelo teclado']);
  });

  for (const [resposta, comVer] of [['criado', true], ['repetido', true], ['emRevisao', false]]) {
    test(`resposta ${resposta}: o aviso "Relato enviado"${comVer ? ' com "Ver", que abre a issue' : ' sem "Ver"'}`, async ({ page, extensao, fakes }) => {
      await jaConsentiu(extensao);
      fakes.relatos.responder(resposta);
      await abrirOPainel(page, extensao);
      await abrirACaixinha(page);
      await enviar(page).click();

      const aviso = page.locator('.veio-toast', { hasText: 'Relato enviado' });
      await expect(aviso).toBeVisible();
      const ver = aviso.getByRole('link', { name: 'Ver' });
      if (comVer) {
        await expect(ver).toHaveAttribute('href', 'https://github.com/exemplo/PerpetualMiner/issues/123');
        await expect(ver).toHaveAttribute('target', '_blank');
      } else {
        await expect(ver).toHaveCount(0);
      }
      await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    });
  }

  for (const falha of ['limite', 'indisponivel', 'semRede']) {
    test(`falha de envio (${falha}): o relato fica guardado e a pessoa é avisada`, async ({ page, extensao, fakes }) => {
      await jaConsentiu(extensao);
      if (falha === 'semRede') fakes.relatos.ficarSemRede();
      else fakes.relatos.responder(falha);
      await abrirOPainel(page, extensao);
      await abrirACaixinha(page);
      await campo(page).fill('não vai agora');
      await enviar(page).click();

      await expect(page.locator('.veio-toast', { hasText: 'Relato guardado. Sai sozinho quando a internet voltar.' })).toBeVisible();
      await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toHaveCount(0);
      await expect(caixinha(page)).toHaveCount(0);
      await expect.poll(() => fakes.relatos.relatosRecebidos().length).toBe(1);
      await estadoFinal(extensao, { pm_relato_consentido: true, pm_relatos_guardados: { relatos: [{ corpo: { descricao: 'não vai agora' } }] } });
    });
  }

  test('falha de envio (formato): o relato recusado não fica guardado e a pessoa é avisada', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    fakes.relatos.responder('formato');
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);
    await campo(page).fill('mal formado');
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: 'Não deu para enviar agora' })).toBeVisible();
    await expect(page.locator('.veio-toast', { hasText: 'Relato guardado' })).toHaveCount(0);
    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => fakes.relatos.relatosRecebidos().length).toBe(1);
    await estadoFinal(extensao, { pm_relato_consentido: true, pm_relatos_guardados: { relatos: [] } });
  });
});
