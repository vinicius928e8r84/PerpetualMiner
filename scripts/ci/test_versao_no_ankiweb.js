'use strict';

const assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const SCRIPT = path.join(__dirname, 'versao_no_ankiweb.py');
const MOD = 1794986684;

const FAZER_O_ZIP = `
import sys, zipfile
with zipfile.ZipFile(sys.argv[1], 'w') as pacote:
    pacote.writestr('configuracao.py', sys.argv[2])
    pacote.writestr('manifest.json', '{"package": "1108882947", "mod": 1}')
`;

function zipComConfiguracao(pasta, texto) {
  const destino = path.join(pasta, 'a.ankiaddon');
  const feito = spawnSync('python3', ['-c', FAZER_O_ZIP, destino, texto], { encoding: 'utf8' });
  assert.strictEqual(feito.status, 0, feito.stderr);
  return fs.readFileSync(destino);
}

function ankiWebFalso(zip, { semRedirect = false } = {}) {
  return http.createServer((pedido, resposta) => {
    if (pedido.url.startsWith('/shared/download/') && !semRedirect) {
      resposta.writeHead(302, { Location: `/shared/download-file/1108882947?t=${MOD}` });
      return resposta.end();
    }
    if (pedido.url.startsWith('/shared/download-file/')) {
      resposta.writeHead(200);
      return resposta.end(zip);
    }
    resposta.writeHead(404);
    return resposta.end();
  });
}

function lerDe(servidor) {
  return new Promise(resolver => {
    servidor.listen(0, '127.0.0.1', () => {
      const base = `http://127.0.0.1:${servidor.address().port}`;
      const filho = spawn('python3', [SCRIPT, '--base', base, '--codigo', '1108882947']);
      let saida = '';
      let erro = '';
      filho.stdout.on('data', trecho => { saida += trecho; });
      filho.stderr.on('data', trecho => { erro += trecho; });
      filho.on('close', status => {
        servidor.close();
        resolver({ status, saida, erro });
      });
    });
  });
}

async function principal() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-versao-ankiweb-'));
  const certo = await lerDe(ankiWebFalso(zipComConfiguracao(pasta, 'X = 1\nVERSAO = "0.4.58"\n')));
  assert.strictEqual(certo.status, 0, certo.erro);
  assert.deepStrictEqual(JSON.parse(certo.saida), { versao: '0.4.58', mod: MOD }, 'a versão sai da configuracao.py do arquivo que o AnkiWeb serve, e o mod do redirect');

  const semVersao = await lerDe(ankiWebFalso(zipComConfiguracao(pasta, 'X = 1\n')));
  assert.strictEqual(semVersao.status, 1);
  assert.match(semVersao.erro, /não tem a VERSAO/);

  const semRedirect = await lerDe(ankiWebFalso(Buffer.alloc(0), { semRedirect: true }));
  assert.strictEqual(semRedirect.status, 1, 'AnkiWeb que não dá o redirect: o comando falha, nunca diz uma versão inventada');
  assert.strictEqual(semRedirect.saida, '');
  console.log('versao-no-ankiweb: ok');
}

principal().catch(erro => {
  console.error(erro);
  process.exit(1);
});
