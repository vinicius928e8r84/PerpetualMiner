'use strict';

const assert = require('assert');
const { MineracaoDoDia, plano } = require('./apoio-da-decisao-automatica');

const { CHAVES, MENSAGEM_ESTADO_MUDOU } = MineracaoDoDia;
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));
const NOVEMBRO_19 = new Date(2026, 10, 19, 12, 0, 0).getTime();
const NOVEMBRO_20 = new Date(2026, 10, 20, 0, 1, 0).getTime();

function portas({ dados = {}, agora = NOVEMBRO_19 } = {}) {
  const relogio = { agora: () => agora, ir: momento => { agora = momento; } };
  const avisos = [];
  let fila = Promise.resolve();
  const armazenamento = {
    get: async pedido => {
      await esperar(1);
      return Object.fromEntries(Object.entries(pedido).map(([chave, padrao]) => [chave, plano(chave in dados ? dados[chave] : padrao)]));
    },
    set: async valores => {
      await esperar(1);
      for (const [chave, valor] of Object.entries(valores)) dados[chave] = plano(valor);
    },
  };
  const tranca = fazer => {
    const vez = fila.then(fazer);
    fila = vez.catch(() => {});
    return vez;
  };
  const dia = MineracaoDoDia.criar({ armazenamento, tranca, relogio, avisar: mensagem => avisos.push(plano(mensagem)) });
  return { dia, dados, relogio, avisos };
}

const ligados = limite => ({
  [CHAVES.ajustes]: { en: { enabled: true, dailyLimit: limite }, ru: { enabled: true, dailyLimit: limite } },
});

function gravador() {
  const gravadas = [];
  const gravar = async () => {
    await esperar(5);
    const frase = { id: gravadas.length + 1 };
    gravadas.push(frase);
    return frase;
  };
  return { gravadas, gravar };
}

async function comODiaCheioANovaLinhaNemEGravada() {
  const { dia, dados } = portas({ dados: ligados(2) });
  const { gravadas, gravar } = gravador();

  const resultados = await Promise.all([1, 2, 3, 4, 5].map(() => dia.minerarSeCouber('ru', gravar)));

  assert.strictEqual(gravadas.length, 2);
  assert.deepStrictEqual(resultados.map(r => r.impedimento || 'frase'), ['frase', 'frase', 'daily_limit', 'daily_limit', 'daily_limit']);
  assert.strictEqual(dados[CHAVES.diario].ru.count, 2);
  assert.strictEqual(resultados[2].state.daily.ru.count, 2, 'o impedimento leva o estado do dia');
}

async function oLimiteDeUmIdiomaNaoSeguraOOutro() {
  const { dia, dados } = portas({ dados: ligados(1) });
  const { gravar } = gravador();

  const [ru, ruDeNovo, en] = await Promise.all([dia.minerarSeCouber('ru', gravar), dia.minerarSeCouber('ru', gravar), dia.minerarSeCouber('en', gravar)]);

  assert.deepStrictEqual([!!ru.frase, ruDeNovo.impedimento, !!en.frase], [true, 'daily_limit', true]);
  assert.deepStrictEqual([dados[CHAVES.diario].ru.count, dados[CHAVES.diario].en.count], [1, 1]);
}

async function idiomaDesligadoNaoGravaNada() {
  const { dia, dados } = portas({ dados: { [CHAVES.ajustes]: { en: { enabled: false, dailyLimit: 5 } } } });
  const { gravadas, gravar } = gravador();

  const resultado = await dia.minerarSeCouber('en', gravar);

  assert.strictEqual(resultado.impedimento, 'disabled');
  assert.strictEqual(gravadas.length, 0);
  assert.ok(!(CHAVES.diario in dados));
}

async function legendaRepetidaNaoGastaVagaNemPublica() {
  const { dia, dados, avisos } = portas({ dados: ligados(5) });

  const resultado = await dia.minerarSeCouber('en', async () => null);

  assert.strictEqual(resultado.impedimento, 'duplicate');
  assert.ok(!(CHAVES.diario in dados));
  assert.deepStrictEqual(avisos, []);
}

