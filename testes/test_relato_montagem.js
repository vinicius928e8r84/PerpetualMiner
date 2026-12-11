'use strict';

const assert = require('assert');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoMontagem, Atalhos } = carregarORelato();

const AGORA = Date.UTC(2026, 11, 2, 14, 5, 42, 123);
const ORIGEM = { tela: 'painel/anki/ajustes', por: 'lugar-fixo' };
const AMBIENTE = {
  versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1366, altura: 768 },
  agente: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};
const montar = (extra = {}) => RelatoMontagem.montar({ instalacao: '11111111-2222-4333-8444-555555555555', descricao: '', origem: ORIGEM, ambiente: AMBIENTE, agora: AGORA, ...extra });

const PESSOAIS = {
  chaveDoGemini: 'AIzaSyCHAVE-DO-GEMINI-0123456789',
  chaveDaOpenAI: 'sk-proj-CHAVE-DA-OPENAI-0123456789',
  email: 'ana.souza@example.com',
  frase: 'Eu nunca vou esquecer aquela noite em Lisboa',
  baralho: 'PerpetualMiner::Baralho Secreto da Ana',
  palavraDoVocabulario: 'saudade-secreta',
  perfil: 'Perfil da Ana',
  token: 'ya29.TOKEN-DE-ACESSO-0123456789',
};

const ARMAZENAMENTO_CHEIO = {
  geminiApiKey: PESSOAIS.chaveDoGemini,
  pm_chave_openai: { ultimos4: '6789', chave: PESSOAIS.chaveDaOpenAI },
  pm_user_info: { email: PESSOAIS.email, displayName: 'Ana Souza', uid: 'uid-da-ana', photoURL: `https://${PESSOAIS.email}/foto.png` },
  pm_firebase_auth: { accessToken: PESSOAIS.token },
  frases: [{ id: 1, texto: PESSOAIS.frase, contexto: { fonte: PESSOAIS.perfil } }],
  pm_anki_baralhos: [{ nome: PESSOAIS.baralho }],
  pm_anki_vocabulario: { palavras: [PESSOAIS.palavraDoVocabulario] },
  pm_auto_miner_settings: { en: { enabled: true, dailyLimit: 30 }, ru: { enabled: false, dailyLimit: 20 } },
  pm_auto_miner_daily: { date: '2026-12-02', en: { count: 7 }, ru: { count: 0 } },
  pm_auto_miner_last_event: { at: AGORA - 90000, action: 'skip', reason: 'too_short', lang: 'en', texto: PESSOAIS.frase, contexto: { titulo: PESSOAIS.perfil }, phraseId: 12 },
  pm_boas_vindas: { agoraNao: ['ia'], concluida: false, primeiroEnvio: { chegou: false, ids: [3] } },
  pm_anki_ja_conectou: true,
  ankiBridgePresets: {
    en: { deckName: PESSOAIS.baralho, nivel: 'intermediario', imageSource: '2', ttsWordTld: 'com', ttsPhraseTld: 'co.uk', ttsReserva: 'nenhuma', frente: 'lacuna', tipoProprio: { nome: PESSOAIS.perfil, mapa: { frase: PESSOAIS.perfil } } },
    ru: { deckName: PESSOAIS.baralho, ttsWordTld: PESSOAIS.email },
  },
  pm_atalho_legenda: { type: 'keyboard', code: 'KeyS', altKey: true, label: 'Alt+S' },
  pm_atalho: { type: 'mouse', button: 4, altKey: false, label: PESSOAIS.email },
};

const FONTES = {
  armazenamento: ARMAZENAMENTO_CHEIO,
  boasVindas: { passo: 'ia', nome: PESSOAIS.perfil },
  conexao: { respondeu: true, versao: '1.4.0', pareada: true, perfilEscolhido: true, outrasCopias: 1, perfil: PESSOAIS.perfil },
  envio: { etapa: 'wait_anki', terminouComo: 'em_parte', cartoes: 3, falhas: 1, codigos: ['anki_write_failed', PESSOAIS.frase], baralho: PESSOAIS.baralho },
  ia: { planoDoChatGPT: false, email: PESSOAIS.email },
  sync: { estado: 'parcial', codigo: 'quota', detalhes: PESSOAIS.email },
};

