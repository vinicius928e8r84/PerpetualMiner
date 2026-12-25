const fs = require('fs');
const path = require('path');
const [raiz, destino, complemento] = process.argv.slice(2);
const { arquivosDoPacote } = require(path.resolve(raiz, 'scripts/arquivos-do-pacote.js'));

for (const arquivo of arquivosDoPacote(path.resolve(raiz))) {
  const copia = path.join(destino, arquivo);
  fs.mkdirSync(path.dirname(copia), { recursive: true });
  fs.copyFileSync(arquivo === 'conexao/perpetualminer.ankiaddon' ? complemento : path.join(raiz, arquivo), copia);
}
