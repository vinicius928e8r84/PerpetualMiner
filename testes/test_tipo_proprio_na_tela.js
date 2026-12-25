'use strict';

const assert = require('assert');
const { prepararAPagina, esperar } = require('./painel_de_mentira.js');
const { desenho } = require('./apoio-do-desenho.js');

const { documento, raiz } = prepararAPagina();
require('../lib/idioma.js');
require('../lib/ajustes-de-envio.js');

const { textoDaVoz } = raiz;
const mundo = { respostas: [], pedidos: [], previas: [], montagens: [] };
raiz.PedidoAoAnki = { tiposDeNota: () => 'tiposDeNota' };
raiz.ConversaComOAnki = {
  pedir: async (pedido, { formato }) => {
    mundo.pedidos.push(pedido);
    const resposta = mundo.respostas.shift();
    return resposta.ok && !formato(resposta.dados) ? { ok: false, motivo: 'invalida' } : resposta;
  },
};
raiz.PreviaDoCartao = {
  montar: opcoes => {
    mundo.montagens.push(opcoes);
    const no = documento.createElement('section');
    no.className = 'previa';
    return { no, mostrar: (nivel, tipoProprio) => mundo.previas.push({ nivel, tipoProprio }) };
  },
};
require('../painel/painel-anki-tipo-proprio.js');

const BASICO = { name: 'Básico', fields: ['Frente', 'Verso', 'Som'] };
const CURTO = { name: 'Curto', fields: ['Só'] };
const comTipos = tipos => ({ ok: true, dados: { noteTypes: tipos } });

async function abrir({ rascunho = {}, respostas = [comTipos([BASICO, CURTO])], nivel = 'iniciante' } = {}) {
  Object.assign(mundo, { respostas: [...respostas], pedidos: [], previas: [], montagens: [] });
  documento.body.replaceChildren();
  documento.activeElement = documento.body;
  const mudancas = [];
  const eventos = [];
  const tela = { rascunho, mudancas, eventos, nivel };
  tela.componente = raiz.TipoProprioDoCartao.montar({ lang: 'en', rascunho, nivelAtual: () => tela.nivel, aoMudar: () => mudancas.push(JSON.parse(JSON.stringify(rascunho))) });
  tela.no = tela.componente.no;
  tela.no.dispatchEvent = evento => eventos.push(`${evento.type}:${evento.bubbles}`);
  documento.body.append(tela.no);
  await esperar();
  return tela;
}

const porId = id => documento.getElementById(`ajustes-proprio-en-${id}`);
const clicar = async id => { porId(id).disparar('click'); await esperar(); };
const escolher = async (id, valor) => { const campo = porId(id); campo.value = valor; campo.disparar('change'); await esperar(); };
const textos = (tela, seletor) => tela.no.querySelectorAll(seletor).map(no => no.textContent);

async function fechadoSoMostraOBotaoDeAbrir() {
  const tela = await abrir();
  assert.deepStrictEqual(desenho(tela.no), [
    'div.ajustes-campo',
    `  button#ajustes-proprio-en-abrir.veio-botao.veio-botao--secundario type=button @aria-controls=ajustes-proprio-en-painel`,
    `    "${textoDaVoz('BRG-45.titulo')}"`,
    '  div#ajustes-proprio-en-painel.ajustes-proprio hidden @aria-labelledby=ajustes-proprio-en-titulo @role=group',
  ]);
  assert.deepStrictEqual(mundo.pedidos, []);
  assert.deepStrictEqual(mundo.montagens, [{ prefixo: 'ajustes-proprio', lang: 'en' }]);
  tela.componente.mostrarNivel();
  assert.strictEqual(porId('painel').childNodes.length, 0);
}

const cabecaDoPainel = [
  `  span#ajustes-proprio-en-titulo.ajustes-campo__rotulo`,
  `    "${textoDaVoz('BRG-45.titulo')}"`,
  '  span.ajustes-campo__ajuda',
  `    "${textoDaVoz('BRG-45.ajuda')}"`,
];
const doPainel = () => desenho(porId('painel')).slice(1);