const corpo = montar({ fontes: FONTES, descricao: `Travou. Escrevi para ${PESSOAIS.email} e abri https://exemplo.com/x` });
const emTexto = JSON.stringify(corpo);
for (const [nome, valor] of Object.entries(PESSOAIS)) assert(!emTexto.includes(valor), `${nome} saiu no corpo`);
for (const proibido of ['uid-da-ana', 'Ana Souza', 'ya29', 'Lisboa', 'Secreto', 'sk-', 'AIza', 'photoURL', 'tipoProprio', 'deckName', 'phraseId']) assert(!emTexto.includes(proibido), `${proibido} saiu no corpo`);

assert.deepStrictEqual(Object.keys(corpo).sort(), ['descricao', 'formato', 'instalacao', 'privado', 'publico']);
assert.strictEqual(corpo.formato, 1);
assert.strictEqual(corpo.instalacao, '11111111-2222-4333-8444-555555555555');
assert.deepStrictEqual(corpo.privado, { mensagensDosErros: [] });
assert.strictEqual(corpo.descricao, 'Travou. Escrevi para e abri');

assert.deepStrictEqual(corpo.publico, {
  versao: '5.0.1',
  navegador: { chrome: 131, sistema: 'Windows' },
  idioma: 'pt-BR',
  janela: { largura: 1366, altura: 768 },
  tema: 'escuro',
  tela: 'painel/anki/ajustes',
  por: 'lugar-fixo',
  mineracaoAutomatica: {
    en: { ligada: true, hoje: 7, limite: 30 },
    ru: { ligada: false, hoje: 0, limite: 20 },
    ultimoEvento: { quando: '2026-12-02T14:04Z', acao: 'skip', motivo: 'too_short', idioma: 'en' },
  },
  boasVindas: { passo: 'ia', terminou: false, jaConectouAoAnki: true },
  conexao: { respondeu: true, versao: '1.4.0', pareada: true, perfilEscolhido: true, outrasCopias: 1 },
  envio: { etapa: 'wait_anki', terminouComo: 'em_parte', cartoes: 3, falhas: 1, codigos: ['anki_write_failed'] },
  ajustesDeEnvio: {
    en: { nivel: 'intermediario', imagens: 'gerada-por-ia', vozDaPalavra: 'com', vozDaFrase: 'co.uk', reserva: 'nenhuma', frente: 'lacuna' },
    ru: { nivel: 'iniciante', imagens: 'foto-real', vozDaPalavra: null, vozDaFrase: 'ru', reserva: 'openai', frente: 'frase_com_audio' },
  },
  ia: { modo: 'chave-da-openai', geminiConfigurado: true },
  conta: { entrou: true, sync: { estado: 'parcial', codigo: 'quota' } },
  atalhos: { legenda: 'Alt+S', selecao: null, reportar: 'Alt+R' },
  erros: [],
  idDoUltimoErro: undefined,
  trilha: [],
  hora: '2026-12-02T14:05Z',
}, 'a parte pública é a lista fechada, campo a campo');

