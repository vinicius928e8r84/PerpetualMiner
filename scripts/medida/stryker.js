const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const TESTES = {
  'palavra-automatica': ['palavra_automatica', 'palavra_automatica_i_mais_1', 'palavra_automatica_iniciante', 'palavra_automatica_nivel_e_tipo', 'palavra_automatica_tabelas', 'palavra_automatica_termos'],
  pareamento: ['pareamento_desfechos', 'pareamento_do_anki', 'pareamento_do_anki_ataques'],
  'pedido-ao-anki': ['termos_da_linha', 'envio_acompanhado', 'conversa_com_o_anki', 'apagar_frases_pendente', 'listas_uma_por_linha', 'contrato_fechado'],
};
const [nome, stryker, saida, concorrencia = '4'] = process.argv.slice(2);
const comando = TESTES[nome].map(t => `node testes/test_${t}.js`).join(' && ');
fs.writeFileSync('scripts/medida/stryker.json', JSON.stringify({
  mutate: [`lib/${nome}.js`], testRunner: 'command', commandRunner: { command: comando }, coverageAnalysis: 'off',
  concurrency: Number(concorrencia), reporters: ['clear-text', 'json'], jsonReporter: { fileName: saida }, allowEmpty: false,
  clearTextReporter: { allowColor: false, logTests: false, reportMutants: false }, timeoutMS: 20000, tempDirName: '.stryker-tmp', ignorePatterns: ['.claude', '.agents', 'docs', 'e2e'], disableTypeChecks: false,
}, null, 2));
const inicio = Date.now();
const r = spawnSync(stryker, ['run', 'scripts/medida/stryker.json'], { stdio: 'inherit', env: { ...process.env, NODE_OPTIONS: `--require ${process.cwd()}/scripts/medida/ligar-no-vm.js` } });
const s = Math.round((Date.now() - inicio) / 1000);
if (!fs.existsSync(saida)) { console.log(`REPROVADO: stryker saiu com ${r.status}, sem resultado`); process.exit(1); }
const conta = {};
for (const a of Object.values(JSON.parse(fs.readFileSync(saida)).files)) for (const m of a.mutants) conta[m.status] = (conta[m.status] || 0) + 1;
console.log('RESULTADO', nome, s, 's', JSON.stringify(conta));
const testados = ['Killed', 'Survived'].reduce((soma, estado) => soma + (conta[estado] || 0), 0);
if (testados === 0) { console.log('REPROVADO: nenhum mutante testado'); process.exit(1); }
process.exit(r.status);
