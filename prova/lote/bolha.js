const [raiz,porta,foto]=process.argv.slice(2);
const {chromium}=require(raiz+'/e2e/node_modules/@playwright/test');
const {abrirABolhaComoOCliqueNoIcone}=require(raiz+'/scripts/prova/roteiros/981-bolha.js');
(async()=>{const endereco='http://127.0.0.1:'+porta,b=await chromium.connectOverCDP(endereco);const c=b.contexts()[0],nosso=x=>x.url().startsWith('chrome-extension://ohpoogiccjmdgilgegholdidgfhjkadf/');
let sw=c.serviceWorkers().find(nosso);if(!sw){const chegou=c.waitForEvent('serviceworker',{predicate:nosso,timeout:20000}),aba=await c.newPage();await aba.goto('chrome-extension://ohpoogiccjmdgilgegholdidgfhjkadf/popup/popup.html');sw=await chegou;await aba.close();}
const p=await abrirABolhaComoOCliqueNoIcone({sw,endereco});await new Promise(f=>setTimeout(f,5000));
const r=await p.avaliar(`(()=>{const v=e=>e&&e.getClientRects().length?e.innerText.replace(/\\s+/g,' ').trim():null,m=e=>e&&e.getClientRects().length?[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]:null;const a=document.querySelector('#sem-suporte'),r=document.querySelector('.popup-rodape'),u=document.querySelector('#ultima-legenda');return {aviso:v(a),rodape:v(r),ultima:v(u),cortes:[m(a),m(r),m(u)],tudo:v(document.body)}})()`);
await p.foto(foto);await p.fechar();process.stdout.write(JSON.stringify(r));process.exit(0);})().catch(e=>{console.error(e.stack+"\n");process.exit(1)});
