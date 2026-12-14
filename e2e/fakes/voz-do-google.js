'use strict';

const { MP3_DE_MENTIRA } = require('./voz');

function respostaDoGoogle(audio) {
  const linha = JSON.stringify([['wrb.fr', 'jQ1olc', JSON.stringify([audio]), null, null, null, 'generic']]);
  return `)]}'\n\n${linha.length}\n${linha}\n25\n[["di",10],["af.httprm",9,"-1",1]]\n`;
}

function criarFakeVozDoGoogle() {
  const pedidos = [];
  let status = 200;

  async function tratar(route) {
    const pedido = route.request();
    const rpc = JSON.parse(new URLSearchParams(pedido.postData()).get('f.req'))[0][0];
    const [texto, lang] = JSON.parse(rpc[1]);
    pedidos.push({ sotaque: new URL(pedido.url()).hostname.replace('translate.google.', ''), lang, texto });
    if (status !== 200) return route.fulfill({ status, contentType: 'text/plain', body: '' });
    return route.fulfill({ status, contentType: 'application/json; charset=utf-8', body: respostaDoGoogle(MP3_DE_MENTIRA) });
  }

  return {
    padrao: /^https:\/\/translate\.google\.[a-z.]+\/_\/TranslateWebserverUi\/data\/batchexecute/,
    tratar,
    /** @estado-guardado O que a extensão pediu direto ao Google (a fala do quiz sem a Conexão), na ordem. */
    pedidos: () => pedidos.map(pedido => ({ ...pedido })),
    recusar(codigo) { status = codigo; },
  };
}

module.exports = { criarFakeVozDoGoogle };
