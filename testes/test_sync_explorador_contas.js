'use strict';

const { PASSOS_COM_CONTA, assert, explorar, mostrar, rodarCenarios, segundosDesde } = require('./explorador_do_sync');

async function sairEEntrarNaMesmaContaOuNoutra() {
  console.log('\nSair e entrar: na mesma conta a apagada não volta; outra conta não recebe a lista pendente da anterior (Chrome Sync: não chega)');
  const inicioDaConta = Date.now();
  const contas = await explorar({ chromeSync: 'separado', passos: PASSOS_COM_CONTA });
  console.log(`      ${contas.corridas} corridas em ${segundosDesde(inicioDaConta)} s`);
  mostrar(contas.achados);
  assert(contas.achados.size === 0, 'nenhuma promessa quebrada ao sair e entrar na mesma conta ou noutra');
}

rodarCenarios([sairEEntrarNaMesmaContaOuNoutra]);
