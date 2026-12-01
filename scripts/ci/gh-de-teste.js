'use strict';

const fs = require('fs');
const path = require('path');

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