async function umaGravacaoQueFalhaNaoSomaENaoTrancaOsProximos() {
  const { dia, dados } = portas({ dados: ligados(5) });

  await assert.rejects(dia.minerarSeCouber('en', async () => { throw new Error('sem espaço'); }), /sem espaço/);
  const depois = await dia.minerarSeCouber('en', async () => ({ id: 1 }));

  assert.strictEqual(depois.frase.id, 1);
  assert.strictEqual(dados[CHAVES.diario].en.count, 1);
}

async function mudarOsAjustesEnquantoSomaNaoPerdeNemUmaSoma() {
  const { dia, dados } = portas({ dados: ligados(10) });
  const { gravar } = gravador();

  const somas = [1, 2, 3].map(() => dia.minerarSeCouber('ru', gravar));
  const ajustes = [esperar(8).then(() => dia.ajustar({ ru: { dailyLimit: 7 } })), esperar(9).then(() => dia.ajustar({ en: { enabled: false } }))];
  await Promise.all([...somas, ...ajustes]);

  assert.strictEqual(dados[CHAVES.diario].ru.count, 3);
  assert.deepStrictEqual([dados[CHAVES.ajustes].ru.dailyLimit, dados[CHAVES.ajustes].en.enabled], [7, false], 'os dois ajustes ficaram');
}

async function baixarOLimiteAbaixoDaContaPrendeAContaNoLimite() {
  const { dia, dados } = portas({ dados: { ...ligados(10), [CHAVES.diario]: { date: '2026-11-19', en: { count: 6 }, ru: { count: 1 } } } });

  const estado = await dia.ajustar({ en: { dailyLimit: 4 } });

  assert.strictEqual(estado.daily.en.count, 4);
  assert.strictEqual(dados[CHAVES.diario].en.count, 4);
  assert.strictEqual(estado.daily.ru.count, 1, 'o outro idioma não muda');
}

async function ajustarPartindoDeNadaUsaOPadrao() {
  const { dia } = portas();

  const estado = await dia.ajustar({ ru: { enabled: true } });

  assert.deepStrictEqual(plano(estado.settings), { en: { enabled: false, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: 20 } });
}

async function noDiaSeguinteAContaVoltaAZeroEAVagaVolta() {
  const { dia, dados, relogio } = portas({ dados: ligados(1) });
  const { gravar } = gravador();
  await dia.minerarSeCouber('en', gravar);
  assert.strictEqual((await dia.minerarSeCouber('en', gravar)).impedimento, 'daily_limit');

  relogio.ir(NOVEMBRO_20);

  assert.strictEqual((await dia.ler()).daily.en.count, 0);
  assert.ok((await dia.minerarSeCouber('en', gravar)).frase);
  assert.deepStrictEqual([dados[CHAVES.diario].date, dados[CHAVES.diario].en.count], ['2026-11-20', 1]);
}

async function aViradaDoDiaRepublicaOEstadoDoNovoDia() {
  const { dia, dados, relogio, avisos } = portas({ dados: { ...ligados(5), [CHAVES.diario]: { date: '2026-11-19', en: { count: 3 }, ru: { count: 0 } } } });

  relogio.ir(NOVEMBRO_20);
  await dia.virouODia();

  assert.strictEqual(dados[CHAVES.estadoPublicado].daily.date, '2026-11-20');
  assert.strictEqual(dados[CHAVES.estadoPublicado].daily.en.count, 0);
  assert.deepStrictEqual(avisos.map(aviso => [aviso.type, aviso.state.daily.date, aviso.state.daily.en.count]), [[MENSAGEM_ESTADO_MUDOU, '2026-11-20', 0]]);
}

async function cadaVagaTomadaPublicaOEstadoNovoParaAsAbas() {
  const { dia, dados, avisos } = portas({ dados: ligados(5) });

  await dia.minerarSeCouber('en', async () => ({ id: 1 }));

  assert.deepStrictEqual(avisos.map(aviso => [aviso.type, aviso.state.daily.en.count]), [[MENSAGEM_ESTADO_MUDOU, 1]]);
  assert.deepStrictEqual(dados[CHAVES.estadoPublicado].daily, dados[CHAVES.diario]);
  assert.strictEqual(dados[CHAVES.estadoPublicado].updatedAt, NOVEMBRO_19);
}

