'use strict';

const assert = require('assert');

const { abrirPagina, foto, respostaDoGemini } = require('./pagina-da-foto');

const fotoQueNaoAbre = nome => ({ ...foto(nome), naoAbre: true });
const avisoCom = (texto, nomes) => ({ texto, detalhes: nomes.join('\n'), rotuloDeFechar: 'PAI-34' });
const naoSaoFotos = (...nomes) => avisoCom('FOT-04', nomes);
const naoAbriram = (...nomes) => avisoCom(`FOT-26{"n":${nomes.length}}`, nomes);
const lerTudo = async () => respostaDoGemini('uma frase');
const nomesNaLista = pagina => pagina.retrato().lista.grupos.map(grupo => grupo.titulo);

const cenarios = {
  'um arquivo que não abre vai para o aviso, e as fotos boas do lote são lidas': async () => {
    const pagina = await abrirPagina({ gemini: lerTudo });
    await pagina.soltar([foto('a.jpg'), fotoQueNaoAbre('sumida.jpg'), foto('c.jpg')]);
    assert.deepStrictEqual(pagina.retrato().cartoes.map(cartao => cartao.status), ['lida', 'lida']);
    assert.deepStrictEqual(nomesNaLista(pagina), ['FOT-25.grupo{"n":1}a.jpg', 'FOT-25.grupo{"n":2}c.jpg']);
    assert.deepStrictEqual(pagina.retrato().avisos, [naoAbriram('sumida.jpg')]);
  },

  'o que não é foto e o que não abre têm cada um o seu aviso, só com os seus nomes': async () => {
    const pagina = await abrirPagina();
    await pagina.soltar([fotoQueNaoAbre('sumida.jpg'), foto('notas.txt', 'text/plain'), foto('c.jpg'), fotoQueNaoAbre('trancada.png')]);
    assert.deepStrictEqual(pagina.retrato().avisos, [naoSaoFotos('notas.txt'), naoAbriram('sumida.jpg', 'trancada.png')]);
    assert.deepStrictEqual(pagina.retrato().cartoes.map(cartao => cartao.status), ['pronta']);
  },

  'o aviso do que não é foto não espera as fotos do lote saírem do disco': async () => {
    const pagina = await abrirPagina();
    pagina.documento.disparar('drop', { dataTransfer: { files: [foto('notas.txt', 'text/plain'), foto('b.jpg')] } });
    assert.deepStrictEqual(pagina.retrato().avisos, [naoSaoFotos('notas.txt')]);
    assert.deepStrictEqual(pagina.retrato().cartoes, []);
  },

  'quando nenhum arquivo abre, só o aviso aparece, e a página continua recebendo fotos': async () => {
    const pagina = await abrirPagina({ gemini: lerTudo });
    await pagina.soltar([fotoQueNaoAbre('sumida.jpg')]);
    assert.deepStrictEqual(pagina.retrato().avisos, [naoAbriram('sumida.jpg')]);
    assert.deepStrictEqual(pagina.retrato().cartoes, []);
    assert.strictEqual(pagina.retrato().coluna, '«livro»FOT-01.tituloFOT-01.subtitulo FOT-25.comoAparecem');

    await pagina.soltar([foto('a.jpg'), foto('b.jpg')]);
    assert.deepStrictEqual(pagina.retrato().cartoes.map(cartao => cartao.status), ['lida', 'lida']);
  },

  'com um Recomeçar no meio, a foto boa do lote é descartada e a que não abre não avisa': async () => {
    const pagina = await abrirPagina();
    pagina.documento.disparar('drop', { dataTransfer: { files: [fotoQueNaoAbre('sumida.jpg'), foto('b.jpg')] } });
    await pagina.clicar('foto-recomecar');
    assert.deepStrictEqual(pagina.registro.revogadas, ['blob:b.jpg']);
    assert.deepStrictEqual(pagina.retrato().cartoes, []);
    assert.deepStrictEqual(pagina.retrato().avisos, []);
  },
};

(async () => {
  for (const [nome, rodar] of Object.entries(cenarios)) {
    await rodar();
    console.log(`ok: ${nome}`);
  }
})().catch(erro => {
  console.error(erro);
  process.exitCode = 1;
});
