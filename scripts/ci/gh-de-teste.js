'use strict';

const fs = require('fs');
const path = require('path');

// O que todo teste de scripts/ci que troca o gh por um falso usa. O falso é um script de node apontado por PM_GH
// (ver gh.js), porque um `gh` com shebang no PATH não existe para o Windows, que acharia o gh.exe de verdade.
// Além disso o ambiente não deixa um gh real escrever: sem token e com um host que não existe, ele só falha.
const HOST_QUE_NAO_EXISTE = 'gh.invalido';

function escreverGhFalso(pasta, corpo) {
  const arquivo = path.join(pasta, 'gh-falso.js');
  fs.writeFileSync(arquivo, `'use strict';\nconst fs = require('fs');\nconst args = process.argv.slice(2);\n${corpo}\n`);
  return arquivo;
}

const ambienteDoGhFalso = (arquivo, base = process.env) => ({
  ...base, PM_GH: arquivo, GH_TOKEN: '', GITHUB_TOKEN: '', GH_HOST: HOST_QUE_NAO_EXISTE,
});

module.exports = { HOST_QUE_NAO_EXISTE, ambienteDoGhFalso, escreverGhFalso };
