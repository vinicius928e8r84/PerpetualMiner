'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FONTE = fs.readFileSync(path.join(__dirname, '..', 'lib', 'ajustes-de-envio.js'), 'utf8');
const CHAVE = 'ankiBridgePresets';
const plano = valor => (valor === undefined ? undefined : JSON.parse(JSON.stringify(valor)));
const igual = (obtido, esperado, mensagem) => assert.deepStrictEqual(plano(obtido), esperado, mensagem);

function carregar(gravado) {
  const disco = gravado ? { [CHAVE]: gravado } : {};
  const mundo = { disco, gravacoes: 0, ouvintes: [], falhaAoLer: null, falhaAoGravar: null, semDados: false };
  const runtime = {};
  const comErro = (mensagem, fazer) => {
    runtime.lastError = mensagem ? { message: mensagem } : undefined;
    fazer();
    runtime.lastError = undefined;
  };
  const contexto = vm.createContext({
    chrome: {
      runtime,
      storage: {
        local: {
          get(padroes, responder) {
            const dados = Object.fromEntries(Object.entries(padroes).map(([chave, padrao]) => [chave, chave in disco ? plano(disco[chave]) : padrao]));
            setTimeout(() => comErro(mundo.falhaAoLer, () => responder(mundo.semDados ? undefined : dados)), 1);
          },
          set(valores, responder) {
            setTimeout(() => {
              if (!mundo.falhaAoGravar) {
                Object.assign(disco, plano(valores));
                mundo.gravacoes++;
              }
              comErro(mundo.falhaAoGravar, responder);
            }, 1);
          },
        },
        onChanged: { addListener: ouvinte => mundo.ouvintes.push(ouvinte) },
      },
    },
  });
  contexto.globalThis = contexto;
  vm.runInContext(FONTE, contexto);
  mundo.Ajustes = contexto.PerpetualMiner.AjustesDeEnvio;
  return mundo;
}

function asListasQueATelaOferece() {
  const { Ajustes } = carregar();
  igual(Ajustes.PARTES_OBRIGATORIAS, ['frase', 'resposta']);
  igual(Ajustes.PADRAO, {
    en: { deckName: 'PerpetualMiner::Inglês', imageSource: '1', ttsWordTld: 'com', ttsPhraseTld: 'co.uk', ttsReserva: 'openai', nivel: 'iniciante', frente: 'frase_com_audio' },
    ru: { deckName: 'PerpetualMiner::Russo', imageSource: '1', ttsWordTld: 'ru', ttsPhraseTld: 'ru', ttsReserva: 'openai', nivel: 'iniciante', frente: 'frase_com_audio' },
  });
  assert.strictEqual(Ajustes.frenteDisponivel('producao', 'iniciante'), true);
  assert.strictEqual(Ajustes.frenteDisponivel('producao', 'avancado'), false);
  assert.strictEqual(Ajustes.frenteDisponivel('lacuna', 'avancado'), true);
  assert.strictEqual(Ajustes.tipoProprioValido, undefined);
  const semMapa = Ajustes.normalizar({ en: { tipoProprio: { nome: 'Meu', mapa: 'frase' } } });
  assert.ok(!semMapa.en.tipoProprio);
  assert.ok(!Ajustes.normalizar({ en: { tipoProprio: { nome: 'Meu', mapa: null } } }).en.tipoProprio, 'um mapa nulo gravado não quebra a leitura');
}

async function lerESalvar() {
  const mundo = carregar({ en: { deckName: 'Meu', versao: 2 } });
  const { Ajustes } = mundo;
  assert.strictEqual(Ajustes.atual().en.deckName, 'PerpetualMiner::Inglês');
  assert.strictEqual((await Ajustes.ler()).en.deckName, 'Meu');
  assert.strictEqual(Ajustes.atual().en.deckName, 'Meu');

  await assert.rejects(Ajustes.salvar('de', {}, 0), { message: 'Idioma fora dos Ajustes de envio: de' });

  const salvo = await Ajustes.salvar('en', { deckName: 'Novo' }, 2);
  assert.strictEqual(salvo.ok, true);
  igual([salvo.ajustes.en.deckName, salvo.ajustes.en.versao], ['Novo', 3]);
  assert.strictEqual(mundo.disco[CHAVE].en.deckName, 'Novo', 'só responde depois de gravar');
  assert.strictEqual(Ajustes.atual().en.deckName, 'Novo');

  mundo.disco[CHAVE].en = { deckName: 'De outra aba', versao: 9 };
  const atrasado = await Ajustes.salvar('en', { deckName: 'Velho' }, 3);
  igual([atrasado.ok, atrasado.motivo, atrasado.ajustes.en.deckName], [false, 'desatualizada', 'De outra aba']);
  assert.strictEqual(Ajustes.atual().en.deckName, 'De outra aba');
  assert.strictEqual(mundo.disco[CHAVE].en.deckName, 'De outra aba');
}