async function abrirLeOsTiposEPedeAEscolha() {
  const tela = await abrir();
  porId('abrir').disparar('click');
  assert.deepStrictEqual(doPainel(), [...cabecaDoPainel, '  p.ajustes-campo__ajuda', `    "${textoDaVoz('BRG-45.carregando')}"`]);
  assert.strictEqual(porId('abrir').hidden, true);
  assert.strictEqual(porId('painel').hidden, false);
  await esperar();
  assert.deepStrictEqual(mundo.pedidos, ['tiposDeNota']);
  assert.deepStrictEqual(doPainel(), [
    ...cabecaDoPainel,
    '  div.ajustes-proprio__campo',
    '    label.ajustes-campo__ajuda htmlFor=ajustes-proprio-en-tipo',
    `      "${textoDaVoz('BRG-45.tipo')}"`,
    '    span.veio-select',
    '      select#ajustes-proprio-en-tipo.veio-campo',
    '        option',
    `          "${textoDaVoz('BRG-45.escolherTipo')}"`,
    '        option value=Básico',
    '          "Básico"',
    '        option value=Curto',
    '          "Curto"',
    '  div.ajustes-acoes',
    '    button#ajustes-proprio-en-continuar.veio-botao.veio-botao--primario type=button disabled',
    `      "${textoDaVoz('BRG-45.continuar')}"`,
    '    button#ajustes-proprio-en-pronto.veio-botao.veio-botao--link type=button',
    `      "${textoDaVoz('BRG-45.usarOPronto')}"`,
  ]);
  assert.strictEqual(porId('tipo').value, '');
  assert.strictEqual(tela.mudancas.length, 0);
}

async function escolherOTipoSugereOsDoisPrimeirosCamposEMostraAPrevia() {
  const tela = await abrir();
  await clicar('abrir');
  await escolher('tipo', 'Básico');
  assert.deepStrictEqual(desenho(porId('frase').parentElement.parentElement), [
    'div.ajustes-proprio__campo',
    '  label.ajustes-campo__ajuda htmlFor=ajustes-proprio-en-frase',
    `    "${textoDaVoz('BRG-45.frase')}"`,
    '  span.veio-select',
    '    select#ajustes-proprio-en-frase.veio-campo value=Frente',
    '      option',
    `        "${textoDaVoz('BRG-45.escolherCampo')}"`,
    '      option value=Frente',
    '        "Frente"',
    '      option value=Verso',
    '        "Verso"',
    '      option value=Som',
    '        "Som"',
  ]);
  const PARTES = ['frase', 'audio_da_frase', 'resposta', 'palavra', 'audio_da_palavra', 'imagem'];
  const VOZES = ['frase', 'audioDaFrase', 'resposta', 'palavra', 'audioDaPalavra', 'imagem'];
  assert.deepStrictEqual(PARTES.map(parte => porId(parte).value), ['Frente', '', 'Verso', '', '', '']);
  assert.deepStrictEqual(PARTES.map(parte => porId(parte).parentElement.parentElement.children[0].textContent), VOZES.map(voz => textoDaVoz(`BRG-45.${voz}`)));
  assert.deepStrictEqual(PARTES.map(parte => porId(parte).children[0].textContent),
    ['escolherCampo', 'naoUsar', 'escolherCampo', 'naoUsar', 'naoUsar', 'naoUsar'].map(voz => textoDaVoz(`BRG-45.${voz}`)));
  assert.strictEqual(porId('frase').children[0].value, '');
  assert.strictEqual(tela.no.querySelectorAll('.previa').length, 1);
  assert.strictEqual(porId('continuar').disabled, false);
  assert.deepStrictEqual(mundo.previas, [{ nivel: 'iniciante', tipoProprio: { nome: 'Básico', mapa: { frase: 'Frente', resposta: 'Verso' } } }]);

  tela.componente.mostrarNivel();
  assert.strictEqual(mundo.previas.length, 1, 'o mesmo pedido não repete a prévia');
  tela.nivel = 'avancado';
  tela.componente.mostrarNivel();
  assert.deepStrictEqual(mundo.previas[1], { nivel: 'avancado', tipoProprio: { nome: 'Básico', mapa: { frase: 'Frente', resposta: 'Verso' } } });
}

