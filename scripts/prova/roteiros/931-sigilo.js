'use strict';

const SAIDA_DO_SINAL = { SIGINT: 130, SIGTERM: 143 };

async function escreverSemMostrar(campo, valor, oQue) {
  try {
    await campo.fill(valor);
  } catch {
    throw new Error(`não consegui escrever ${oQue} no campo do Yandex`);
  }
}

function apagarAoInterromper({ processo = process, fechar, apagar }) {
  for (const [sinal, codigo] of Object.entries(SAIDA_DO_SINAL)) {
    processo.once(sinal, async () => {
      await fechar().catch(() => {});
      apagar();
      processo.exit(codigo);
    });
  }
}

module.exports = { escreverSemMostrar, apagarAoInterromper };
