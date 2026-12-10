'use strict';

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoAnexos, RelatoMontagem } = carregarORelato();

const MEGABYTE = 1024 * 1024;
const arquivo = (type, size) => ({ type, size });
const umaImagem = (mime, bytes) => `data:${mime};base64,${Buffer.alloc(bytes, 7).toString('base64')}`;

// Os limites são os do Worker (relato/worker/src/esquema.mjs): PNG, JPEG e WebP, até 3, 5 MB cada.
assert.deepStrictEqual(RelatoAnexos.TIPOS, ['image/png', 'image/jpeg', 'image/webp']);
assert.strictEqual(RelatoAnexos.MAXIMO, 3);
assert.strictEqual(RelatoAnexos.TETO_EM_BYTES, 5 * MEGABYTE);

const { PROBLEMA } = RelatoAnexos;

{
  const avaliado = RelatoAnexos.avaliar([arquivo('image/png', 10), arquivo('image/jpeg', 5 * MEGABYTE), arquivo('image/webp', 1)], 0);
  assert.strictEqual(avaliado.aceitos.length, 3, 'três imagens dos tipos aceitos, até 5 MB, entram');
  assert.strictEqual(avaliado.problema, null);
}

{
  const gif = arquivo('image/gif', 10);
  const png = arquivo('image/png', 10);
  const avaliado = RelatoAnexos.avaliar([gif, png], 0);
  assert.deepStrictEqual(avaliado.aceitos, [png], 'o GIF fica de fora e o PNG entra');
  assert.strictEqual(avaliado.problema, PROBLEMA.TIPO);
}

for (const type of ['application/pdf', 'image/svg+xml', 'text/plain', '']) {
  assert.strictEqual(RelatoAnexos.avaliar([arquivo(type, 10)], 0).problema, PROBLEMA.TIPO, `${type || 'sem tipo'} não é imagem aceita`);
}

{
  const grande = arquivo('image/jpeg', (5 * MEGABYTE) + 1);
  const avaliado = RelatoAnexos.avaliar([grande], 0);
  assert.deepStrictEqual(avaliado.aceitos, [], 'acima de 5 MB não entra');
  assert.strictEqual(avaliado.problema, PROBLEMA.TAMANHO);
}

{
  const quatro = [1, 2, 3, 4].map(tamanho => arquivo('image/png', tamanho));
  const avaliado = RelatoAnexos.avaliar(quatro, 0);
  assert.deepStrictEqual(avaliado.aceitos, quatro.slice(0, 3), 'só as três primeiras entram');
  assert.strictEqual(avaliado.problema, PROBLEMA.QUANTOS);
}

{
  const avaliado = RelatoAnexos.avaliar([arquivo('image/png', 1), arquivo('image/png', 2)], 2);
  assert.strictEqual(avaliado.aceitos.length, 1, 'com duas já anexadas só cabe mais uma');
  assert.strictEqual(avaliado.problema, PROBLEMA.QUANTOS);
  assert.deepStrictEqual(RelatoAnexos.avaliar([arquivo('image/png', 1)], 3), { aceitos: [], problema: PROBLEMA.QUANTOS });
}

assert.deepStrictEqual(RelatoAnexos.avaliar([], 0), { aceitos: [], problema: null }, 'nada para anexar não é problema');

// O corpo do relato: só data URLs de imagem aceita, base64 válido, até 5 MB e no máximo 3.
{
  const png = umaImagem('image/png', 10);
  const jpeg = umaImagem('image/jpeg', 5 * MEGABYTE);
  const webp = umaImagem('image/webp', 1);
  assert.deepStrictEqual(RelatoAnexos.doCorpo([png, jpeg, webp]), [png, jpeg, webp]);
  assert.deepStrictEqual(RelatoAnexos.doCorpo([png, jpeg, webp, png]), [png, jpeg, webp], 'no máximo 3');
  const ruins = [
    umaImagem('image/gif', 10),
    umaImagem('image/png', (5 * MEGABYTE) + 1),
    'data:image/png;base64,@@@@',
    'data:image/png;base64,AAA',
    'https://exemplo.com/foto.png',
    null,
    { url: png },
  ];
  assert.deepStrictEqual(RelatoAnexos.doCorpo([...ruins, png]), [png], 'o que não é imagem aceita fica de fora');
  assert.deepStrictEqual(RelatoAnexos.doCorpo(undefined), []);
  assert.deepStrictEqual(RelatoAnexos.doCorpo('nao e lista'), []);
}

// A montagem põe os anexos só na parte privada; a pública não leva nem a imagem nem o "data:".
const AGORA = Date.UTC(2026, 11, 10, 12, 0);
const montar = extra => RelatoMontagem.montar({
  instalacao: '11111111-2222-4333-8444-555555555555', descricao: '', origem: { tela: 'painel/frases', por: 'lugar-fixo' },
  ambiente: { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1, altura: 1 }, agente: 'Chrome/131.0.0.0 Linux' },
  agora: AGORA,
  ...extra,
});

{
  const anexos = [umaImagem('image/png', 40), umaImagem('image/webp', 20)];
  const corpo = montar({ anexos: [...anexos, umaImagem('image/gif', 5)] });
  assert.deepStrictEqual(corpo.privado.anexos, anexos, 'os anexos vão na parte privada, filtrados');
  const publico = JSON.stringify(corpo.publico);
  assert.ok(!publico.includes('data:') && !publico.includes(anexos[0].slice(30, 60)), 'a parte pública não traz a imagem');
  assert.ok(!('anexos' in corpo.publico));
  assert.ok(!('anexos' in montar({}).privado), 'sem anexo, o relato não ganha a chave');
  assert.ok(!('anexos' in montar({ anexos: [] }).privado));
  assert.strictEqual(montar({ anexos }).descricao, '', 'o relato com a descrição vazia e com anexo continua valendo');

  (async () => {
    const { validar } = await import(pathToFileURL(path.join(__dirname, '..', 'relato', 'worker', 'src', 'validar.mjs')));
    const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(__dirname, '..', 'relato', 'worker', 'src', 'esquema.mjs')));
    const tres = [umaImagem('image/png', 5 * MEGABYTE), umaImagem('image/jpeg', 5 * MEGABYTE), umaImagem('image/webp', 100)];
    const comTres = montar({ anexos: tres });
    const aceitos = validar(comTres, ESQUEMA_DO_RELATO).privado.anexos;
    assert.deepStrictEqual(aceitos.map(({ mime }) => mime), ['image/png', 'image/jpeg', 'image/webp'], 'o Worker aceita os três anexos que a extensão monta');
    console.log('test_relato_anexos: ok');
  })().catch(erro => { console.error(erro); process.exit(1); });
}
