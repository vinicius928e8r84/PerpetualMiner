'use strict';

const { test, expect } = require('../fixtures');
const envio = require('../apoio-do-envio');

const { INGLESAS, SACK, ARM, LATE } = envio;

const naTela = page => page.locator('#frases-lista .veio-frase');
const contagem = page => page.locator('#selection-count');
const textos = async extensao => (await extensao.frases()).map(f => f.texto);

const SAIDAS = {
  'o Envio com Ocultar enviadas ligado': {
    ficaNaTela: [ARM.texto, LATE.texto],
    guardada: SACK.texto,
    async sair(page, fakes) {
      await page.locator('#filtro-ocultar').evaluate(el => el.click());
      await envio.marcarEEnviar(page, [SACK.texto]);
      const [job] = await envio.enviosCriados(fakes, 1);
      fakes.anki.concluirEnvio(job.jobId);
      await envio.resumo(page).getByRole('button', { name: 'Manter' }).click();
    },
  },
  'a correção do texto com a busca ligada': {
    ficaNaTela: [LATE.texto],
    guardada: 'She went to bed at nine.',
    async sair(page) {
      await page.getByRole('searchbox', { name: 'Buscar nas frases' }).fill('th');
      await expect(naTela(page)).toHaveCount(2);
      await envio.marcar(page, SACK.texto).check();
      await envio.cartao(page, SACK.texto).getByRole('button', { name: 'Editar texto', exact: true }).click();
      await page.locator('textarea[data-edicao]').fill('She went to bed at nine.');
      await page.locator('textarea[data-edicao]').press('Enter');
    },
  },
};

for (const [caminho, { ficaNaTela, guardada, sair }] of Object.entries(SAIDAS)) {
  test.describe(`depois de sair da tela com ${caminho}`, () => {
    test.beforeEach(async ({ page, extensao, fakes }) => {
      fakes.anki.usarRelogio(() => envio.AGORA);
      await extensao.gravarStorage({ frases: INGLESAS });
      await envio.abrirPainel(page, extensao);
      await sair(page, fakes);
      await expect(naTela(page)).toHaveCount(ficaNaTela.length);
      for (const texto of ficaNaTela) await expect(envio.cartao(page, texto)).toBeVisible();
      await envio.marcar(page, LATE.texto).check();
    });

    test('Apagar leva só a Frase marcada que está na tela', async ({ page, extensao }) => {
      await page.locator('#btn-delete-selected').click();
      const titulo = await page.locator('#modal-apagar-titulo').textContent();
      await page.locator('#btn-apagar-confirmar').click();
      await expect.poll(() => textos(extensao)).not.toContain(LATE.texto);
      expect({ titulo, ficaram: await textos(extensao) }).toEqual({ titulo: 'Apagar esta frase?', ficaram: [guardada, ARM.texto] });
    });

    test('Enviar ao Anki leva só a Frase marcada que está na tela', async ({ page, fakes }) => {
      const antes = fakes.anki.envios.length;
      await envio.enviarAoAnki(page).click();
      await envio.enviosCriados(fakes, antes + 1);
      expect(fakes.anki.envios.at(-1).corpo.entries.map(entrada => entrada.line))
        .toEqual([`${LATE.texto} [Contexto: netflix - Desconhecido - Desconhecido]`]);
    });

    test('a contagem da barra só conta a que está na tela', async ({ page }) => {
      await expect(contagem(page)).toHaveText('1 selecionada');
    });
  });
}
