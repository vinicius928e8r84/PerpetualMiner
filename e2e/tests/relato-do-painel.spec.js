'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');
const { capturaQueDemora } = require('../captura-que-demora');
const { TETO_DA_CAPTURA_EM_BYTES, bytesDaCaptura, diferencaMediaNoRetanguloDaCaixinha } = require('../diferenca-da-captura');
const { pararOsRelogiosDaTelaEDoServiceWorker, AVISO_DO_LIMITE, MEIA_NOITE_MENOS_MEIA_HORA } = require('../apoio-do-limite');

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
    expect(corpo).toMatchObject({ formato: 2, instalacao, privado: { mensagensDosErros: [] }, descricao: '' });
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

  const AVISO_DA_FALHA = {
    limite: AVISO_DO_LIMITE.hoje,
    indisponivel: 'Relato guardado. Sai sozinho quando a internet voltar.',
    semRede: 'Relato guardado. Sai sozinho quando a internet voltar.',
  };

  for (const falha of ['limite', 'indisponivel', 'semRede']) {
    test(`falha de envio (${falha}): o relato fica guardado e a pessoa é avisada`, async ({ page, extensao, fakes, relogioParado }) => {
      await jaConsentiu(extensao);
      await pararOsRelogiosDaTelaEDoServiceWorker({ relogioParado, extensao });
      if (falha === 'semRede') fakes.relatos.ficarSemRede();
      else fakes.relatos.responder(falha);
      await abrirOPainel(page, extensao);
      await abrirACaixinha(page);
      await campo(page).fill('não vai agora');
      await enviar(page).click();

      await expect(page.locator('.veio-toast', { hasText: AVISO_DA_FALHA[falha] })).toBeVisible();
      await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toHaveCount(0);
      await expect(caixinha(page)).toHaveCount(0);
      await expect.poll(() => fakes.relatos.relatosRecebidos().length).toBe(1);
      await estadoFinal(extensao, { pm_relato_consentido: true, pm_relatos_guardados: { relatos: [{ corpo: { descricao: 'não vai agora' } }] } });
    });
  }

  test('falha de envio (limite) às 23:30: a hora de volta cai no dia seguinte e o aviso diz "amanhã"', async ({ page, extensao, fakes, relogioParado }) => {
    await jaConsentiu(extensao);
    await pararOsRelogiosDaTelaEDoServiceWorker({ relogioParado, extensao }, MEIA_NOITE_MENOS_MEIA_HORA);
    fakes.relatos.responder('limite');
    await abrirOPainel(page, extensao);
    await abrirACaixinha(page);
    await campo(page).fill('não vai agora, de noite');
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: AVISO_DO_LIMITE.amanha })).toBeVisible();
    await expect.poll(() => fakes.relatos.relatosRecebidos().length).toBe(1);
    await estadoFinal(extensao, { pm_relato_consentido: true, pm_relatos_guardados: { relatos: [{ corpo: { descricao: 'não vai agora, de noite' } }], esperarAte: MEIA_NOITE_MENOS_MEIA_HORA.getTime() + 3_600_000 } });
  });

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

  test('o relato leva a captura da tela na parte privada, abaixo do teto e sem a caixinha na imagem', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await abrirOPainel(page, extensao, '#frases');
    await expect(page.getByText('Nenhuma frase ainda.')).toBeVisible();
    await page.mouse.move(0, 0);
    const semACaixinha = await page.screenshot({ animations: 'disabled' });
    await abrirACaixinha(page);
    const caixa = await caixinha(page).boundingBox();
    const comACaixinha = await page.screenshot({ animations: 'disabled' });
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    const { captura } = corpo.privado;
    expect(captura).toMatch(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/);
    expect(bytesDaCaptura(captura)).toBeLessThanOrEqual(TETO_DA_CAPTURA_EM_BYTES);
    expect(JSON.stringify(corpo.publico)).not.toContain('base64');

    const longeDaTela = await diferencaMediaNoRetanguloDaCaixinha(page, captura, comACaixinha, caixa);
    const pertoDaTela = await diferencaMediaNoRetanguloDaCaixinha(page, captura, semACaixinha, caixa);
    expect(pertoDaTela, 'a captura é a tela de antes de a caixinha abrir').toBeLessThan(5);
    expect(longeDaTela, 'a medida enxerga a caixinha quando ela está na imagem').toBeGreaterThan(pertoDaTela + 5);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('se a captura falha, o relato sai sem a imagem e a trilha marca a falha', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await extensao.serviceWorker.evaluate(() => {
      chrome.tabs.captureVisibleTab = () => Promise.reject(new Error('Either the \'<all_urls>\' or \'activeTab\' permission is required.'));
    });
    await abrirOPainel(page, extensao, '#frases');
    await abrirACaixinha(page);
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.privado).not.toHaveProperty('captura');
    expect(corpo.publico.trilha).toContainEqual(expect.objectContaining({ tipo: 'acao', codigo: 'CAPTURAR_TELA', resultado: 'falhou' }));
    const trilha = async () => ((await extensao.lerStorage(['pm_log_trilha'])).pm_log_trilha ?? []).map(passo => passo.codigo);
    await estadoFinalEm('a captura que falhou, na trilha', async () => (await trilha()).includes('CAPTURAR_TELA falhou'), true);
  });

  test('o Painel posto num iframe de um site manda o relato sem captura, porque a aba visível é o site', async ({ page, paginas, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await page.goto(paginas.url('texto.html'));
    await page.evaluate(endereco => {
      const quadro = document.createElement('iframe');
      Object.assign(quadro, { src: endereco, width: 1000, height: 700 });
      document.body.append(quadro);
    }, extensao.url('painel.html#frases'));
    const painel = page.frameLocator('iframe');
    await painel.getByRole('button', { name: /Reportar bug/ }).click();
    await painel.getByRole('dialog', { name: 'Reportar um problema' }).getByRole('button', { name: 'Enviar', exact: true }).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.privado, 'a captura mostraria o site, não o Painel').not.toHaveProperty('captura');
    expect(corpo.publico.trilha).toContainEqual(expect.objectContaining({ tipo: 'acao', codigo: 'CAPTURAR_TELA', resultado: 'falhou' }));
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('dois cliques em "Reportar bug" e um Alt+R enquanto a captura demora abrem uma caixinha só, e ela abre de novo depois de fechada', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    const capturasPedidas = await capturaQueDemora(extensao);
    await abrirOPainel(page, extensao);
    await itemDoRelato(page).click();
    await itemDoRelato(page).click();
    await page.keyboard.press('Alt+R');

    await expect(caixinha(page)).toBeVisible();
    expect(await capturasPedidas(), 'só o primeiro pedido captura a tela').toBe(1);
    await expect(caixinha(page)).toHaveCount(1);

    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await abrirACaixinha(page);
    await enviar(page).click();
    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    expect(fakes.relatos.relatosRecebidos()[0].corpo.privado.captura).toMatch(/^data:image\/jpeg;base64,/);
    expect(await capturasPedidas()).toBe(2);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