async function mudarOsAjustesTambemPublica() {
  const { dia, avisos } = portas({ dados: ligados(5) });

  await dia.ajustar({ en: { dailyLimit: 9 } });

  assert.deepStrictEqual(avisos.map(aviso => aviso.state.settings.en.dailyLimit), [9]);
}

async function seAPublicacaoNoArmazenamentoFalharAVagaTomadaContinuaValendo() {
  const dados = ligados(5);
  const armazenamento = {
    get: async pedido => Object.fromEntries(Object.entries(pedido).map(([chave, padrao]) => [chave, plano(chave in dados ? dados[chave] : padrao)])),
    set: async valores => {
      if (CHAVES.estadoPublicado in valores) throw new Error('cheio');
      Object.assign(dados, plano(valores));
    },
  };
  const dia = MineracaoDoDia.criar({ armazenamento, tranca: fazer => fazer(), relogio: { agora: () => NOVEMBRO_19 }, avisar: () => {} });

  const resultado = await dia.minerarSeCouber('en', async () => ({ id: 1 }));

  assert.strictEqual(resultado.frase.id, 1);
  assert.strictEqual(dados[CHAVES.diario].en.count, 1);
}

async function oBadgeSomaOsIdiomasLigadosEDizQuandoTodosChegaramAoLimite() {
  const { dia } = portas({ dados: ligados(2) });
  assert.strictEqual(dia.badge({ settings: { en: { enabled: false, dailyLimit: 2 }, ru: { enabled: false, dailyLimit: 2 } }, daily: { date: '2026-11-19', en: { count: 0 }, ru: { count: 0 } } }), null);

  const { gravar } = gravador();
  await dia.minerarSeCouber('en', gravar);
  const andando = dia.badge(await dia.ler());
  assert.strictEqual(andando.texto, '1');
  assert.ok(andando.titulo.includes('1'), andando.titulo);

  await dia.minerarSeCouber('en', gravar);
  await dia.minerarSeCouber('ru', gravar);
  await dia.minerarSeCouber('ru', gravar);
  const cheio = dia.badge(await dia.ler());
  assert.strictEqual(cheio.texto, '4');
  assert.notStrictEqual(cheio.titulo, andando.titulo, 'no limite o título muda');
}

async function oBadgeDeUmIdiomaDesligadoNaoContaEleNemOSeguraAbaixoDoLimite() {
  const { dia } = portas({ dados: { [CHAVES.ajustes]: { en: { enabled: true, dailyLimit: 1 }, ru: { enabled: false, dailyLimit: 5 } } } });
  const { gravar } = gravador();
  await dia.minerarSeCouber('en', gravar);

  const badge = dia.badge(await dia.ler());

  assert.strictEqual(badge.texto, '1');
  assert.ok(badge.titulo.length > 0);
}

async function seOArmazenamentoGuardouODiaDeOntemOContadorNasceZerado() {
  const { dia } = portas({ dados: { ...ligados(5), [CHAVES.diario]: { date: '2026-11-18', en: { count: 5 }, ru: { count: 5 } } } });

  const { daily } = await dia.ler();

  assert.deepStrictEqual(plano(daily), { date: '2026-11-19', en: { count: 0 }, ru: { count: 0 } });
}

const RECUSADA = { action: 'skip', reason: 'fora_do_nivel', lang: 'en', nivel: 'iniciante' };
const diaCom = ({ en = true, ru = false, contaEn = 0, contaRu = 0, date = '2026-11-19' } = {}) => ({
  settings: { en: { enabled: en, dailyLimit: 20 }, ru: { enabled: ru, dailyLimit: 20 } },
  daily: { date, en: { count: contaEn }, ru: { count: contaRu } },
});
const INICIANTE_NOS_DOIS = { en: 'iniciante', ru: 'iniciante' };

