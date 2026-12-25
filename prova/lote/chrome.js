const { spawn } = require('child_process');
const [programa, perfil, extensao, porta] = process.argv.slice(2);
const chrome = spawn(programa, [
  `--user-data-dir=${perfil}`,
  '--remote-debugging-pipe',
  `--remote-debugging-port=${porta}`,
  '--enable-unsafe-extension-debugging',
  '--lang=pt-BR',
  '--no-first-run',
  '--no-default-browser-check',
  '--force-renderer-accessibility',
  '--window-size=1000,740',
  '--window-position=0,0',
  '--host-resolver-rules=MAP paginas.test 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ...(process.platform === 'darwin' ? ['--use-mock-keychain'] : []),
  'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let sobra = '';
chrome.stdio[4].on('data', pedaco => {
  const partes = (sobra + pedaco).split('\0');
  sobra = partes.pop();
  for (const parte of partes) {
    const { id, result, error } = JSON.parse(parte);
    if (id === 1) process.stdout.write(JSON.stringify({ result, error }) + '\n');
  }
});
chrome.stdio[3].write(JSON.stringify({ id: 1, method: 'Extensions.loadUnpacked', params: { path: extensao } }) + '\0');
chrome.on('exit', codigo => process.exit(codigo ?? 1));