const vazio = montar();
assert.strictEqual(vazio.descricao, '', 'a descrição vazia sai vazia');
assert.deepStrictEqual(vazio.publico.atalhos, { legenda: Atalhos.ATALHOS_PADRAO.legenda.label, selecao: null, reportar: 'Alt+R' }, 'sem nada gravado vale o atalho padrão');
assert.strictEqual(montar({ fontes: { armazenamento: { pm_atalho_reportar: { type: 'keyboard', code: 'KeyB', ctrlKey: true, label: 'Ctrl+B' } } } }).publico.atalhos.reportar, 'Ctrl+B', 'o atalho do Reportar gravado vai como foi gravado');
assert.strictEqual(montar({ origem: { tela: 'painel/frases', por: 'atalho' } }).publico.por, 'atalho', 'o relato aberto pelo atalho diz atalho');
assert.strictEqual(vazio.publico.ia.modo, 'nenhum');
assert.strictEqual(vazio.publico.envio, null);
assert.strictEqual(vazio.publico.mineracaoAutomatica.ultimoEvento, null);
assert.strictEqual(montar({ fontes: { armazenamento: { pm_atalho_legenda: null } } }).publico.atalhos.legenda, null, 'o atalho apagado vai como apagado');

assert.strictEqual(montar({ origem: { tela: 'https://exemplo.com/pagina', por: 'qualquer' } }).publico.tela, 'outra', 'uma tela fora da lista vira outra');
assert.strictEqual(montar({ origem: { tela: 'painel/frases', por: 'qualquer' } }).publico.por, null);
assert.strictEqual(montar({ origem: { ...ORIGEM, codigo: 'MIN-03' } }).publico.codigo, 'MIN-03');
assert.strictEqual('codigo' in montar({ origem: { ...ORIGEM, codigo: 'Frase minerada: texto' } }).publico, false, 'só um código da Voz vira código');
assert.strictEqual(montar({ fontes: { ia: { planoDoChatGPT: true } } }).publico.ia.modo, 'plano-do-chatgpt');
assert.strictEqual(montar({ fontes: { ia: { planoDoChatGPT: null } } }).publico.ia.modo, null, 'sem saber se o plano está em uso, o modo vai como desconhecido e não como um valor errado');
assert.strictEqual(montar({ ambiente: { ...AMBIENTE, agente: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/99.0.1 Safari/537.36 ana@example.com' } }).publico.navegador.sistema, 'Linux');
assert.strictEqual(montar({ ambiente: { ...AMBIENTE, idioma: 'ana@example.com', versao: 'a@b' } }).publico.idioma, null);

for (const tela of RelatoMontagem.AREAS) assert.strictEqual(montar({ origem: { tela, por: 'lugar-fixo' } }).publico.tela, tela);
assert(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO.every(chave => !['frases', 'pm_user_info_completo', 'pm_firebase_auth', 'pm_anki_baralhos', 'pm_anki_vocabulario'].includes(chave)), 'o que nunca se lê não está na lista de leitura');

const CAPTURA = `data:image/jpeg;base64,${Buffer.alloc(3000, 9).toString('base64')}`;
const comCaptura = montar({ captura: CAPTURA });
assert.strictEqual(comCaptura.privado.captura, CAPTURA, 'a captura da tela vai na parte privada');
assert(!JSON.stringify(comCaptura.publico).includes('base64'), 'a captura nunca vai na parte pública');
for (const estranha of [
  `data:image/png;base64,${Buffer.alloc(30, 1).toString('base64')}`,
  'https://exemplo.com/tela.jpg',
  'data:image/jpeg;base64,não é base64',
  `data:image/jpeg;base64,${Buffer.alloc(2 * 1024 * 1024 + 3, 1).toString('base64')}`,
  { dados: CAPTURA },
]) {
  assert.strictEqual('captura' in montar({ captura: estranha }).privado, false, 'só um JPEG em data URL dentro do teto do Worker vira captura');
}
assert.strictEqual('captura' in vazio.privado, false, 'sem captura, o privado não a cita');

const comFalhaNaTrilha = montar({ fontes: { log: { erros: [], trilha: [{ tipo: 'acao', codigo: 'CAPTURAR_TELA falhou', quando: AGORA - 2000 }] } } });
assert.deepStrictEqual(comFalhaNaTrilha.publico.trilha, [{ ha: 2, tipo: 'acao', codigo: 'CAPTURAR_TELA', resultado: 'falhou' }], 'a captura que falhou aparece na trilha');

console.log('ok: o relato leva só a lista fechada e nada do que é pessoal');
