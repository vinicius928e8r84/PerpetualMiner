'use strict';

const assert = require('assert');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoMontagem, RelatoDoVideo } = carregarORelato(['relato-do-video']);

const AGORA = Date.UTC(2026, 11, 2, 14, 5, 42, 123);
const AMBIENTE = { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1366, altura: 768 }, agente: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36' };

const elemento = (localName, classes = [], atributos = [], pai = null) => ({
  localName, classList: classes, getAttributeNames: () => ['class', ...atributos], parentElement: pai,
});

const { enderecoLimpo, formaDaLegenda } = RelatoDoVideo;

assert.strictEqual(enderecoLimpo('https://www.netflix.com/watch/80100172?trackId=1&token=segredo#t=5'), 'https://www.netflix.com/watch/80100172', 'sem ? e sem #');
assert.strictEqual(enderecoLimpo('https://www.youtube.com/watch?v=abc_DEF-123&list=PLx&token=segredo&t=9s'), 'https://www.youtube.com/watch?v=abc_DEF-123', 'o id do vídeo do YouTube fica, o resto não');
assert.strictEqual(enderecoLimpo('https://www.youtube.com/watch?v=<script>'), 'https://www.youtube.com/watch', 'um id que não parece id não fica');
assert.strictEqual(enderecoLimpo('https://exemplo.com/video?v=123&token=x'), 'https://exemplo.com/video', 'só o player conhecido guarda o id');
assert.strictEqual(enderecoLimpo('https://ana:senha@exemplo.com/a?b=1'), 'https://exemplo.com/a', 'sem usuário nem senha');
assert.strictEqual(enderecoLimpo('chrome-extension://abc/painel.html'), null);
assert.strictEqual(enderecoLimpo('isto não é um endereço'), null);

const avo = elemento('div', ['caption-window'], ['id']);
const pai = elemento('div', ['a'], [], avo);
const mae = elemento('section', ['b'], [], pai);
const topo = elemento('main', ['c'], [], mae);
const legenda = elemento('span', ['caption-text', 'x'], ['id', 'data-uia', 'aria-label=oi'], topo);
const forma = formaDaLegenda(legenda);
assert.strictEqual(forma.length, 4, 'o elemento e até 3 ancestrais');
assert.deepStrictEqual(forma[0], { tag: 'span', classes: ['caption-text', 'x'], atributos: ['id', 'data-uia'] }, 'tag, classes e nomes de atributos, sem class entre eles');
assert.deepStrictEqual(forma.map(f => f.tag), ['span', 'main', 'section', 'div']);
assert(!JSON.stringify(forma).includes('oi'), 'nenhum valor de atributo');

const documento = { querySelectorAll: () => [1, 2], fullscreenElement: {} };
const video = { currentTime: 1234.5, duration: 3600 };
const dados = RelatoDoVideo.montar({
  documento,
  endereco: 'https://www.netflix.com/watch/80100172?token=segredo',
  fonte: 'netflix',
  legenda: { texto: 'I would not have said that.', elementos: [legenda], leitor: 'tabela' },
  video,
  botao: 'no-player',
  tocando: true,
  idiomaDaCaptura: 'en',
  tentativa: { codigo: 'MIN-03', texto: 'I would not have said that.' },
  frase: { texto: 'I would not have said that.', palavras: ['said'], contexto: { fonte: 'netflix', titulo: 'Um título', detalhe: 'S01E03' } },
});
assert.deepStrictEqual(dados.publico, {
  fonte: 'netflix', leitor: 'tabela', haVideo: true, videos: 2, telaCheia: true, tocando: true, idiomaDaCaptura: 'en', ultimaTentativa: 'MIN-03', botao: 'no-player',
});
assert.strictEqual(dados.privado.endereco, 'https://www.netflix.com/watch/80100172');
assert.deepStrictEqual(dados.privado.tempoDoVideo, { atual: 1234.5, duracao: 3600 });

const semNada = RelatoDoVideo.montar({ documento: { querySelectorAll: () => [], fullscreenElement: null }, endereco: 'https://exemplo.com/', fonte: 'web', legenda: null, video: null, botao: 'no-canto', tocando: false });
assert.strictEqual(semNada.publico.leitor, 'nenhum', 'sem legenda, o leitor é nenhum');
assert.strictEqual(semNada.publico.haVideo, false);
assert.strictEqual(semNada.privado.tempoDoVideo, null);
assert.strictEqual(semNada.privado.legenda, null);

const montar = (video, origem = { tela: 'overlay', por: 'aviso-de-erro', codigo: 'MIN-03' }, extra = {}) => RelatoMontagem.montar({
  instalacao: '11111111-2222-4333-8444-555555555555', descricao: '', origem, ambiente: AMBIENTE, video, agora: AGORA, ...extra,
});

const relato = montar(dados);
assert.strictEqual(relato.publico.tela, 'overlay');
assert.strictEqual(relato.publico.por, 'aviso-de-erro');
assert.strictEqual(relato.publico.codigo, 'MIN-03');
assert.deepStrictEqual(relato.publico.video, dados.publico);
assert.deepStrictEqual(relato.privado, {
  mensagensDosErros: [],
  endereco: 'https://www.netflix.com/watch/80100172',
  legenda: { texto: 'I would not have said that.', forma: forma.map(f => ({ tag: f.tag, classes: f.classes, atributos: f.atributos })) },
  tempoDoVideo: { atual: 1234.5, duracao: 3600 },
  ultimaTentativaDeMinerar: 'I would not have said that.',
  frase: { texto: 'I would not have said that.', palavras: ['said'], contexto: { fonte: 'netflix', titulo: 'Um título', detalhe: 'S01E03' } },
});

