'use strict';

(function (raiz) {
  const { textoDaVoz, ColunaDoChatGPT } = raiz;
  const escolheram = new Set();
  const naoDeu = new Set();
  const pedindo = new Set();

  function faltam(envio, estado) {
    const { prontos, total } = raiz.DesfechoDoEnvio.de(envio, estado).cartoes;
    return total - prontos;
  }

  const esperaOPlano = (envio, estado) => estado?.waiting?.reason === 'plan_limit' && !raiz.DesfechoDoEnvio.de(envio, estado).terminou;

  function irAoCardDaIA() {
    document.getElementById('modal-envio-fechar')?.click();
    location.hash = '#configuracoes/ia';
  }

  async function usarAChave(envio, pedirAChave, redesenhar) {
    if (pedindo.has(envio.jobId)) return;
    pedindo.add(envio.jobId);
    naoDeu.delete(envio.jobId);
    const desfecho = await pedirAChave();
    if (desfecho.ok) escolheram.add(envio.jobId);
    else if (desfecho.semChave) irAoCardDaIA();
    else naoDeu.add(envio.jobId);
    pedindo.delete(envio.jobId);
    redesenhar();
  }

  function pedido(envio, estado, { tentarDeNovo, usarAChave: pedirAChave, falhou, redesenhar }) {
    if (!esperaOPlano(envio, estado)) {
      escolheram.delete(envio.jobId);
      return null;
    }
    if (escolheram.has(envio.jobId)) return null;
    return {
      motivo: [textoDaVoz('ENV-19.limite', { n: faltam(envio, estado) }), textoDaVoz(falhou || naoDeu.has(envio.jobId) ? 'ENV-14.falha' : 'ENV-19.continua')],
      acoes: [
        { rotulo: textoDaVoz('ENV-19.gerenciar'), foco: 'gerenciar', href: ColunaDoChatGPT.GERENCIAR_USO, principal: true },
        { rotulo: textoDaVoz('ENV-19.chave'), foco: 'usar-a-chave', emAndamento: pedindo.has(envio.jobId), aoUsar: () => usarAChave(envio, pedirAChave, redesenhar) },
        { rotulo: textoDaVoz('ENV-03.tentarDeNovo'), foco: 'tentar', aoUsar: tentarDeNovo },
      ],
    };
  }

  raiz.EnvioNoLimite = Object.freeze({ pedido });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
