'use strict';

const assert = require('assert');
const { corpoDaIssue } = require('./publicacao-decisao.js');
const { conferir } = require('./publicacao-em-dia.js');
const { ambienteDe, item, BASE, config, repositorio } = require('./apoio-publicacao-em-dia.js');

function repositorioComTexto({ textoHaHoras = 40 } = {}) {
  const repo = repositorio();
  repo.commitar({ ...BASE, 'complemento/configuracao.py': config('0.4.58') }, 400, 'base');
  repo.commitar({ 'docs/ankiweb/pagina.html': '<p>a</p>', 'docs/ankiweb/campos.json': '{}' }, textoHaHoras, 'texto da página');
  repo.commitar({ 'docs/nota.md': 'x' }, 10, 'outra coisa');
  return repo;
}

const conferirTexto = (repo, textoDoAnkiWeb) => conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.58', textoDoAnkiWeb })).then(resultado => item(resultado, 'AnkiWeb'));

async function mesmoTextoEstaEmDia() {
  const ankiweb = await conferirTexto(repositorioComTexto(), []);
  assert.strictEqual(ankiweb.estado, 'em-dia');
  assert.match(ankiweb.detalhe, /mesmo texto de página/);
}

async function textoDiferenteContaDaUltimaMudancaDoTexto() {
  const ankiweb = await conferirTexto(repositorioComTexto({ textoHaHoras: 40 }), ['descrição', 'tags']);
  assert.strictEqual(ankiweb.estado, 'pendente');
  assert(ankiweb.atrasado, '40 h passam do prazo de 24 h');
  assert(Math.abs(ankiweb.horas - 40) < 0.1, 'o relógio começa no commit que mudou pagina.html ou campos.json, e não em "outra coisa"');
  assert.match(ankiweb.detalhe, /descrição, tags/);
  assert.match(ankiweb.aFazer, /gh workflow run publicar-no-ankiweb\.yml/);
  const repo = repositorio();
  repo.commitar({ ...BASE, 'complemento/configuracao.py': config('0.4.58') }, 400, 'base');
  repo.commitar({ 'docs/ankiweb/pagina.html': '<p>a</p>' }, 80, 'descrição');
  repo.commitar({ 'docs/ankiweb/campos.json': '{}' }, 30, 'só os campos fixos');
  assert(Math.abs((await conferirTexto(repo, ['tags'])).horas - 30) < 0.1, 'mudar só campos.json também começa o relógio');
  repo.commitar({ 'docs/ankiweb/pagina.html': '<p>b</p>' }, 20, 'só a descrição');
  assert(Math.abs((await conferirTexto(repo, ['descrição'])).horas - 20) < 0.1, 'mudar só pagina.html também começa o relógio');
  const recente = await conferirTexto(repositorioComTexto({ textoHaHoras: 5 }), ['título']);
  assert.strictEqual(recente.atrasado, false, 'texto mudado há 5 h ainda está na folga');
}

async function semLerAPaginaNaoDeuParaConferir() {
  const ankiweb = await conferirTexto(repositorioComTexto(), new Error('respondeu 503'));
  assert.strictEqual(ankiweb.estado, 'desconhecido');
  assert.match(ankiweb.detalhe, /não li o texto da página pública do AnkiWeb: respondeu 503/);
}

async function semHistoriaDoTextoNaoDeuParaConferir() {
  const repo = repositorio();
  repo.commitar({ ...BASE, 'complemento/configuracao.py': config('0.4.58') }, 400, 'base');
  const ankiweb = await conferirTexto(repo, ['título']);
  assert.strictEqual(ankiweb.estado, 'desconhecido');
}

async function versaoAtrasadaContinuaSendoPelaVersao() {
  const repo = repositorioComTexto();
  const resultado = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.57', textoDoAnkiWeb: ['descrição'] }));
  assert.match(item(resultado, 'AnkiWeb').detalhe, /o AnkiWeb serve a 0\.4\.57/);
}

async function issueDizOCampoQueDiverge() {
  const repo = repositorioComTexto();
  const resultado = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.58', textoDoAnkiWeb: ['descrição'] }));
  assert(corpoDaIssue(resultado, { repositorio: 'dono/repo', urlDaExecucao: 'u' }).includes('texto diferente do repositório: descrição'));
}

(async () => {
  await mesmoTextoEstaEmDia();
  await textoDiferenteContaDaUltimaMudancaDoTexto();
  await semLerAPaginaNaoDeuParaConferir();
  await semHistoriaDoTextoNaoDeuParaConferir();
  await versaoAtrasadaContinuaSendoPelaVersao();
  await issueDizOCampoQueDiverge();
  console.log('publicacao-em-dia-ankiweb-texto: ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
