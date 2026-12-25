'use strict';

const assert = require('assert');

const { abrirPagina, foto, respostaDoGemini } = require('./pagina-da-foto');

const fotoQueNaoAbre = nome => ({ ...foto(nome), naoAbre: true });
const recusados = (...nomes) => [{ texto: 'FOT-04', detalhes: nomes.join('\n'), rotuloDeFechar: 'PAI-34' }];
const lerTudo = async () => respostaDoGemini('uma frase');
const nomesNaLista = pagina => pagina.retrato().lista.grupos.map(grupo => grupo.titulo);

const cenarios = {
  'um arquivo que não abre vai para o aviso, e as fotos boas do lote são lidas': async () => {
    const pagina = await abrirPagina({ gemini: lerTudo });
    await pagina.soltar([foto('a.jpg'), fotoQueNaoAbre('sumida.jpg'), foto('c.jpg')]);
    assert.deepStrictEqual(pagina.retrato().cartoes.map(cartao => cartao.status), ['lida', 'lida']);
    assert.deepStrictEqual(nomesNaLista(pagina), ['FOT-25.grupo{"n":1}a.jpg', 'FOT-25.grupo{"n":2}c.jpg']);
    assert.deepStrictEqual(pagina.retrato().avisos, recusados('sumida.jpg'));
  },

  'o que não é foto e o que não abre ficam num aviso só, na ordem em que chegaram': async () => {
    const pagina = await abrirPagina();
    await pagina.soltar([fotoQueNaoAbre('sumida.jpg'), foto('notas.txt', 'text/plain'), foto('c.jpg')]);
    assert.deepStrictEqual(pagina.retrato().avisos, recusados('sumida.jpg', 'notas.txt'));
    assert.deepStrictEqual(pagina.retrato().cartoes.map(cartao => cartao.status), ['pronta']);
  },

  'quando nenhum arquivo abre, só o aviso aparece, e a página continua recebendo fotos': async () => {
    const pagina = await abrirPagina({ gemini: lerTudo });
    await pagina.soltar([fotoQueNaoAbre('sumida.jpg')]);
    assert.deepStrictEqual(pagina.retrato().avisos, recusados('sumida.jpg'));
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
