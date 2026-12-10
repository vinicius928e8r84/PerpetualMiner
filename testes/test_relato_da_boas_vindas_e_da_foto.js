'use strict';

const assert = require('assert');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoMontagem } = carregarORelato();

const AGORA = Date.UTC(2026, 11, 2, 14, 5, 42, 123);
const AMBIENTE = { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1280, altura: 800 }, agente: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36' };
const montar = extra => JSON.parse(JSON.stringify(RelatoMontagem.montar({ instalacao: '11111111-2222-4333-8444-555555555555', descricao: '', ambiente: AMBIENTE, agora: AGORA, ...extra })));
const LUGAR_FIXO = tela => ({ tela, por: 'lugar-fixo' });
const BOAS_VINDAS_FEITA = { pm_boas_vindas: { concluida: false }, pm_anki_ja_conectou: true };

const doPasso = montar({
  origem: LUGAR_FIXO('boas-vindas/passo-9'),
  fontes: { armazenamento: BOAS_VINDAS_FEITA, boasVindas: { passo: 'envio', estadoDoPasso: 'falhou', codigo: 'ONB-23' } },
});
assert.strictEqual(doPasso.publico.tela, 'boas-vindas/passo-9', 'a tela diz o número do passo da Boas-vindas');
assert.strictEqual(doPasso.publico.por, 'lugar-fixo');
assert.deepStrictEqual(doPasso.publico.boasVindas, { passo: 'envio', terminou: false, jaConectouAoAnki: true, estadoDoPasso: 'falhou', codigo: 'ONB-23' },
  'o relato da Boas-vindas traz o passo, o estado dele e o código do aviso');

const esperando = montar({ origem: LUGAR_FIXO('boas-vindas/passo-4'), fontes: { boasVindas: { passo: 'anki', estadoDoPasso: 'esperando', codigo: 'ONB-17' } } });
assert.deepStrictEqual([esperando.publico.boasVindas.estadoDoPasso, esperando.publico.boasVindas.codigo], ['esperando', 'ONB-17']);

const semEstado = montar({ origem: LUGAR_FIXO('boas-vindas/passo-0'), fontes: { boasVindas: { passo: 'minerar', estadoDoPasso: null, codigo: null } } });
assert.strictEqual(semEstado.publico.tela, 'boas-vindas/passo-0');
assert.deepStrictEqual(semEstado.publico.boasVindas, { passo: 'minerar', terminou: false, jaConectouAoAnki: false }, 'um passo sem falha nem espera não traz estado nem código');

const hostil = montar({ origem: LUGAR_FIXO('boas-vindas/passo-123'), fontes: { boasVindas: { passo: 'envio', estadoDoPasso: 'travado', codigo: 'ana@example.com' } } });
assert.strictEqual(hostil.publico.tela, 'outra', 'um número de passo fora da forma vira outra');
assert.deepStrictEqual(hostil.publico.boasVindas, { passo: 'envio', terminou: false, jaConectouAoAnki: false }, 'estado e código fora da lista não vão');
for (const fora of ['boas-vindas', 'boas-vindas/passo-x', 'painel/boas-vindas']) {
  assert.strictEqual(montar({ origem: LUGAR_FIXO(fora), fontes: {} }).publico.tela, 'outra', `${fora} vira outra`);
}

const FOTOS = [
  { estado: 'lida', codigo: null, tipo: 'image/jpeg', tamanho: 2345678, nome: 'IMG_0001-da-Ana.jpg', base64: '/9j/4AAQSkZJRg==' },
  { estado: 'falhou', codigo: 'FOT-11', tipo: 'image/png', tamanho: 512, nome: 'pagina secreta.png' },
  { estado: null, codigo: null, tipo: 'image/heic', tamanho: 0 },
];
const daFoto = montar({ origem: LUGAR_FIXO('minerar-foto'), fontes: {}, fotos: FOTOS });
assert.strictEqual(daFoto.publico.tela, 'minerar-foto');
assert.deepStrictEqual(daFoto.publico.fotos, {
  quantas: 3,
  itens: [
    { estado: 'lida', codigo: null, tipo: 'image/jpeg', tamanho: 2345678 },
    { estado: 'falhou', codigo: 'FOT-11', tipo: 'image/png', tamanho: 512 },
    { estado: null, codigo: null, tipo: 'image/heic', tamanho: 0 },
  ],
}, 'cada foto leva só o estado, o código da falha, o tipo e o tamanho');
const tudo = JSON.stringify(daFoto);
for (const pessoal of ['IMG_0001', 'pagina secreta', '/9j/4AAQ']) assert(!tudo.includes(pessoal), `${pessoal} saiu no relato`);

const fotosHostis = montar({
  origem: LUGAR_FIXO('minerar-foto'),
  fontes: {},
  fotos: [
    ...Array.from({ length: 12 }, () => ({ estado: 'lendo', codigo: 'ana@example.com', tipo: 'text/html', tamanho: 1e12 })),
  ],
});
assert.strictEqual(fotosHostis.publico.fotos.quantas, 12, 'a contagem é de todas as fotos');
assert.strictEqual(fotosHostis.publico.fotos.itens.length, 10, 'vão no máximo 10 fotos');
assert.deepStrictEqual(fotosHostis.publico.fotos.itens[0], { estado: null, codigo: null, tipo: null, tamanho: 99999999 }, 'só valores de lista, e o tamanho tem teto');

assert.strictEqual('fotos' in montar({ origem: LUGAR_FIXO('painel/frases'), fontes: {} }).publico, false, 'fora da foto, o relato não traz o campo');
assert.deepStrictEqual(montar({ origem: LUGAR_FIXO('minerar-foto'), fontes: {}, fotos: [] }).publico.fotos, { quantas: 0, itens: [] }, 'sem foto, o relato diz zero');

(async () => {
  const { validar } = await import('../relato/worker/src/validar.mjs');
  const { ESQUEMA_DO_RELATO } = await import('../relato/worker/src/esquema.mjs');
  for (const [nome, corpo] of Object.entries({ doPasso, esperando, semEstado, hostil, daFoto, fotosHostis })) {
    const aceito = validar(corpo, ESQUEMA_DO_RELATO);
    assert.deepStrictEqual(aceito.publico.tela, corpo.publico.tela, `${nome}: o Worker aceita a tela`);
    assert.deepStrictEqual(aceito.publico.boasVindas, corpo.publico.boasVindas, `${nome}: o Worker aceita a Boas-vindas sem descartar nada`);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(aceito.publico.fotos ?? null)), corpo.publico.fotos ?? null, `${nome}: o Worker aceita as fotos sem descartar nada`);
  }
  console.log('ok: o relato da Boas-vindas traz o passo e o estado dele; o de Minerar de uma foto, o estado, o tipo e o tamanho de cada foto, sem nome nem imagem');
})().catch(falha => { console.error(falha); process.exit(1); });
