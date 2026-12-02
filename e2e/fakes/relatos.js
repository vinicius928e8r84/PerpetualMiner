'use strict';

const fs = require('fs');
const path = require('path');
const { responderJson } = require('./http');

const CONTRATO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'relato', 'contrato', 'exemplos.json'), 'utf8'));

function criarFakeRelatos() {
  const recebidos = [];
  const fila = [];
  let semRede = false;

  async function tratar(route) {
    recebidos.push({ metodo: route.request().method(), caminho: new URL(route.request().url()).pathname, corpo: route.request().postDataJSON() });
    if (semRede) return route.abort('internetdisconnected');
    const resposta = fila.length ? fila.shift() : CONTRATO.respostas.criado;
    if (resposta.semRede) return route.abort('internetdisconnected');
    return responderJson(route, resposta.status, resposta.corpo);
  }

  function responder(nome) {
    const resposta = CONTRATO.respostas[nome];
    if (!resposta) throw new Error(`O contrato do relato não tem a resposta ${nome}`);
    fila.push(resposta);
  }

  return {
    padrao: /^https:\/\/relatos\.perpetualminer\.example\//,
    tratar,
    /** @estado-guardado Os relatos que o Worker falso recebeu, na ordem, com o corpo que a extensão mandou. */
    relatosRecebidos() { return recebidos.map(relato => structuredClone(relato)); },
    responder,
    ficarSemRede() { fila.push({ semRede: true }); },
    cortarARede() { semRede = true; },
    devolverARede() { semRede = false; },
  };
}

module.exports = { criarFakeRelatos };
