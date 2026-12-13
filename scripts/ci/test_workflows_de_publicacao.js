'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { lerYaml } = require('../yaml-de-workflow.js');

const lerWorkflow = nome => lerYaml(fs.readFileSync(path.join(__dirname, '..', '..', '.github', 'workflows', `${nome}.yml`), 'utf8'));
const jobsDe = workflow => Object.values(workflow.jobs);
const passosDe = job => job.steps || [];
const passosQueUsam = (job, acao) => passosDe(job).filter(passo => String(passo.uses || '').startsWith(acao));
const escreve = valor => /write/.test(JSON.stringify(valor || {}));

function minutosDoDia(workflow) {
  const [minuto, hora] = workflow.on.schedule[0].cron.split(' ');
  return Number(hora) * 60 + Number(minuto);
}

function jobDePublicacaoNoEnvironment(nome, workflow) {
  for (const job of jobsDe(workflow)) {
    assert.strictEqual(job.environment, 'publicacao', `${nome}: o job que lê segredos de publicação roda no Environment publicacao (restrito à main)`);
    assert.ok(!escreve(job.permissions), `${nome}: o job não pede escrita no repositório`);
  }
  assert.ok(!escreve(workflow.permissions), `${nome}: as permissões do workflow são só de leitura`);
}

function checkoutsSemCredencial(nome) {
  const checkouts = jobsDe(lerWorkflow(nome)).flatMap(job => passosQueUsam(job, 'actions/checkout'));
  assert.ok(checkouts.length > 0, `${nome}: tem checkout`);
  for (const checkout of checkouts) assert.strictEqual(String(checkout.with['persist-credentials']), 'false', `${nome}: o checkout não deixa o token em .git/config`);
}

function wranglerDaTravaSemSegredo(relato) {
  const passos = passosDe(jobsDe(relato)[0]);
  const instalacao = passos.findIndex(passo => /npm ci --prefix relato\/worker/.test(passo.run || ''));
  const comSegredo = passos.findIndex(passo => /CLOUDFLARE_API_TOKEN/.test(JSON.stringify(passo)));
  assert.ok(instalacao >= 0 && instalacao < comSegredo, 'o npm ci do wrangler roda antes de os segredos entrarem no ambiente');
  assert.ok(!passos[instalacao].env, 'o passo que instala o wrangler não recebe segredo');
}

function artefatosDeRetencaoCurta(ankiweb) {
  const artefatos = passosQueUsam(jobsDe(ankiweb)[0], 'actions/upload-artifact');
  const dias = nome => Number(artefatos.find(artefato => artefato.with.name === nome).with['retention-days']);
  for (const artefato of artefatos) assert.ok(Number(artefato.with['retention-days']) <= 7, 'o artefato (o repositório é público) tem retenção curta');
  assert.ok(dias('ankiweb-tela-de-envio') <= 3, 'o print do formulário fica no máximo 3 dias');
}

function checkDiarioDepoisDoEnvio(ankiweb) {
  const folga = minutosDoDia(lerWorkflow('publicacao-em-dia')) - minutosDoDia(ankiweb);
  assert.ok(folga >= 60, `o check diário roda pelo menos uma hora depois do envio (folga de ${folga} min)`);
}

const ankiweb = lerWorkflow('publicar-no-ankiweb');
const relato = lerWorkflow('publicar-o-relato');
jobDePublicacaoNoEnvironment('publicar-no-ankiweb', ankiweb);
jobDePublicacaoNoEnvironment('publicar-o-relato', relato);
['publicar-no-ankiweb', 'publicar-o-relato', 'publicacao-em-dia'].forEach(checkoutsSemCredencial);
wranglerDaTravaSemSegredo(relato);
artefatosDeRetencaoCurta(ankiweb);
checkDiarioDepoisDoEnvio(ankiweb);
console.log('workflows-de-publicacao: ok');
