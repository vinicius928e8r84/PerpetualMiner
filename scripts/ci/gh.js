'use strict';

const { execFileSync, spawnSync } = require('child_process');

// Os scripts de scripts/ci falam com o GitHub pelo `gh`. Um teste põe no lugar dele um script de node,
// apontado por PM_GH: com PM_GH o comando é `node <PM_GH> <argumentos>`, nunca o `gh` do PATH. Um `gh`
// falso com shebang no começo do PATH não serve, porque o Windows não acha arquivo sem .exe e cairia no gh real.
function comandoDoGh(args, env = process.env) {
  return env.PM_GH ? [process.execPath, [env.PM_GH, ...args]] : ['gh', args];
}

const executarGh = (args, opcoes = {}) => execFileSync(...comandoDoGh(args), opcoes);
const executarGhSemLancar = (args, opcoes = {}) => spawnSync(...comandoDoGh(args), opcoes);

module.exports = { comandoDoGh, executarGh, executarGhSemLancar };
