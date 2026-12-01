'use strict';

const { execFileSync, spawnSync } = require('child_process');

function comandoDoGh(args, env = process.env) {
  return env.PM_GH ? [process.execPath, [env.PM_GH, ...args]] : ['gh', args];
}

const executarGh = (args, opcoes = {}) => execFileSync(...comandoDoGh(args), opcoes);
const executarGhSemLancar = (args, opcoes = {}) => spawnSync(...comandoDoGh(args), opcoes);

module.exports = { comandoDoGh, executarGh, executarGhSemLancar };
