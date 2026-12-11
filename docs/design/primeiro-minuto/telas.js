// PROTÓTIPO DESCARTÁVEL (#1051). As telas: o que a pessoa veria em cada passo, com as respostas simuladas.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { CARTAO, NIVEL_DA_RESPOSTA, MONTAGEM } = PM.Simulado;
  const { cenaDoVideo } = PM.Desenhos;
  const { estado, MARCA, ATALHO, jaPassouPor, oAnkiEstaLigado, lugarDeAgora, quando, daIA, botaoDeSeguir, suposicoes } = PM.Pecas;
  const { fioDoCartao, FRASE } = PM.TelaDoCartao;
  const { fioDoAnki, conviteDoAnki, janelaDoSistema } = PM.TelaDoAnki;

  const nivelDeAgora = () => NIVEL_DA_RESPOSTA[estado.resposta || 'bom'];

  function convite() {
    return `${daIA(`Abra um vídeo com legenda e, quando gostar de uma frase, aperte ${ATALHO}. O resto é comigo.`)}
      <div class="acoes"><button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="video">Aceitar e abrir um vídeo de exemplo</button></div>
      <small class="aceite">Ao aceitar, a frase que você escolher vai para a IA do PerpetualMiner. <u>Saiba mais</u></small>`;
  }

  // ── a conversa de cada passo ─────────────────────────────────────
  const OLA = 'Oi! Eu faço cartões de estudo com as frases dos vídeos que você vê.';
  const COMECO = {
    antes: () => daIA(`${OLA} Não precisa configurar nada.`) + convite(),
    depois: () => daIA(OLA) + conviteDoAnki(),
  };

  const DEPOIS_DE_LIGAR = {
    antes: () => botaoDeSeguir('Continuar o vídeo', 'depois'),
    depois: () => convite(),
  };

  function fioDoDepois() {
    const supus = suposicoes([
      ['Idioma do cartão: inglês', 'pela legenda'],
      ['Tradução: português', 'pelo seu navegador'],
      ['Baralho: Inglês', 'criado ao mandar ao Anki'],
      [`Atalho: ${ATALHO}`, 'o de fábrica'],
      [`Nível: ${nivelDeAgora()}`, estado.resposta ? 'pela sua resposta' : 'para começar'],
    ]);
    return `${daIA(`Pronto. Daqui em diante é só ${ATALHO} na frase: o cartão vai direto para o Anki.`)}
      ${daIA('O resto eu peço na hora em que fizer falta. A Conta, por exemplo, só quando você quiser as suas frases em outro computador.')}
      ${daIA(`O que eu supus até aqui: ${supus} <button type="button" class="veio-botao veio-botao--link" data-fora="Fora deste protótipo: aqui abre Configurações.">Mudar em Configurações</button>`)}`;
  }

  // ── onde a IA fala: a aba da instalação ou o Painel ──────────────
  const TAMBEM_NO_PAINEL = { aba: '', painel: '', dois: '<span class="pagina-ia__tambem">Esta conversa também fica no Painel</span>' };

  function paginaDaIA(fio) {
    return `<div class="pagina-ia">
      <header class="pagina-ia__topo">${MARCA}<b>PerpetualMiner</b>${TAMBEM_NO_PAINEL[estado.lugar]}</header>
      <div class="fio" data-fio>${fio}</div>
    </div>`;
  }

  const quandoOSeloChega = () => (estado.passo === 'cartao' ? quando(MONTAGEM.pronto) : '');

  function frasesDoPainel() {
    if (!jaPassouPor('cartao')) return '<p class="painel__vazio">Suas frases aparecem aqui.</p>';
    const selo = oAnkiEstaLigado()
      ? '<span class="veio-selo veio-selo--ok">Enviada ao Anki</span>'
      : '<span class="veio-selo">Falta o Anki</span>';
    return `<div class="painel__frase"><p>${CARTAO.frase[0]}<span class="veio-palavra">${CARTAO.frase[1]}</span>${CARTAO.frase[2]}</p>
      <span class="chega" ${quandoOSeloChega()}>${selo}</span></div>`;
  }

  function painelComAIA(fio) {
    return `<div class="painel">
      <nav class="painel__nav" aria-label="Navegação do painel">
        ${MARCA}
        <span aria-current="page">Frases</span><span>Conexão com o Anki</span><span>Configurações</span>
      </nav>
      <section class="painel__frases"><h2>Frases</h2>${frasesDoPainel()}</section>
      <aside class="painel__ia">
        <h2>${MARCA}IA do PerpetualMiner</h2>
        <div class="fio" data-fio>${fio}</div>
      </aside>
    </div>`;
  }

  const MOLDURA_DO_LUGAR = { aba: paginaDaIA, painel: painelComAIA };
  const noLugarDaIA = (fio) => MOLDURA_DO_LUGAR[lugarDeAgora()](fio);

  // ── a janela do navegador ────────────────────────────────────────
  const ABA_DO_LUGAR = {
    aba: { rotulo: 'PerpetualMiner', endereco: 'PerpetualMiner › instalado' },
    painel: { rotulo: 'PerpetualMiner · Painel', endereco: 'PerpetualMiner › Painel' },
  };
  const ABA_DA_LOJA = { rotulo: 'Chrome Web Store', endereco: 'chromewebstore.google.com › perpetualminer', ativa: true };
  const ABA_DO_VIDEO = { endereco: 'video-de-exemplo.example/watch' };

  function abasAbertas() {
    if (estado.passo === 'loja') return [ABA_DA_LOJA];
    const noVideo = estado.passo === 'video';
    const abas = [{ ...ABA_DO_LUGAR[lugarDeAgora()], ativa: !noVideo }];
    if (jaPassouPor('video')) abas.push({ ...ABA_DO_VIDEO, rotulo: `${noVideo ? '▶' : '❚❚'} Vídeo de exemplo`, ativa: noVideo });
    return abas;
  }

  function janela(corpo, porCima = '') {
    const abas = abasAbertas();
    const etiquetas = abas.map((aba) => `<span class="janela__aba ${aba.ativa ? 'janela__aba--ativa' : ''}">${aba.rotulo}</span>`).join('');
    return `<section class="janela">
      <div class="janela__topo">${etiquetas}<span class="janela__endereco">${abas.find((aba) => aba.ativa).endereco}</span></div>
      <div class="janela__corpo">${corpo}${porCima}</div>
    </section>`;
  }

  // ── as telas ─────────────────────────────────────────────────────
  function loja() {
    return janela(`<div class="loja"><div>
      ${MARCA}
      <h1>PerpetualMiner</h1>
      <p>Cartões de estudo com as frases dos vídeos que você vê.</p>
      <button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="ia">Usar no Chrome</button>
    </div></div>`);
  }

  function video() {
    return janela(`<div class="video">
      ${cenaDoVideo()}
      <div class="video__legenda">${FRASE}</div>
      <div class="video__barra"><span>▶</span><span>0:42</span><i></i><span>3:10</span></div>
      <button type="button" class="ilha" data-ir="cartao">${MARCA}<span>Gostou da frase? Aperte ${ATALHO}</span></button>
    </div>`);
  }

  const TELAS = {
    loja,
    ia: () => janela(noLugarDaIA(COMECO[estado.anki]())),
    anki: () => janela(noLugarDaIA(fioDoAnki(DEPOIS_DE_LIGAR[estado.anki]())), janelaDoSistema()),
    video,
    cartao: () => janela(noLugarDaIA(fioDoCartao())),
    depois: () => janela(noLugarDaIA(fioDoDepois())),
  };

  PM.Telas = { TELAS };
})(globalThis);
