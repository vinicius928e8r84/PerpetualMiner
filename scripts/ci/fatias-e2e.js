'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const ARQUIVO = path.join(__dirname, 'fatias-e2e.json');
const PASTA_DOS_SPECS = process.env.FATIAS_E2E_PASTA || path.join(RAIZ, 'e2e', 'tests');
const NUMERO_DE_FATIAS = 12;
const NUMERO_DE_FATIAS_DA_NOTURNA = 10;
const ESTIMATIVA_DO_SPEC_NOVO = 10;

function specsDoDisco(pasta = PASTA_DOS_SPECS) {
  const saida = [];
  const visitar = (diretorio, prefixo) => {
    for (const entrada of fs.readdirSync(diretorio, { withFileTypes: true })) {
      if (entrada.isDirectory()) visitar(path.join(diretorio, entrada.name), `${prefixo}${entrada.name}/`);
      else if (/\.spec\.js$/.test(entrada.name)) saida.push(`${prefixo}${entrada.name}`);
    }
  };
  visitar(pasta, '');
  return saida.sort();
}

function montarFatias(duracoes, quantas = NUMERO_DE_FATIAS) {
  const fatias = Array.from({ length: quantas }, () => ({ specs: [], segundos: 0 }));
  const ordem = Object.entries(duracoes).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  for (const [spec, segundos] of ordem) {
    const alvo = fatias.reduce((menor, fatia) => (fatia.segundos < menor.segundos ? fatia : menor));
    alvo.specs.push(spec);
    alvo.segundos += segundos;
  }
  return fatias.map(fatia => fatia.specs.sort());
}

function lugaresDosSpecs(fatias) {
  const lugares = new Map();
  for (const [i, lista] of fatias.entries()) {
    for (const spec of lista) lugares.set(spec, [...(lugares.get(spec) || []), i + 1]);
  }
  return lugares;
}

function achadosDoSpec(spec, onde, duracoes) {
  const achados = [];
  if (onde.length === 0) achados.push(`${spec} não está em nenhuma fatia`);
  if (onde.length > 1) achados.push(`${spec} está em ${onde.length} fatias (${onde.join(', ')})`);
  if (!(spec in duracoes)) achados.push(`${spec} não tem duração`);
  return achados;
}

const semSpecNoDisco = (nomes, specs, descricao) => nomes.filter(nome => !specs.includes(nome)).map(nome => `${nome} ${descricao}`);

function problemas({ duracoes, fatias }, specs) {
  const lugares = lugaresDosSpecs(fatias);
  return [
    ...specs.flatMap(spec => achadosDoSpec(spec, lugares.get(spec) || [], duracoes)),
    ...semSpecNoDisco([...lugares.keys()], specs, 'está numa fatia mas não existe em e2e/tests'),
    ...semSpecNoDisco(Object.keys(duracoes), specs, 'tem duração mas não existe em e2e/tests'),
  ];
}

function filtros(specs) {
  return specs.map(spec => `tests/${spec.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`);
}

function duracoesDosLogs(textos) {
  const soma = {};
  const linha = /(?:✓|ok)\s+\d+\s+(?:\[[^\]]+\]\s+›\s+)?([\w./-]+\.spec\.js):\d+:\d+ › .*?\((\d+(?:\.\d+)?)(ms|s|m)\)\s*$/;
  for (const texto of textos) {
    for (const bruta of texto.split('\n')) {
      const m = linha.exec(bruta.replace(/\x1b\[[0-9;]*[A-Za-z]/g, ''));
      if (!m) continue;
      const valor = Number(m[2]) * { ms: 0.001, s: 1, m: 60 }[m[3]];
      const spec = m[1].replace(/^tests\//, '');
      soma[spec] = (soma[spec] || 0) + valor;
    }
  }
  return soma;
}

const ler = () => JSON.parse(fs.readFileSync(ARQUIVO, 'utf8'));

const fatiasDe = (duracoes, specs, quantas = NUMERO_DE_FATIAS) => montarFatias(duracoesParaOsSpecs(duracoes, specs), quantas);

const MEDIDAS = ['duracoes', 'duracoesNoturna'];

function blocoDeDuracoes(chave, duracoes) {
  const specs = Object.keys(duracoes).sort();
  return [`  ${JSON.stringify(chave)}: {`, ...specs.map((spec, i) => `    ${JSON.stringify(spec)}: ${duracoes[spec]}${i < specs.length - 1 ? ',' : ''}`), '  }'];
}

function gravar(medidas) {
  const blocos = MEDIDAS.map(chave => blocoDeDuracoes(chave, medidas[chave]));
  const linhas = [
    '{',
    '  "descricao": "As durações (segundos) de cada spec da suíte e2e no CI, medidas nos logs: duracoes no CI da PR (2 workers), duracoesNoturna na Noturna (1 worker); as fatias saem delas em scripts/ci/fatias-e2e.js. Não edite à mão: node scripts/ci/fatias-e2e.js --medir <log>... ou --medir-noturna <log>... O uso: node scripts/ci/fatias-e2e.js sem argumentos.",',
    ...blocos.flatMap((bloco, i) => (i < blocos.length - 1 ? [...bloco.slice(0, -1), `${bloco.at(-1)},`] : bloco)),
    '}',
    '',
  ];
  fs.writeFileSync(ARQUIVO, linhas.join('\n'));
}

function duracoesParaOsSpecs(duracoes, specs) {
  return Object.fromEntries(specs.map(spec => [spec, spec in duracoes ? duracoes[spec] : ESTIMATIVA_DO_SPEC_NOVO]));
}

module.exports = { ARQUIVO, ESTIMATIVA_DO_SPEC_NOVO, NUMERO_DE_FATIAS, NUMERO_DE_FATIAS_DA_NOTURNA, duracoesDosLogs, duracoesParaOsSpecs, fatiasDe, filtros, ler, montarFatias, problemas, specsDoDisco };

function medirNosLogs(chave, arquivos, specs) {
  const medidas = duracoesDosLogs(arquivos.map(arquivo => fs.readFileSync(arquivo, 'utf8')));
  gravar({ ...ler(), [chave]: Object.fromEntries(specs.map(spec => [spec, Math.max(1, Math.round(medidas[spec] || 0))])) });
  return 0;
}

function imprimirFatia(numero, specs, chave, quantas) {
  const fatias = fatiasDe(ler()[chave], specs, quantas);
  if (numero < 1 || numero > fatias.length) {
    console.error(`fatia ${numero} não existe: são ${fatias.length}`);
    return 2;
  }
  console.log(filtros(fatias[numero - 1]).join(' '));
  return 0;
}

function executar([pedido = '', ...resto], specs) {
  if (pedido === '--medir' && resto.length) return medirNosLogs('duracoes', resto, specs);
  if (pedido === '--medir-noturna' && resto.length) return medirNosLogs('duracoesNoturna', resto, specs);
  if (pedido === '--noturna' && /^\d+$/.test(resto[0]) && resto.length === 1) return imprimirFatia(Number(resto[0]), specs, 'duracoesNoturna', NUMERO_DE_FATIAS_DA_NOTURNA);
  if (/^\d+$/.test(pedido) && resto.length === 0) return imprimirFatia(Number(pedido), specs, 'duracoes', NUMERO_DE_FATIAS);
  console.error('uso: node scripts/ci/fatias-e2e.js [--noturna] <N> | --medir <log>... | --medir-noturna <log>...');
  return 2;
}

if (require.main === module) {
  const codigo = executar(process.argv.slice(2), specsDoDisco());
  if (codigo !== 0) process.exit(codigo);
}