const CASOS_DA_ULTIMA_LEGENDA = [
  { nome: 'ligada, 0 hoje e a última recusada no Iniciante', aparece: true },
  { nome: 'o russo ligado e a última do russo', estado: diaCom({ en: false, ru: true }), evento: { ...RECUSADA, lang: 'ru' }, aparece: true },
  { nome: 'a contagem é de ontem: hoje é 0', estado: diaCom({ contaEn: 4, date: '2026-11-18' }), aparece: true },
  { nome: 'o idioma desligado que contou hoje não pesa', estado: diaCom({ contaRu: 3 }), aparece: true },
  { nome: 'mineração automática desligada', estado: diaCom({ en: false }), aparece: false },
  { nome: 'só o outro idioma ligado', estado: diaCom({ en: false, ru: true }), aparece: false },
  { nome: 'já minerou uma hoje', estado: diaCom({ contaEn: 1 }), aparece: false },
  { nome: 'o outro idioma ligado já minerou hoje', estado: diaCom({ ru: true, contaRu: 1 }), aparece: false },
  { nome: 'a última legenda entrou', evento: { ...RECUSADA, action: 'saved', reason: 'en_new_item' }, aparece: false },
  ...['linha_longa', 'nada_novo', 'nao_e_i_mais_1', 'sem_vocabulario', 'low_quality_text', 'duplicate']
    .map(reason => ({ nome: `recusada por ${reason}`, evento: { ...RECUSADA, reason }, aparece: false })),
  { nome: 'recusada no Intermediário', evento: { ...RECUSADA, nivel: 'intermediario' }, niveis: { en: 'intermediario', ru: 'iniciante' }, aparece: false },
  { nome: 'recusada no Intermediário e a pessoa passou ao Iniciante', evento: { ...RECUSADA, nivel: 'intermediario' }, aparece: false },
  { nome: 'recusada no Iniciante e a pessoa saiu dele', niveis: { en: 'avancado', ru: 'iniciante' }, aparece: false },
  { nome: 'evento de uma versão antiga, sem o Nível', evento: { ...RECUSADA, nivel: undefined }, aparece: false },
  { nome: 'nenhuma legenda ainda', evento: null, aparece: false },
  { nome: 'o estado do dia ainda não chegou', estado: null, aparece: false },
  { nome: 'os Ajustes de envio ainda não chegaram', niveis: null, aparece: false },
];

async function aUltimaLegendaRaraSoSeDizAoIniciante() {
  for (const { nome, aparece, estado = diaCom(), evento = RECUSADA, niveis = INICIANTE_NOS_DOIS } of CASOS_DA_ULTIMA_LEGENDA) {
    assert.strictEqual(MineracaoDoDia.ultimaLegendaRaraParaOIniciante({ estado, evento, niveis }, new Date(NOVEMBRO_19)), aparece, nome);
  }
}

(async () => {
  const casos = [
    aUltimaLegendaRaraSoSeDizAoIniciante,
    comODiaCheioANovaLinhaNemEGravada, oLimiteDeUmIdiomaNaoSeguraOOutro, idiomaDesligadoNaoGravaNada, legendaRepetidaNaoGastaVagaNemPublica,
    umaGravacaoQueFalhaNaoSomaENaoTrancaOsProximos, mudarOsAjustesEnquantoSomaNaoPerdeNemUmaSoma, baixarOLimiteAbaixoDaContaPrendeAContaNoLimite,
    ajustarPartindoDeNadaUsaOPadrao, noDiaSeguinteAContaVoltaAZeroEAVagaVolta, aViradaDoDiaRepublicaOEstadoDoNovoDia,
    cadaVagaTomadaPublicaOEstadoNovoParaAsAbas, mudarOsAjustesTambemPublica, seAPublicacaoNoArmazenamentoFalharAVagaTomadaContinuaValendo,
    oBadgeSomaOsIdiomasLigadosEDizQuandoTodosChegaramAoLimite, oBadgeDeUmIdiomaDesligadoNaoContaEleNemOSeguraAbaixoDoLimite,
    seOArmazenamentoGuardouODiaDeOntemOContadorNasceZerado,
  ];
  let falhas = 0;
  for (const caso of casos) {
    try {
      await caso();
      console.log(`ok  ${caso.name}`);
    } catch (erro) {
      falhas++;
      console.log(`FALHOU  ${caso.name}\n${erro.stack || erro.message}`);
    }
  }
  if (falhas) process.exit(1);
  console.log('test_mineracao_do_dia.js: tudo certo');
})();
