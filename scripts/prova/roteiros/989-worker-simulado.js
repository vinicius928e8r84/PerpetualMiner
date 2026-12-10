'use strict';

const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const DOMINIO = 'relato.perpetualminer.com';
const CONTRATO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'relato', 'contrato', 'exemplos.json'), 'utf8'));

function certificadoDeUmDia() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-989-cert-'));
  const chave = path.join(pasta, 'chave.pem');
  const certificado = path.join(pasta, 'certificado.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-keyout', chave, '-out', certificado, '-subj', `/CN=${DOMINIO}`], { stdio: 'ignore' });
  return { key: fs.readFileSync(chave), cert: fs.readFileSync(certificado) };
}

function subir({ arquivoDosRelatos, porta = 0, resposta: escolher = () => CONTRATO.respostas.criado }) {
  const servidor = https.createServer(certificadoDeUmDia(), (pedido, resposta) => {
    const pedacos = [];
    pedido.on('data', pedaco => pedacos.push(pedaco));
    pedido.on('end', () => {
      const certo = pedido.method === CONTRATO.pedido.metodo && pedido.url === CONTRATO.pedido.caminho;
      const { status, corpo } = certo ? escolher() : { status: 404, corpo: { erro: 'nao_encontrado' } };
      if (certo) fs.appendFileSync(arquivoDosRelatos, `${JSON.stringify({ metodo: pedido.method, caminho: pedido.url, corpo: JSON.parse(Buffer.concat(pedacos).toString('utf8')) })}\n`);
      resposta.writeHead(status, { 'content-type': 'application/json' });
      resposta.end(JSON.stringify(corpo));
    });
  });
  return new Promise(resolve => servidor.listen(porta, '127.0.0.1', () => resolve({
    porta: servidor.address().port,
    dominio: DOMINIO,
    relatos: () => (fs.existsSync(arquivoDosRelatos) ? fs.readFileSync(arquivoDosRelatos, 'utf8').split('\n').filter(Boolean).map(linha => JSON.parse(linha)) : []),
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

module.exports = { subir, DOMINIO };

if (require.main === module) {
  const grava = process.argv.indexOf('--grava');
  if (grava < 0 || !process.argv[grava + 1]) {
    console.error('uso: node 989-worker-simulado.js --grava <arquivo.jsonl> [--porta N]');
    process.exit(2);
  }
  const portaPedida = process.argv.indexOf('--porta');
  subir({ arquivoDosRelatos: process.argv[grava + 1], porta: portaPedida > 0 ? Number(process.argv[portaPedida + 1]) : 0 }).then(({ porta }) => {
    console.log(`PORTA=${porta}`);
    console.log(`Worker simulado de ${DOMINIO} em https://127.0.0.1:${porta}; cada POST ${CONTRATO.pedido.caminho} vai para ${process.argv[grava + 1]}`);
  });
}
