// PROTÓTIPO DESCARTÁVEL (#1051). O estado do protótipo e as peças que as três variantes repartem.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { RITMO_RAPIDO, CAMINHO, NIVEL_DA_RESPOSTA } = PM.Simulado;

  const SISTEMA_DESTE_NAVEGADOR = /Win/i.test(raiz.navigator?.platform || '') ? 'windows' : 'mac';

  // `variante` escolhe o desenho da tela; `anki`, `lugar` e `uau` são as opções que ela junta (ver VARIANTES).
  const estado = {
    variante: 'A', anki: 'antes', lugar: 'aba', uau: 'monta', passo: 'ia', rapido: false, animar: true,
    lado: 'frente', nota: null, erros: 0, cartaoPronto: false, virando: false, resposta: null,
    so: SISTEMA_DESTE_NAVEGADOR, temAnki: 'nao', fase: 'convite',
  };

  const MARCA = '<img class="veio-marca" src="veio/icones/icone.svg" alt="PerpetualMiner">';
  const ATALHO = '<kbd class="veio-kbd">Alt</kbd> + <kbd class="veio-kbd">S</kbd>';

  const caminho = () => CAMINHO[estado.anki];
  const jaPassouPor = (passo) => caminho().indexOf(estado.passo) >= caminho().indexOf(passo);
  const oAnkiEstaLigado = () => (estado.passo === 'anki' ? estado.fase === 'ligado' : jaPassouPor('anki'));
  const ONDE_OS_DOIS_FALAM = { depois: 'painel' };
  const lugarDeAgora = () => (estado.lugar === 'dois' ? ONDE_OS_DOIS_FALAM[estado.passo] || 'aba' : estado.lugar);

  const segundos = (s) => Number((s * (estado.rapido ? RITMO_RAPIDO : 1)).toFixed(2));
  const quando = (s) => `style="--quando:${estado.animar ? segundos(s) : 0}s"`;

  const daIA = (html) => `<div class="fala fala--ia">${MARCA}<div class="fala__balao">${html}</div></div>`;
  const daPessoa = (html) => `<div class="fala fala--pessoa"><div class="fala__balao">${html}</div></div>`;
  const botaoDeSeguir = (rotulo, passo) => `<div class="acoes"><button type="button" class="veio-botao veio-botao--primario" data-ir="${passo}">${rotulo}</button></div>`;
  const suposicao = ([oQue, deOnde]) => `<span class="suposicao"><b>${oQue}</b> ${deOnde}</span>`;
  const suposicoes = (lista) => `<span class="suposicoes">${lista.map(suposicao).join('')}</span>`;
  const doPrototipo = (html) => `<span class="do-prototipo">${html}</span>`;

  // O que a IA supôs sem perguntar, para a pessoa conferir no fim.
  const oQueSupus = () => [
    ['Idioma do cartão: inglês', 'pela legenda'],
    ['Tradução: português', 'pelo seu navegador'],
    ['Baralho: Inglês', 'criado ao mandar ao Anki'],
    [`Atalho: ${ATALHO}`, 'o de fábrica'],
    [`Nível: ${NIVEL_DA_RESPOSTA[estado.resposta || 'bom']}`, estado.resposta ? 'pela sua resposta' : 'para começar'],
  ];
  const MUDAR_EM_CONFIGURACOES = '<button type="button" class="veio-botao veio-botao--link" data-fora="Fora deste protótipo: aqui abre Configurações.">Mudar em Configurações</button>';

  PM.Pecas = {
    estado, MARCA, ATALHO, jaPassouPor, oAnkiEstaLigado, lugarDeAgora, segundos, quando,
    daIA, daPessoa, botaoDeSeguir, suposicoes, doPrototipo, oQueSupus, MUDAR_EM_CONFIGURACOES,
  };
})(globalThis);
