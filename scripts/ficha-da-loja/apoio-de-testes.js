'use strict';

const { ID_DA_EXTENSAO } = require('./ficha.js');

const LINK = 'https://lh3.googleusercontent.com/exemplo';

function dadosDoItem(troca = {}) {
  const item = [];
  item[0] = ID_DA_EXTENSAO;
  item[1] = LINK;
  item[2] = 'PerpetualMiner';
  item[5] = LINK;
  item[6] = 'Resumo da loja.';
  item[16] = LINK;
  const dados = [];
  dados[0] = item;
  dados[5] = [[1, LINK], [1, LINK]];
  dados[6] = 'Descrição\n\n   • da loja.';
  dados[33] = 'https://exemplo.test/privacidade/';
  return troca.mexer ? troca.mexer(dados) : dados;
}

function paginaDaLoja(dados = dadosDoItem()) {
  return `<html><head><title>x</title></head><body><script>AF_initDataCallback({key: 'ds:1', hash: '9', data:[], sideChannel: {}});</script><script>AF_initDataCallback({key: 'ds:0', hash: '1', data:${JSON.stringify(dados)}, sideChannel: {}});</script></body></html>`;
}

const respostaDe = (texto, status = 200) => ({ ok: status < 400, status, text: async () => texto });

module.exports = { LINK, dadosDoItem, paginaDaLoja, respostaDe };