async function semFraseERespostaDistintasPedeOsCamposEDesligaContinuar() {
  const tela = await abrir();
  await clicar('abrir');
  await escolher('tipo', 'Básico');
  for (const [parte, valor] of [['resposta', ''], ['resposta', 'Frente']]) {
    await escolher(parte, valor);
    assert.strictEqual(porId('continuar').disabled, true);
    assert.deepStrictEqual(textos(tela, '.veio-aviso__texto'), [textoDaVoz('BRG-45.escolhaOsCampos')]);
    assert.strictEqual(tela.no.querySelector('.veio-aviso').className, 'veio-aviso veio-aviso--info');
    assert.deepStrictEqual(textos(tela, '.veio-aviso button'), []);
    assert.strictEqual(tela.no.querySelector('.previa'), null);
    const antes = mundo.previas.length;
    tela.nivel = 'avancado';
    tela.componente.mostrarNivel();
    assert.strictEqual(mundo.previas.length, antes);
  }
  await escolher('resposta', 'Som');
  await escolher('frase', '');
  assert.strictEqual(porId('continuar').disabled, true);
  await escolher('frase', 'Verso');
  await escolher('imagem', 'Som');
  await escolher('palavra', 'Frente');
  await escolher('palavra', '');
  await clicar('continuar');
  assert.deepStrictEqual(tela.rascunho.tipoProprio, { nome: 'Básico', mapa: { frase: 'Verso', resposta: 'Som', imagem: 'Som' } });
  assert.deepStrictEqual(tela.mudancas, [{ tipoProprio: tela.rascunho.tipoProprio }]);
  assert.deepStrictEqual(tela.eventos, ['change:true']);
  assert.deepStrictEqual(textos(tela, '.ajustes-proprio__usando'), [textoDaVoz('BRG-45.usando', { tipo: 'Básico' })]);
  assert.strictEqual(tela.no.querySelector('.ajustes-proprio__usando').className, 'ajustes-campo__ajuda ajustes-proprio__usando');

  await escolher('imagem', '');
  assert.deepStrictEqual(tela.rascunho.tipoProprio.mapa.imagem, 'Som', 'o confirmado é uma cópia');
  assert.strictEqual(tela.mudancas.length, 1);
}

async function umTipoComUmCampoSoOfereceOCartaoPronto() {
  const tela = await abrir();
  await clicar('abrir');
  await escolher('tipo', 'Curto');
  assert.strictEqual(porId('frase').value, 'Só');
  assert.strictEqual(porId('resposta').value, '');
  assert.strictEqual(tela.no.querySelector('.veio-aviso').className, 'veio-aviso');
  assert.deepStrictEqual(textos(tela, '.veio-aviso__texto'), [textoDaVoz('BRG-45.faltaCampo')]);
  assert.deepStrictEqual(textos(tela, '.veio-aviso button'), [textoDaVoz('BRG-45.usarOPronto')]);
  assert.strictEqual(porId('continuar').disabled, true);
  tela.no.querySelector('.veio-aviso button').disparar('click');
  assert.strictEqual(porId('painel').hidden, true);
  assert.strictEqual(porId('painel').childNodes.length, 0);
  assert.strictEqual(porId('abrir').hidden, false);
  assert.deepStrictEqual(tela.eventos, ['change:true']);
}

async function escolherNenhumTipoLimpaOMapa() {
  await abrir();
  await clicar('abrir');
  await escolher('tipo', 'Básico');
  await escolher('tipo', '');
  assert.strictEqual(porId('frase'), null);
  assert.strictEqual(porId('tipo').value, '');
  assert.strictEqual(porId('continuar').disabled, true);
}

async function usarOProntoApagaOTipoEGuardaALeitura() {
  const rascunho = { tipoProprio: { nome: 'Básico', mapa: { frase: 'Verso', resposta: 'Frente' } }, outro: 1 };
  const tela = await abrir({ rascunho });
  assert.strictEqual(porId('painel').hidden, false, 'com tipo guardado, abre sozinho');
  assert.strictEqual(porId('tipo').value, 'Básico');
  assert.strictEqual(porId('frase').value, 'Verso');
  assert.strictEqual(porId('resposta').value, 'Frente');
  await clicar('pronto');
  assert.deepStrictEqual(rascunho, { outro: 1 });
  assert.deepStrictEqual(tela.mudancas, [{ outro: 1 }]);
  assert.strictEqual(porId('painel').hidden, true);
  await clicar('abrir');
  assert.strictEqual(mundo.pedidos.length, 1, 'a leitura pronta não é refeita');
  assert.strictEqual(porId('tipo').value, '');
  await escolher('tipo', 'Básico');
  assert.strictEqual(porId('frase').value, 'Frente', 'o mapa antigo não volta');
  assert.deepStrictEqual(textos(tela, '.ajustes-proprio__usando'), []);
}

