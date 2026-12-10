'use strict';

const fs = require('fs');
const path = require('path');
const { abrirOChromium, abrirABolhaComoOCliqueNoIcone } = require('./981-bolha');

const CAIXINHA = '[role="dialog"]';
const TEXTO = 'O botão de minerar sumiu depois da atualização.';
const ESPERA_DEPOIS_DO_CLIQUE = 4000;

const COLAR_UMA_IMAGEM_NA_BOLHA = `(async () => {
  const tela = new OffscreenCanvas(320, 180);
  const pincel = tela.getContext('2d');
  pincel.fillStyle = '#c0392b';
  pincel.fillRect(0, 0, 320, 180);
  const blob = await tela.convertToBlob({ type: 'image/png' });
  const transferencia = new DataTransfer();
  transferencia.items.add(new File([blob], 'colada.png', { type: 'image/png' }));
  document.querySelector('${CAIXINHA} textarea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: transferencia, bubbles: true, cancelable: true }));
  return true;
})()`;

const ESTADO_DA_CAIXINHA = `(() => ({
  caixinha: !!document.querySelector('${CAIXINHA}'),
  texto: document.querySelector('${CAIXINHA} textarea')?.value ?? null,
  miniaturas: document.querySelectorAll('${CAIXINHA} .relato__miniatura').length,
  foco: document.hasFocus(),
}))()`;

const estadoSeResponder = bolha => Promise.race([bolha.avaliar(ESTADO_DA_CAIXINHA), new Promise(resolve => setTimeout(() => resolve(null), 3000))]);

const aBolhaEstaAberta = async endereco => (await (await fetch(`${endereco}/json/list`)).json()).some(({ url }) => url.endsWith('popup/popup.html'));

async function oBotaoNaBolhaDeVerdade({ pasta, worker, dominio, evidencia }) {
  fs.mkdirSync(path.join(pasta, 'bolha'), { recursive: true });
  const navegador = await abrirOChromium({ pasta: path.join(pasta, 'bolha'), portaDoWorker: worker.porta, dominio, portaDeDepuracao: 9387 });
  try {
    await navegador.sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
    const bolha = await abrirABolhaComoOCliqueNoIcone(navegador);
    await bolha.clicar('#relato-abrir');
    await bolha.ate(`document.activeElement === document.querySelector('${CAIXINHA} textarea')`, 'o campo da caixinha ganhar o foco');
    await bolha.escrever(TEXTO);
    await bolha.avaliar(COLAR_UMA_IMAGEM_NA_BOLHA);
    await bolha.ate(`document.querySelectorAll('${CAIXINHA} .relato__miniatura').length === 1`, 'a miniatura da imagem colada na bolha');
    await bolha.foto(evidencia('9-bolha-antes-do-botao.png'));
    const antes = await bolha.avaliar(ESTADO_DA_CAIXINHA);

    await bolha.clicar(`${CAIXINHA} .relato__anexar`);
    await new Promise(resolve => setTimeout(resolve, ESPERA_DEPOIS_DO_CLIQUE));
    const aberta = await aBolhaEstaAberta(navegador.endereco);
    const depois = aberta ? await estadoSeResponder(bolha) : null;
    if (depois) await bolha.foto(evidencia('10-bolha-depois-do-botao.png')).catch(() => {});
    const observacao = { plataforma: process.platform, display: process.env.DISPLAY ?? null, esperaEmMs: ESPERA_DEPOIS_DO_CLIQUE, antes, bolhaAbertaDepois: aberta, depois };
    fs.writeFileSync(evidencia('bolha-e-o-seletor-de-arquivo.json'), `${JSON.stringify(observacao, null, 2)}\n`);
    return observacao;
  } finally {
    await navegador.fechar();
  }
}

const caixinhaIntacta = ({ antes, depois }) => [depois.caixinha, depois.texto === antes.texto, depois.miniaturas === antes.miniaturas].every(Boolean);

const DESFECHOS_DO_CLIQUE = [
  { quando: ({ bolhaAbertaDepois }) => !bolhaAbertaDepois, diz: () => 'FECHOU a bolha: o texto e o anexo se perderam' },
  { quando: ({ depois }) => !depois, diz: () => 'deixou a bolha aberta, mas ela parou de responder enquanto o seletor está aberto' },
  { quando: caixinhaIntacta, diz: ({ depois }) => `deixou a bolha aberta (foco na bolha: ${depois.foco}); a caixinha seguiu com o texto e o anexo` },
  { quando: () => true, diz: ({ depois }) => `deixou a bolha aberta, mas a caixinha mudou: ${JSON.stringify(depois)}` },
];

function descrever(observacao) {
  const desfecho = DESFECHOS_DO_CLIQUE.find(({ quando }) => quando(observacao));
  return `colar na bolha de verdade anexou (${observacao.antes.miniaturas} miniatura) com o texto escrito; o clique real em "Anexar imagem" (seletor do sistema, sem interceptar) ${desfecho.diz(observacao)}`;
}

module.exports = { oBotaoNaBolhaDeVerdade, descrever };
