'use strict';

const http = require('http');

const ATRASO_DO_ENVIO_EM_MS = 400;
const PERMISSOES = ['alarms', 'storage', 'unlimitedStorage', 'activeTab', 'tabs', 'contextMenus', 'identity', 'nativeMessaging'];

const escapar = texto => String(texto ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const campoDeTexto = (id, rotulo, valor) => `<label for="${id}">${rotulo}</label><textarea id="${id}" name="${id}">${escapar(valor)}</textarea>`;
const ANTIGAS = '<li data-antiga>antiga-1 <button onclick="this.parentNode.remove()">Remove screenshot</button></li><li data-antiga>antiga-2 <button onclick="this.parentNode.remove()">Remove screenshot</button></li>';
const ANTIGAS_TRAVADAS = '<li data-antiga>antiga-1 <button>Remove screenshot</button></li>';
const campoDeArquivo = (opcoes, id, rotulo, multiplo) => `<label for="${id}">${rotulo}</label><input type="file" id="${id}" name="${id}"${multiplo ? ' multiple' : ''}><ul id="lista-${id}">${id === 'capturas' && !opcoes.capturasTravadas ? ANTIGAS : id === 'capturas' ? ANTIGAS_TRAVADAS : ''}</ul>`;

function paginaDoPainel(opcoes, texto) {
  const justificativas = PERMISSOES.map(nome => campoDeTexto(`j-${nome}`, `${nome} justification`, texto[`j-${nome}`])).join('');
  const semCampo = nome => (opcoes.semCampo === nome ? '' : null);
  return `<!doctype html><html><body>
<button role="tab" id="aba-listagem" onclick="aba('listagem')">Store listing</button>
<button role="tab" id="aba-privacidade" onclick="aba('privacidade')">Privacy</button>
<div id="listagem">
  ${semCampo('descricao') ?? campoDeTexto('descricao', 'Description', texto.descricao)}
  ${campoDeArquivo(opcoes, 'icone', 'Store icon')}
  ${campoDeArquivo(opcoes, 'capturas', 'Screenshots', true)}
  ${campoDeArquivo(opcoes, 'promoPequena', 'Small promo tile')}
  ${campoDeArquivo(opcoes, 'promoGrande', 'Marquee promo tile')}
</div>
<div id="privacidade" style="display:none">
  ${campoDeTexto('finalidadeUnica', 'Single purpose description', texto.finalidadeUnica)}
  ${campoDeTexto('hostPermission', 'Host permission justification', texto.hostPermission)}
  <label for="politica">Privacy policy URL</label><input id="politica" value="${escapar(texto.politica)}">
  ${justificativas}
</div>
<button onclick="salvar()">Save draft</button>
<button id="enviar" onclick="document.getElementById('dialogo').style.display='block'"${opcoes.enviarTravado ? ' disabled' : ''}>Submit for review</button>
<div id="dialogo" role="dialog" style="display:none"><button onclick="enviar()">Submit</button></div>
<p id="aviso"></p>
<script>
function aba(nome) { for (const id of ['listagem', 'privacidade']) document.getElementById(id).style.display = id === nome ? 'block' : 'none'; }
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
  if (resposta.ok) document.getElementById('aviso').textContent = 'Draft saved';
}
async function enviar() { await fetch('/enviar', { method: 'POST' }); if (${opcoes.semRevisao ? 'false' : 'true'}) document.getElementById('aviso').textContent = 'In review'; }
</script></body></html>`;
}

async function iniciar({ texto = {}, ...opcoes } = {}) {
  const estado = { texto: { ...texto }, salvos: [], envios: 0, pedidos: [] };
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
        if (opcoes.salvarFalha) {
          resposta.writeHead(500);
          return resposta.end();
        }
        const salvo = JSON.parse(corpo);
        estado.salvos.push(salvo);
        estado.texto = salvo.textos;
        resposta.end('ok');
      });
      return null;
    }
    if (pedido.method === 'POST' && pedido.url === '/enviar') {
      return setTimeout(() => {
        estado.envios += 1;
        resposta.end('ok');
      }, ATRASO_DO_ENVIO_EM_MS);
    }
    resposta.setHeader('content-type', 'text/html; charset=utf-8');
    return resposta.end(paginaDoPainel({ ...opcoes, ...estado.opcoes }, estado.texto));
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