async function falhaDoStorageNaoPassaCalada() {
  const mundo = carregar({ en: { deckName: 'Meu' } });
  mundo.falhaAoLer = 'leitura negada';
  await assert.rejects(mundo.Ajustes.ler(), { message: 'leitura negada' });
  mundo.falhaAoLer = null;
  mundo.semDados = true;
  await assert.rejects(mundo.Ajustes.ler(), { message: 'storage_read_failed' });
  mundo.semDados = false;
  mundo.falhaAoGravar = 'cota cheia';
  await assert.rejects(mundo.Ajustes.salvar('en', { deckName: 'Outro' }, 0), { message: 'cota cheia' });
  assert.strictEqual(mundo.Ajustes.atual().en.deckName, 'PerpetualMiner::Inglês', 'o que não foi gravado não vira o atual');
}

async function quemAcompanhaRecebeOAtualECadaMudanca() {
  const mundo = carregar({ en: { deckName: 'Meu' } });
  const vistos = [];
  const lidos = await mundo.Ajustes.acompanhar(ajustes => vistos.push(ajustes.en.deckName));
  assert.strictEqual(lidos.en.deckName, 'Meu');
  const [avisar] = mundo.ouvintes;
  avisar({ [CHAVE]: { newValue: { en: { deckName: 'Sync' } } } }, 'sync');
  avisar({ outra: { newValue: 1 } }, 'local');
  avisar({ [CHAVE]: { newValue: { en: { deckName: 'Outro' } } } }, 'local');
  igual(vistos, ['Meu', 'Outro']);
  assert.strictEqual(mundo.Ajustes.atual().en.deckName, 'Outro');
}

async function oPadraoAntigoSoEhTrocadoSeNaoExisteNoAnki() {
  const mundo = carregar({ en: { deckName: 'CIMV' }, ru: { deckName: 'RUSSIAN' } });
  igual(await mundo.Ajustes.trocarOPadraoAntigo(['russian']), ['en']);
  igual([mundo.disco[CHAVE].en.deckName, mundo.disco[CHAVE].ru.deckName], ['PerpetualMiner::Inglês', 'RUSSIAN']);
}

function oQueVaiNoEnvio() {
  const { Ajustes } = carregar();
  const padrao = { ...Ajustes.PADRAO.en };
  igual(Ajustes.vozENivel(padrao), { tts: { wordTld: 'com', phraseTld: 'co.uk' } });
  const tipoProprio = { nome: 'Meu', mapa: { frase: 'F' } };
  igual(Ajustes.vozENivel({ ...padrao, nivel: 'avancado', ttsReserva: 'nenhuma', tipoProprio }),
    { tts: { wordTld: 'com', phraseTld: 'co.uk', reserva: [] }, nivel: 'avancado', tipoProprio });
  igual(Ajustes.vozENivel({ ...padrao, ttsReserva: 'piper' }).tts.reserva, ['piper']);
}

function osNomesDosBaralhos() {
  const { Ajustes } = carregar();
  assert.strictEqual(Ajustes.baralhoPadrao('ru'), 'PerpetualMiner::Russo');
  assert.strictEqual(Ajustes.baralhoPadrao('de'), '');
  assert.strictEqual(Ajustes.nomeDoBaralho(' Inglês :: Séries ::'), 'Inglês › Séries');
  assert.strictEqual(Ajustes.nomeDoBaralho(undefined), '');
}

// Promessa que nunca resolve encerra o Node com código 0: sem isto o teste passaria calado.
let terminou = false;
process.on('exit', () => {
  if (terminou) return;
  console.error('o teste parou no meio: uma promessa nunca resolveu');
  process.exitCode = 1;
});

(async () => {
  asListasQueATelaOferece();
  await lerESalvar();
  await falhaDoStorageNaoPassaCalada();
  await quemAcompanhaRecebeOAtualECadaMudanca();
  await oPadraoAntigoSoEhTrocadoSeNaoExisteNoAnki();
  oQueVaiNoEnvio();
  osNomesDosBaralhos();
  terminou = true;
  console.log('test_ajustes_de_envio_gravacao_e_envio: ok');
})().catch(falha => {
  console.error(falha);
  process.exit(1);
});
