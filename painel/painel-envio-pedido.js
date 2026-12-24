'use strict';

(function (raiz) {
  const { textoDaVoz, SituacaoDoEnvio, DesfechoDoEnvio, ColunaDoChatGPT } = raiz;
  const { ESTADO, ESPERA, AJUDA } = SituacaoDoEnvio;

  const SEM_PEDIDO_DO_ESTADO = Object.freeze({});
  const MOTIVO_DE_NAO_COMECAR = { semResposta: 'ENV-03.motivoSemResposta', erro: 'ENV-03.motivo', ajustes: 'ENV-03.motivoAjustes' };
  const ROTULO_DA_CHAVE = { [AJUDA.TROCAR_A_CHAVE]: 'ONB-23.trocarAChave', [AJUDA.USAR_A_CHAVE]: 'CFG-35.erroChatgptUsarChave', [AJUDA.ESCOLHER_QUEM_PAGA]: 'CFG-46.abrir' };

  function doMotivo(codigo) {
    const { noPainel, ajuda } = SituacaoDoEnvio.doCodigo(codigo);
    return noPainel ? { motivo: textoDaVoz(noPainel), ajuda } : null;
  }

  const gerenciarUso = ajuda => (ajuda === AJUDA.GERENCIAR_USO ? textoDaVoz('CFG-35.chatgptGerenciar') : null);

  function fecharOsModais() {
    document.querySelectorAll('.veio-scrim:not([hidden]) .veio-modal__fechar').forEach(fechar => fechar.click());
  }

  function irAoCardDaChave() {
    fecharOsModais();
    location.hash = '#configuracoes/ia';
  }

  function escolherOutroPerfil() {
    document.getElementById('modal-envio-fechar')?.click();
    location.hash = '#configuracoes/anki';
  }

  function verCustos() {
    fecharOsModais();
    location.hash = '#anki/custos';
  }

  const pedidoParaContinuar = ({ envio }, acoes) => ({ rotulo: textoDaVoz('ENV-03.tentarDeNovo'), foco: 'continuar', aoUsar: () => acoes.tentarDeNovo(envio) });

  const pedidoParaEsquecer = (motivo, { envio }, acoes) => ({ motivo, rotulo: textoDaVoz('ENV-23.esquecer'), foco: 'esquecer', aoUsar: () => acoes.esquecerOEnvio(envio) });

  const pedidoDaFalhaAoRetomar = (fatos, acoes) => (fatos.falhou ? { motivo: textoDaVoz('ENV-14.falha'), ...pedidoParaContinuar(fatos, acoes) } : null);

  function pedidoParaTentarCriarDeNovo({ envio, situacao }, acoes) {
    return { motivo: textoDaVoz(MOTIVO_DE_NAO_COMECAR[situacao.causa]), rotulo: textoDaVoz('ENV-03.tentarDeNovo'), foco: 'tentar', aoUsar: () => acoes.tentarDeNovo(envio) };
  }

  function pedidoDoQueTerminouSemChegar(fatos, acoes) {
    if (fatos.falhou) return SEM_PEDIDO_DO_ESTADO;
    if (!SituacaoDoEnvio.retomavel(fatos.situacao)) return null;
    const dito = doMotivo(fatos.situacao.motivo);
    if (!dito) return pedidoParaContinuar(fatos, acoes);
    if (ROTULO_DA_CHAVE[dito.ajuda]) return { motivo: dito.motivo, rotulo: textoDaVoz(ROTULO_DA_CHAVE[dito.ajuda]), foco: 'usar-chave', aoUsar: irAoCardDaChave };
    return { motivo: dito.motivo, ligacao: gerenciarUso(dito.ajuda), ...pedidoParaContinuar(fatos, acoes) };
  }

  const faltam = (envio, estado) => {
    const { prontos, total } = DesfechoDoEnvio.de(envio, estado).cartoes;
    return total - prontos;
  };

  const esperaOPlano = (envio, estado) => estado?.waiting?.reason === 'plan_limit' && !DesfechoDoEnvio.de(envio, estado).terminou;

  function pedidoDoLimite({ envio, estado, falhou, espera }, acoes) {
    if (!esperaOPlano(envio, estado) || espera.escolheuAChave) return null;
    return {
      motivo: [textoDaVoz('ENV-19.limite', { n: faltam(envio, estado) }), textoDaVoz(falhou || espera.naoDeuAChave ? 'ENV-14.falha' : 'ENV-19.continua')],
      acoes: [
        { rotulo: textoDaVoz('ENV-19.gerenciar'), foco: 'gerenciar', href: ColunaDoChatGPT.GERENCIAR_USO, principal: true },
        { rotulo: textoDaVoz('ENV-19.chave'), foco: 'usar-a-chave', emAndamento: espera.pedindoAChave, aoUsar: () => acoes.usarAChave(envio) },
        { rotulo: textoDaVoz('ENV-03.tentarDeNovo'), foco: 'tentar', aoUsar: () => acoes.tentarDeNovo(envio) },
      ],
    };
  }

  function pedidoDoTeto({ envio, estado }) {
    if (estado?.waiting?.reason !== 'monthly_cap' || DesfechoDoEnvio.de(envio, estado).terminou) return null;
    return {
      motivo: [textoDaVoz('ENV-21.pausado'), textoDaVoz('ENV-21.continua')],
      acoes: [{ rotulo: textoDaVoz('ENV-21.custos'), foco: 'ver-custos', aoUsar: verCustos }],
    };
  }

  const esperaAsFotos = (envio, estado) => estado?.waiting?.reason === 'photo_quota' && !DesfechoDoEnvio.de(envio, estado).terminou;

  function pedidoDasFotos({ envio, estado, espera: { asImagens } }, acoes) {
    if (!esperaAsFotos(envio, estado) || asImagens.escolheu) return null;
    return {
      motivo: [textoDaVoz('ENV-25.acabaram'), textoDaVoz(asImagens.naoDeu ? 'ENV-14.falha' : 'ENV-25.continua')],
      acoes: [{ rotulo: textoDaVoz('ENV-25.gerar'), foco: 'gerar-imagens', emAndamento: asImagens.pedindo, aoUsar: () => acoes.gerarImagens(envio) }],
    };
  }

  function motivoDoParado({ envio, estado, espera }) {
    const { prontos, total } = DesfechoDoEnvio.de(envio, estado).cartoes;
    const porQueNaoAbriu = espera.naoAbriu && !espera.abrindoOAnki ? espera.naoAbriu.fala || textoDaVoz('BRG-38.naoAbriu') : '';
    return [
      total ? textoDaVoz('ENV-18.contagem', { n: prontos, total }) : '',
      textoDaVoz(espera.abrindoOAnki ? 'ENV-16.abrindo' : 'ENV-18.continua'),
      porQueNaoAbriu,
    ].filter(Boolean);
  }

  function pedidoDoParado(fatos, acoes) {
    const { envio, estado, espera } = fatos;
    if (!envio.jobId || DesfechoDoEnvio.de(envio, estado).terminou) return null;
    return { motivo: motivoDoParado(fatos), rotulo: textoDaVoz('ENV-13.continuar'), foco: 'continuar', emAndamento: espera.abrindoOAnki, aoUsar: () => acoes.abrirOAnki(envio) };
  }

  function pedidoDeAbrirOPerfil({ envio, estado, espera }, acoes) {
    const { profile: aberto, marked: perfil } = estado.waiting || {};
    return {
      motivo: textoDaVoz(espera.falhouOPerfil ? 'ENV-17.falha' : 'ENV-17.espera', { aberto }),
      rotulo: textoDaVoz('ENV-17.abrir', { perfil }), foco: 'abrir-perfil', aoUsar: () => acoes.abrirOPerfil(envio),
    };
  }

  const pedidoDeEscolherOutroPerfil = ({ estado }) => ({
    motivo: textoDaVoz('ENV-17.sumiu', { perfil: (estado.waiting || {}).marked }), rotulo: textoDaVoz('ENV-17.escolher'), foco: 'escolher-perfil', aoUsar: escolherOutroPerfil,
  });

  const PEDIDO_DA_ESPERA = {
    [ESPERA.PLANO]: pedidoDoLimite,
    [ESPERA.TETO]: pedidoDoTeto,
    [ESPERA.FOTOS]: pedidoDasFotos,
    [ESPERA.OUTRO_PERFIL]: pedidoDeAbrirOPerfil,
    [ESPERA.PERFIL_SUMIU]: pedidoDeEscolherOutroPerfil,
    [ESPERA.ANKI]: () => ({ motivo: textoDaVoz('ENV-22.demora') }),
  };

  function pedidoDeQuemEspera(fatos, acoes) {
    const doQueEspera = Object.hasOwn(PEDIDO_DA_ESPERA, fatos.situacao.espera) ? PEDIDO_DA_ESPERA[fatos.situacao.espera] : PEDIDO_DA_ESPERA[ESPERA.ANKI];
    return doQueEspera(fatos, acoes) || SEM_PEDIDO_DO_ESTADO;
  }

  const PEDIDO_DO_ESTADO = {
    [ESTADO.NAO_COMECOU]: pedidoParaTentarCriarDeNovo,
    [ESTADO.DESCONHECIDO]: (fatos, acoes) => pedidoParaEsquecer(textoDaVoz('ENV-23.motivo'), fatos, acoes),
    [ESTADO.APAGADO]: (fatos, acoes) => pedidoParaEsquecer(textoDaVoz('ENV-24.apagado'), fatos, acoes),
    [ESTADO.PARADO]: pedidoDoParado,
    [ESTADO.ESPERANDO]: pedidoDeQuemEspera,
    [ESTADO.EM_PARTE]: pedidoDoQueTerminouSemChegar,
    [ESTADO.NAO_CONCLUIDO]: pedidoDoQueTerminouSemChegar,
  };

  function de(fatos, acoes) {
    const doEstado = Object.hasOwn(PEDIDO_DO_ESTADO, fatos.situacao.estado) ? PEDIDO_DO_ESTADO[fatos.situacao.estado] : () => SEM_PEDIDO_DO_ESTADO;
    const pedido = doEstado(fatos, acoes);
    return pedido === SEM_PEDIDO_DO_ESTADO ? pedidoDaFalhaAoRetomar(fatos, acoes) : pedido;
  }

  raiz.PedidoDoEnvio = Object.freeze({ de, doMotivo, gerenciarUso, ROTULO_DA_CHAVE, irAoCardDaChave });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
