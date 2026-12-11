'use strict';

const {
  CORRIDAS_CONCORRENTES, apagadaNaoVoltaComOChromeSync, assert, clone, corridaConcorrente, executar, explorar, mundo, rodarCenarios,
} = require('./explorador_do_sync');

async function oExploradorSabeFalhar() {
  console.log('\nO explorador sabe falhar: uma nuvem que engole o tombstone, sem Chrome Sync entre os computadores');
  const quebrada = await explorar({ chromeSync: 'separado', engoleTombstone: true, primeiraFalha: true });
  assert(quebrada.achados.size > 0, 'a Frase apagada que volta é achada');
}

async function carregarEApagarJuntosNaoPerdemId() {
  console.log('\nA lista do tombstone pendente não perde um id quando o carregar e o apagar andam juntos');
  let perdidas = 0;
  for (let n = 1; n <= CORRIDAS_CONCORRENTES; n++) if (!(await corridaConcorrente(n))) perdidas++;
  assert(perdidas === 0, `o id de um apagar com o tombstone recusado fica pendente (${CORRIDAS_CONCORRENTES} corridas, ${perdidas} perdidas)`);
}

async function apagarMarcaOTombstoneAntesDeFalarComANuvem() {
  console.log('\nO apagar marca o tombstone como pendente antes de falar com a nuvem');
  const m = mundo({ chromeSync: 'separado', mascara: [], engoleTombstone: false });
  let pendenteNoPedido = null;
  m.estado.aoGravarTombstone = () => { pendenteNoPedido = clone(m.pcs.A.local.pm_tombstone_pendente || []); };
  await executar('apagar 1', m.pcs.A);
  assert(pendenteNoPedido?.includes('1'), 'quando o pedido do tombstone sai, o id já está em pm_tombstone_pendente');
  assert(!(m.pcs.A.local.pm_tombstone_pendente || []).length, 'e sai da lista quando a nuvem grava');
}

rodarCenarios([
  oExploradorSabeFalhar,
  () => apagadaNaoVoltaComOChromeSync('separado'),
  carregarEApagarJuntosNaoPerdemId,
  apagarMarcaOTombstoneAntesDeFalarComANuvem,
]);
