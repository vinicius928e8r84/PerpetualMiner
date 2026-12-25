'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { lerYaml } = require('../yaml-de-workflow.js');
const { FORA_DO_VEREDITO } = require('./commit-verde.js');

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

const lista = texto => String(texto).replace(/^\[|\]$/g, '').split(',').map(item => item.trim()).filter(Boolean);
const gatilhoDeWorkflowRun = workflow => workflow.on.workflow_run || {};

function aLojaTambemPublicaNoCommitVerde(loja) {
  const gatilho = gatilhoDeWorkflowRun(loja);
  assert.deepStrictEqual(lista(gatilho.workflows), ['Commit verde'], 'a loja publica depois do Commit verde da main, como o AnkiWeb');
  assert.deepStrictEqual(lista(gatilho.types), ['completed']);
  assert.deepStrictEqual(lista(gatilho.branches), ['main']);
  assert.ok(loja.on.schedule[0].cron, 'e o cron das 08:30 continua, para reenviar o que ficou esperando a revisão');
  const publicar = loja.jobs.publicar;
  assert.match(publicar.if, /github\.event\.workflow_run\.conclusion == 'success'/, 'um Commit verde que falhou não publica');
  assert.match(publicar.if, /github\.ref == 'refs\/heads\/main'/, 'só da main');
  assert.strictEqual(loja.concurrency.group, 'publicar-na-loja', 'o cron e o Commit verde nunca rodam juntos');
  assert.strictEqual(String(loja.concurrency['cancel-in-progress']), 'false', 'e um envio em andamento não é cancelado');
  assert.ok(!jobsDe(loja).some(job => job.environment), 'o job da loja segue sem Environment: os segredos CWS_* são do repositório e nenhum segredo novo foi criado');
}

function oCheckRodaDepoisDeCadaPublicacao(emDia) {
  const gatilho = gatilhoDeWorkflowRun(emDia);
  const esperados = ['Publicar no AnkiWeb', 'Publicar o servidor de relatos', 'Publicação na loja', 'Publicar as regras do Firestore'];
  assert.deepStrictEqual(lista(gatilho.workflows).sort(), esperados.sort(), 'o check roda depois de cada workflow de publicação');
  for (const nome of esperados) {
    const arquivo = { 'Publicar no AnkiWeb': 'publicar-no-ankiweb', 'Publicar o servidor de relatos': 'publicar-o-relato', 'Publicação na loja': 'publicar-na-loja', 'Publicar as regras do Firestore': 'publicar-as-regras-do-firestore' }[nome];
    assert.strictEqual(lerWorkflow(arquivo).name, nome, `o nome "${nome}" do gatilho é o do workflow ${arquivo}`);
  }
  assert.deepStrictEqual(lista(gatilho.types), ['completed'], 'também quando o workflow falha: é aí que a issue precisa dizer o run');
  assert.deepStrictEqual(lista(gatilho.branches), ['main']);
  assert.ok(emDia.on.schedule[0].cron, 'e continua uma vez por dia, para pegar o que nenhum workflow avisa');
  assert.ok(!lista(gatilho.workflows).includes('Publicação em dia'), 'o check não dispara a si mesmo');
  const permissoes = emDia.jobs.conferir.permissions;
  assert.strictEqual(permissoes.actions, 'read', 'ler os runs que falharam pede actions: read');
  assert.strictEqual(permissoes.issues, 'write', 'abrir, atualizar e fechar a issue');
  assert.strictEqual(permissoes.contents, 'read');
}