const publico = JSON.stringify(relato.publico);
for (const privado of ['netflix.com', '80100172', 'I would not', 'Um título', 'said', 'caption-text']) assert(!publico.includes(privado), `${privado} é do privado e saiu no público`);

assert.strictEqual(montar(null).privado.endereco, undefined, 'sem vídeo na mensagem, a parte privada fica vazia');
assert.deepStrictEqual(montar(null).privado, { mensagensDosErros: [] });
assert.strictEqual('video' in montar(null).publico, false);

const hostil = montar({
  publico: { fonte: 'https://exemplo.com', leitor: 'x', haVideo: 'sim', videos: -4, telaCheia: 1, tocando: null, idiomaDaCaptura: 'xx', ultimaTentativa: 'qualquer coisa', botao: '<b>' },
  privado: { endereco: `https://exemplo.com/${'a'.repeat(5000)}`, legenda: { texto: 'x'.repeat(5000), forma: Array.from({ length: 9 }, () => ({ tag: '<script>', classes: ['y'], atributos: [] })) }, tempoDoVideo: { atual: -3, duracao: Infinity }, ultimaTentativaDeMinerar: 'y'.repeat(900), frase: { texto: 'z'.repeat(2000), palavras: Array.from({ length: 30 }, () => 'w'), contexto: { titulo: 't'.repeat(900) } } },
});
assert.deepStrictEqual(hostil.publico.video, { fonte: null, leitor: null, haVideo: null, videos: 0, telaCheia: null, tocando: null, idiomaDaCaptura: null, ultimaTentativa: null, botao: null });
assert.strictEqual(hostil.privado.endereco.length, 2048);
assert.strictEqual([...hostil.privado.legenda.texto].length, 1000);
assert.deepStrictEqual(hostil.privado.legenda.forma, [], 'uma tag que não parece tag não vai');
assert.deepStrictEqual(hostil.privado.tempoDoVideo, { atual: 0 });
assert.strictEqual([...hostil.privado.ultimaTentativaDeMinerar].length, 500);
assert.strictEqual([...hostil.privado.frase.texto].length, 1000);
assert.strictEqual(hostil.privado.frase.palavras.length, 20);
assert.strictEqual([...hostil.privado.frase.contexto.titulo].length, 300);

const semResposta = montar(RelatoDoVideo.montar({
  documento, endereco: 'https://www.netflix.com/watch/80100172', fonte: 'netflix', legenda: null, video, botao: 'no-player', tocando: false,
  tentativa: { codigo: 'sem-resposta', texto: 'I would not have said that.' },
}), { tela: 'overlay', por: 'aviso-de-erro', codigo: 'MIN-12' });
assert.strictEqual(semResposta.publico.codigo, 'MIN-12', 'o código do aviso de que a mineração não respondeu');
assert.strictEqual(semResposta.publico.video.ultimaTentativa, 'sem-resposta', 'a última tentativa ficou sem resposta do service worker');
assert.strictEqual(semResposta.privado.ultimaTentativaDeMinerar, 'I would not have said that.', 'o texto que se tentou minerar vai no privado');
for (const quase of ['sem resposta', 'sem-resposta-x', 'SEM-RESPOSTA']) {
  assert.strictEqual(montar({ publico: { ultimaTentativa: quase } }).publico.video.ultimaTentativa, null, `${quase} não é resultado conhecido`);
}

console.log('ok: o relato do vídeo leva o que a spec diz, o público sem endereço, legenda nem Frase');

const tentado = { tabela: false, haviaTrack: true, candidatosVisuais: 3 };
const doSiteSemSuporte = RelatoDoVideo.montar({
  documento: { querySelectorAll: () => [video], fullscreenElement: null }, endereco: 'https://streaming.exemplo.com/assistir/42?sessao=segredo#x', fonte: 'web', legenda: null, video, botao: 'no-player', tocando: true, tentado,
});
assert.deepStrictEqual(doSiteSemSuporte.publico.tentado, tentado, 'o site sem suporte diz o que foi tentado');
assert.strictEqual(doSiteSemSuporte.publico.leitor, 'nenhum');
assert.strictEqual('tentado' in dados.publico, false, 'fora do site sem suporte, nada de tentado');
const semSuporte = montar(doSiteSemSuporte, { tela: 'overlay', por: 'site-sem-suporte' });
assert.strictEqual(semSuporte.publico.por, 'site-sem-suporte');
assert.deepStrictEqual(semSuporte.publico.video.tentado, tentado);
assert.strictEqual(semSuporte.privado.endereco, 'https://streaming.exemplo.com/assistir/42', 'o endereço limpo, só no privado');
assert(!JSON.stringify(semSuporte.publico).includes('exemplo.com'), 'o endereço não sai no público');
assert.deepStrictEqual(
  montar({ publico: { tentado: { tabela: 'sim', haviaTrack: 1, candidatosVisuais: -2, extra: 'x' } }, privado: {} }).publico.video.tentado,
  { tabela: null, haviaTrack: null, candidatosVisuais: 0 },
  'o que foi tentado passa pela lista fechada',
);

console.log('ok: o relato do site sem suporte diz site-sem-suporte, leitor nenhum e o que foi tentado; o endereço só no privado');

assert.strictEqual(montar({ publico: { idiomaDaCaptura: 'fr' } }).publico.video.idiomaDaCaptura, 'fr', 'o relato leva o Idioma novo da captura');