async function mexerNoMapaConfirmadoNaoMudaORascunho() {
  const rascunho = { tipoProprio: { nome: 'Básico', mapa: { frase: 'Verso', resposta: 'Frente' } } };
  await abrir({ rascunho });
  await escolher('imagem', 'Som');
  assert.deepStrictEqual(rascunho.tipoProprio.mapa, { frase: 'Verso', resposta: 'Frente' });
}

async function cadaFalhaDaLeituraDizOMotivo() {
  const casos = [
    ['sem_resposta', 'semConexao', true],
    ['anki_ocupado', 'semConexao', true],
    ['antiga', 'antiga', false],
    ['recusado', 'falhou', true],
  ];
  for (const [motivo, voz, tentaDeNovo] of casos) {
    const tela = await abrir({ respostas: [{ ok: false, motivo }, comTipos([])] });
    await clicar('abrir');
    assert.deepStrictEqual(textos(tela, '.veio-aviso__texto'), [textoDaVoz(`BRG-45.${voz}`)], motivo);
    assert.strictEqual(tela.no.querySelector('.veio-aviso').className, 'veio-aviso veio-aviso--info', motivo);
    assert.deepStrictEqual(textos(tela, '.veio-aviso button'), tentaDeNovo ? [textoDaVoz('BRG-45.tentarDeNovo')] : [], motivo);
    assert.strictEqual(porId('tipo'), null, motivo);
    if (!tentaDeNovo) continue;
    tela.no.querySelector('.veio-aviso button').disparar('click');
    await esperar();
    assert.strictEqual(mundo.pedidos.length, 2, motivo);
    assert.deepStrictEqual(doPainel(), [...cabecaDoPainel, '  p.ajustes-campo__ajuda', `    "${textoDaVoz('BRG-45.semTipos')}"`], motivo);
  }
}

async function respostaSemAListaEFalha() {
  const tela = await abrir({ respostas: [{ ok: true, dados: {} }] });
  await clicar('abrir');
  assert.deepStrictEqual(textos(tela, '.veio-aviso__texto'), [textoDaVoz('BRG-45.falhou')]);
}

async function oFocoVoltaAoMesmoCampoSemSairParaForaDoPainel() {
  await abrir();
  await clicar('abrir');
  porId('tipo').focus();
  const antes = porId('tipo');
  await escolher('tipo', 'Básico');
  assert.notStrictEqual(porId('tipo'), antes);
  assert.strictEqual(documento.activeElement, porId('tipo'));

  const fora = documento.createElement('input');
  fora.id = 'fora';
  documento.body.append(fora);
  fora.focus();
  let focos = 0;
  fora.focus = () => { focos++; };
  await escolher('imagem', 'Som');
  assert.strictEqual(focos, 0, 'o foco de fora do painel não é reposto');
}

process.exitCode = 1;
(async () => {
  await fechadoSoMostraOBotaoDeAbrir();
  await abrirLeOsTiposEPedeAEscolha();
  await escolherOTipoSugereOsDoisPrimeirosCamposEMostraAPrevia();
  await semFraseERespostaDistintasPedeOsCamposEDesligaContinuar();
  await umTipoComUmCampoSoOfereceOCartaoPronto();
  await escolherNenhumTipoLimpaOMapa();
  await usarOProntoApagaOTipoEGuardaALeitura();
  await mexerNoMapaConfirmadoNaoMudaORascunho();
  await cadaFalhaDaLeituraDizOMotivo();
  await respostaSemAListaEFalha();
  await oFocoVoltaAoMesmoCampoSemSairParaForaDoPainel();
  process.exitCode = 0;
  console.log('tipo próprio na tela tests passed');
})().catch(erro => { console.error(erro); process.exit(1); });