function asRegrasDoFirestoreSoSobemDepoisDoEmuladorEComSegredoNoEnvironment(regras, emDia) {
  assert.deepStrictEqual(lista(regras.on.push.branches), ['main']);
  assert.ok(regras.on.push.paths.includes('docs/seguranca/firestore.rules'), 'o arquivo de regras mudou na main: publica');
  assert.strictEqual(regras.jobs.publicar.needs, 'testar', 'só publica se os testes das regras no emulador passaram');
  assert.ok(passosDe(regras.jobs.testar).some(passo => /scripts\/testar\.mjs firestore/.test(passo.run || '')), 'o job de teste roda o emulador (testes/firestore)');
  assert.strictEqual(regras.jobs.publicar.environment, 'publicacao');
  assert.match(regras.jobs.publicar.if, /github\.ref == 'refs\/heads\/main'/, 'o job que publica recusa outra branch mesmo se o Environment mudar');
  assert.ok(!regras.jobs.testar.environment && !/secrets\./.test(JSON.stringify(regras.jobs.testar)), 'o job de teste não vê segredo');
  assert.ok(!escreve(regras.jobs.publicar.permissions) && !escreve(regras.permissions), 'publicar as regras não pede escrita no repositório');
  const passoDePublicar = passosDe(regras.jobs.publicar).find(passo => /regras-do-firestore\.js publicar/.test(passo.run || ''));
  assert.ok(passoDePublicar && /secrets\.FIREBASE_SERVICE_ACCOUNT/.test(passoDePublicar.env.FIREBASE_SERVICE_ACCOUNT), 'o segredo entra só no passo que publica');
  assert.strictEqual(JSON.stringify(regras).match(/FIREBASE_SERVICE_ACCOUNT/g).length, 2, 'o segredo aparece só no nome da variável e na leitura do secrets');
  const leitura = emDia.jobs['ler-as-regras-no-ar'];
  assert.strictEqual(leitura.environment, 'publicacao', 'o check lê o Firebase num job do Environment publicacao');
  assert.ok(!escreve(leitura.permissions), 'e esse job não escreve (a issue é aberta pelo outro)');
  assert.strictEqual(emDia.jobs.conferir.needs, 'ler-as-regras-no-ar');
  assert.match(emDia.jobs.conferir.if, /always\(\)/, 'sem conseguir ler o Firebase o check ainda roda e diz "não deu para conferir"');
  assert.ok(!emDia.jobs.conferir.environment && !/FIREBASE_SERVICE_ACCOUNT/.test(JSON.stringify(emDia.jobs.conferir)), 'o job que abre a issue nunca vê o segredo');
}

function oCommitVerdeNaoLeOCheckNemOEnvioDaLoja() {
  const marcar = passosDe(lerWorkflow('commit-verde').jobs.marcar).find(passo => /commit-verde\.js marcar/.test(passo.run || ''));
  for (const [arquivo, job] of [['publicacao-em-dia', 'conferir'], ['publicacao-em-dia', 'ler-as-regras-no-ar'], ['publicar-na-loja', 'publicar']]) {
    const nome = lerWorkflow(arquivo).jobs[job].name;
    assert.ok(marcar.run.includes(`--ignorar "${nome}"`), `o job "${nome}" roda na ponta da main sem testá-la: o Commit verde não pode lê-lo como check do commit`);
  }
  const ignorados = [...marcar.run.matchAll(/--ignorar "([^"]+)"/g)].map(([, nome]) => nome);
  assert.deepStrictEqual([...FORA_DO_VEREDITO].sort(), ignorados.sort(), 'a rodada da loja diz a causa olhando os mesmos checks que o Commit verde olhou');
  assert.strictEqual(lerWorkflow('publicar-na-loja').jobs.publicar.permissions.checks, 'read', 'e o job da loja pode ler esses checks');
}

const ankiweb = lerWorkflow('publicar-no-ankiweb');
const relato = lerWorkflow('publicar-o-relato');
jobDePublicacaoNoEnvironment('publicar-no-ankiweb', ankiweb);
jobDePublicacaoNoEnvironment('publicar-o-relato', relato);
['publicar-no-ankiweb', 'publicar-o-relato', 'publicacao-em-dia', 'publicar-as-regras-do-firestore'].forEach(checkoutsSemCredencial);
asRegrasDoFirestoreSoSobemDepoisDoEmuladorEComSegredoNoEnvironment(lerWorkflow('publicar-as-regras-do-firestore'), lerWorkflow('publicacao-em-dia'));
wranglerDaTravaSemSegredo(relato);
artefatosDeRetencaoCurta(ankiweb);
checkDiarioDepoisDoEnvio(ankiweb);
aLojaTambemPublicaNoCommitVerde(lerWorkflow('publicar-na-loja'));
oCheckRodaDepoisDeCadaPublicacao(lerWorkflow('publicacao-em-dia'));
oCommitVerdeNaoLeOCheckNemOEnvioDaLoja();
console.log('workflows-de-publicacao: ok');
