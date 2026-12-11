'use strict';

const TETO_DA_CAPTURA_EM_BYTES = 1.5 * 1024 * 1024;
const bytesDaCaptura = captura => Buffer.from(captura.slice(captura.indexOf(',') + 1), 'base64').length;

function diferencaMediaNoRetanguloDaCaixinha(page, captura, imagem, caixa) {
  return page.evaluate(async ({ captura, imagem, caixa }) => {
    const { innerWidth: largura, innerHeight: altura } = window;
    async function pixels(endereco) {
      const bitmap = await createImageBitmap(await (await fetch(endereco)).blob());
      const tela = new OffscreenCanvas(largura, altura);
      const contexto = tela.getContext('2d');
      contexto.drawImage(bitmap, 0, 0, largura, altura);
      return contexto.getImageData(Math.round(caixa.x), Math.round(caixa.y), Math.round(caixa.width), Math.round(caixa.height)).data;
    }
    const [a, b] = await Promise.all([pixels(captura), pixels(imagem)]);
    let soma = 0;
    for (let i = 0; i < a.length; i += 4) soma += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    return soma / (a.length / 4) / 3;
  }, { captura, imagem: `data:image/png;base64,${imagem.toString('base64')}`, caixa });
}

module.exports = { TETO_DA_CAPTURA_EM_BYTES, bytesDaCaptura, diferencaMediaNoRetanguloDaCaixinha };
