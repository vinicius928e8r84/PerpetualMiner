'use strict';

const http = require('http');

const ATRASO_DO_ENVIO_EM_MS = 400;
const ATRASO_DO_DIALOGO_EM_MS = 300;
const AVISOS_DO_STATUS = { rascunho: 'This draft is unpublished.', emRevisao: 'This draft is pending review.', estranha: 'Something new.' };
const PERMISSOES = ['alarms', 'storage', 'unlimitedStorage', 'activeTab', 'tabs', 'contextMenus', 'identity', 'nativeMessaging'];

const escapar = texto => String(texto ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const campoDeTexto = (id, rotulo, valor) => `<label for="${id}">${rotulo}</label><textarea id="${id}" name="${id}">${escapar(valor)}</textarea>`;
const ANTIGAS = '<li data-antiga>antiga-1 <button onclick="this.parentNode.remove()">Remove screenshot</button></li><li data-antiga>antiga-2 <button onclick="this.parentNode.remove()">Remove screenshot</button></li>';
const ANTIGAS_TRAVADAS = '<li data-antiga>antiga-1 <button>Remove screenshot</button></li>';
const campoDeArquivo = (opcoes, id, rotulo, multiplo) => `<label for="${id}">${rotulo}</label><input type="file" id="${id}" name="${id}"${multiplo ? ' multiple' : ''}><ul id="lista-${id}">${id === 'capturas' && !opcoes.capturasTravadas ? ANTIGAS : id === 'capturas' ? ANTIGAS_TRAVADAS : ''}</ul>`;

const cabecalho = conta => `<header style="height:64px"><button aria-label="Google Account: Fulano (${conta})">${conta.split('@')[0]}</button></header>
<p style="font-family:monospace">Contato: ${conta}</p>
<button style="font-family:monospace">Avisar ${conta}</button>`;

const situacaoDoItem = situacao => `<p id="situacao">Status: ${situacao === 'emRevisao' ? 'Pending review' : 'Published - public'}</p>`;

const abaStatus = situacao => `<div id="status" style="display:none">
  <h1>Status</h1>
  ${situacao === 'publicada' ? '' : '<div>Draft</div>'}
  <div>Published</div>
  <p>${AVISOS_DO_STATUS[situacao] ?? ''}</p>
</div>`;

function paginaDoPainel(opcoes, texto) {
  const justificativas = PERMISSOES.map(nome => campoDeTexto(`j-${nome}`, `${nome} justification*`, texto[`j-${nome}`])).join('');
  const semCampo = nome => (opcoes.semCampo === nome ? '' : null);
  return `<!doctype html><html><body style="margin:0">
${cabecalho(opcoes.conta)}
${situacaoDoItem(opcoes.situacao)}
<div onclick="aba('status')">Status</div>
<div onclick="aba('listagem')">Store listing</div>
<div onclick="aba('privacidade')">Privacy</div>
${abaStatus(opcoes.situacao)}
<div id="listagem">
  ${semCampo('descricao') ?? campoDeTexto('descricao', 'Description*', texto.descricao)}
  ${campoDeArquivo(opcoes, 'icone', 'Store icon')}
  ${campoDeArquivo(opcoes, 'capturas', 'Screenshots', true)}
  ${campoDeArquivo(opcoes, 'promoPequena', 'Small promo tile')}
  ${campoDeArquivo(opcoes, 'promoGrande', 'Marquee promo tile')}
</div>
<div id="privacidade" style="display:none">
  ${campoDeTexto('finalidadeUnica', 'Single purpose description*', texto.finalidadeUnica)}
  ${campoDeTexto('hostPermission', 'Host permission justification*', texto.hostPermission)}
  <label for="politica">Privacy policy URL*</label><input id="politica" value="${escapar(texto.politica)}">
  ${justificativas}
</div>
<div id="botoes">
<button onclick="salvar()">Save draft</button>
<button id="enviar" onclick="abrirDialogo()"${opcoes.enviarTravado ? ' disabled' : ''}>Submit for review</button>
</div>
<div id="dialogo" role="dialog" style="display:none"><h2>Submit 'PerpetualMiner' for review?</h2><button>Cancel</button><button onclick="enviar()">Submit for review</button></div>
<p id="aviso"></p>
<footer><a href="https://policies.google.com/privacy">Google Privacy Policy</a></footer>
<script>
function aba(nome) {
  for (const id of ['listagem', 'privacidade', 'status']) document.getElementById(id).style.display = id === nome ? 'block' : 'none';
  document.getElementById('botoes').style.display = nome === 'status' ? 'none' : 'block';
}
for (const id of ['icone', 'capturas', 'promoPequena', 'promoGrande']) {
  document.getElementById(id).addEventListener('change', evento => {
    const lista = document.getElementById('lista-' + id);
    if (id !== 'capturas') lista.innerHTML = '';
    for (const arquivo of evento.target.files) lista.insertAdjacentHTML('beforeend', '<li>' + arquivo.name + '</li>');
  });
}
const nomes = id => [...document.querySelectorAll('#lista-' + id + ' li')].map(item => item.textContent);
async function salvar() {
  const corpo = { textos: Object.fromEntries([...document.querySelectorAll('textarea, input:not([type=file])')].map(campo => [campo.id, campo.value])), imagens: Object.fromEntries(['icone', 'capturas', 'promoPequena', 'promoGrande'].map(id => [id, nomes(id)])) };
  const resposta = await fetch('/salvar', { method: 'POST', body: JSON.stringify(corpo) });
  if (resposta.ok) document.getElementById('aviso').textContent = 'Item saved.';
}
function abrirDialogo() { setTimeout(() => { document.getElementById('dialogo').style.display = 'block'; }, ${ATRASO_DO_DIALOGO_EM_MS}); }
async function enviar() { await fetch('/enviar', { method: 'POST' }); if (${opcoes.semRevisao ? 'false' : 'true'}) document.getElementById('situacao').textContent = 'Status: Pending review'; }
</script></body></html>`;
}

async function iniciar({ texto = {}, situacao = 'publicada', conta = 'fulano@exemplo.test', ...opcoes } = {}) {
  const estado = { texto: { ...texto }, situacao, salvos: [], envios: 0, pedidos: [] };
  const servidor = http.createServer((pedido, resposta) => {
    estado.pedidos.push(`${pedido.method} ${pedido.url}`);
    if (opcoes.deslogado) {
      resposta.writeHead(302, { location: 'https://accounts.google.com/signin' });
      return resposta.end();
    }
    if (pedido.method === 'POST' && pedido.url === '/salvar') {
      let corpo = '';
      pedido.on('data', pedaco => { corpo += pedaco; });
      pedido.on('end', () => {
        const salvo = JSON.parse(corpo);
        estado.salvos.push(salvo);
        estado.texto = salvo.textos;
        estado.situacao = 'rascunho';
        if (opcoes.salvarSemConfirmar && estado.salvos.length === 1) resposta.writeHead(500);
        resposta.end('ok');
      });
      return null;
    }
    if (pedido.method === 'POST' && pedido.url === '/enviar') {
      return setTimeout(() => {
        estado.envios += 1;
        estado.situacao = 'emRevisao';
        resposta.end('ok');
      }, ATRASO_DO_ENVIO_EM_MS);
    }
    resposta.setHeader('content-type', 'text/html; charset=utf-8');
    return resposta.end(paginaDoPainel({ ...opcoes, ...estado.opcoes, conta, situacao: estado.situacao }, estado.texto));
  });
  await new Promise(resolver => servidor.listen(0, '127.0.0.1', resolver));
  return {
    estado,
    endereco: `http://127.0.0.1:${servidor.address().port}/webstore/devconsole`,
    destravarOEnvio: () => { estado.opcoes = { enviarTravado: false }; },
    fechar: () => new Promise(resolver => servidor.close(resolver)),
  };
}

const textosDaFicha = ficha => ({
  descricao: ficha.descricao,
  finalidadeUnica: ficha.finalidadeUnica,
  hostPermission: ficha.hostPermission,
  politica: ficha.politica,
  ...Object.fromEntries(Object.entries(ficha.justificativas).map(([nome, texto]) => [`j-${nome}`, texto])),
});

module.exports = { iniciar, textosDaFicha, PERMISSOES };
