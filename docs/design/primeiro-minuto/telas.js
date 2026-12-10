// PROTÓTIPO DESCARTÁVEL (#1051). As telas: o que a pessoa veria em cada passo, com as respostas simuladas.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const {
    CARTAO, NIVEL_DA_RESPOSTA, ROTULO_DA_RESPOSTA, REACAO_AO_NIVEL, MONTAGEM, RITMO_RAPIDO, ANDAMENTO, PASSOS_DO_ANKI, CAMINHO,
  } = PM.Simulado;
  const { fotoDoFarol, cenaDoVideo } = PM.Desenhos;

  const estado = {
    anki: 'antes', lugar: 'aba', uau: 'monta', passo: 'loja', resposta: null, ankiLigado: false, rapido: false, animar: true,
  };

  const MARCA = '<img class="veio-marca" src="../../../veio/icones/icone.svg" alt="PerpetualMiner">';
  const ATALHO = '<kbd class="veio-kbd">Alt</kbd> + <kbd class="veio-kbd">S</kbd>';
  const FRASE = CARTAO.frase.join('');

  // ── o que as escolhas querem dizer em cada passo ─────────────────
  const caminho = () => CAMINHO[estado.anki];
  const jaPassouPor = (passo) => caminho().indexOf(estado.passo) >= caminho().indexOf(passo);
  const oAnkiEstaLigado = () => (estado.passo === 'anki' ? estado.ankiLigado : jaPassouPor('anki'));
  const ONDE_OS_DOIS_FALAM = { depois: 'painel' };
  const lugarDeAgora = () => (estado.lugar === 'dois' ? ONDE_OS_DOIS_FALAM[estado.passo] || 'aba' : estado.lugar);
  const nivelDeAgora = () => NIVEL_DA_RESPOSTA[estado.resposta || 'bom'];

  const segundos = (s) => Number((s * (estado.rapido ? RITMO_RAPIDO : 1)).toFixed(2));
  const quando = (s) => `style="--quando:${estado.animar ? segundos(s) : 0}s"`;

  // ── peças da conversa ────────────────────────────────────────────
  const daIA = (html) => `<div class="fala fala--ia">${MARCA}<div class="fala__balao">${html}</div></div>`;
  const daPessoa = (html) => `<div class="fala fala--pessoa"><div class="fala__balao">${html}</div></div>`;
  const botaoDeSeguir = (rotulo, passo) => `<div class="acoes"><button type="button" class="veio-botao veio-botao--primario" data-ir="${passo}">${rotulo}</button></div>`;
  const suposicao = ([oQue, deOnde]) => `<span class="suposicao"><b>${oQue}</b> ${deOnde}</span>`;
  const suposicoes = (lista) => `<span class="suposicoes">${lista.map(suposicao).join('')}</span>`;

  function convite() {
    return `${daIA(`Abra um vídeo com legenda e, quando gostar de uma frase, aperte ${ATALHO}. O resto é comigo.`)}
      <div class="acoes"><button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="video">Aceitar e abrir um vídeo de exemplo</button></div>
      <small class="aceite">Ao aceitar, a frase que você escolher vai para a IA do PerpetualMiner. <u>Saiba mais</u></small>`;
  }

  // ── o Cartão ─────────────────────────────────────────────────────
  function cartao({ fazendo = false, classe = '' } = {}) {
    const c = CARTAO;
    const montando = fazendo && estado.animar;
    return `<article class="cartao cartao--pronto ${montando ? 'cartao--fazendo' : ''} ${classe}" style="--espera:${estado.animar ? segundos(MONTAGEM.pronto) : 0}s" aria-label="Cartão: ${c.termo}">
      <div class="cartao__foto parte" ${quando(MONTAGEM.foto)}>${fotoDoFarol()}</div>
      <div class="cartao__corpo">
        <div class="cartao__termo parte" ${quando(MONTAGEM.termo)}>
          <b>${c.termo}</b><span>${c.ipa}</span>
          <button type="button" class="veio-botao veio-botao--contorno veio-botao--compacto cartao__ouvir parte" ${quando(MONTAGEM.voz)} data-ouvir>▶ Ouvir</button>
        </div>
        <p class="cartao__significado parte" ${quando(MONTAGEM.explicacao)}><b>${c.significado}</b> · ${c.explicacao[estado.resposta || 'bom']}</p>
        <p class="cartao__frase parte" ${quando(MONTAGEM.frase)}>${c.frase[0]}<span class="veio-palavra grifo" ${quando(MONTAGEM.termo)}>${c.frase[1]}</span>${c.frase[2]}
          <small>${c.traducao}</small></p>
      </div>
    </article>`;
  }

  const FORMA_DO_CARTAO = { aba: 'cartao--deitado', painel: '' };
  const chegaDeUmaVez = (html) => `<div class="chega" ${quando(MONTAGEM.pronto)}>${html}</div>`;

  function cenaDoAnki() {
    return `<div class="cena-anki">
      <figure class="anki-janela">
        <div class="anki-janela__topo"><i></i><i></i><i></i><span>Anki</span></div>
        <div class="anki-janela__baralho"><span>Baralho <b>Inglês</b></span><span>1 cartão novo</span></div>
        ${cartao({ classe: 'cartao--mini' })}
        <figcaption>No computador</figcaption>
      </figure>
      <figure class="anki-celular">
        <div class="anki-celular__tela">${cartao({ classe: 'cartao--mini' })}</div>
        <figcaption>No celular</figcaption>
      </figure>
    </div>`;
  }

  const UAU = {
    monta: () => cartao({ fazendo: true, classe: FORMA_DO_CARTAO[lugarDeAgora()] }),
    pronto: () => chegaDeUmaVez(cartao({ classe: FORMA_DO_CARTAO[lugarDeAgora()] })),
    noanki: () => chegaDeUmaVez(cenaDoAnki()),
  };
  const CAMINHO_DA_FRASE = {
    monta: '<p class="caminho"><span>legenda</span> → <b>Cartão</b> → <span>Anki</span></p>',
    pronto: '',
    noanki: '',
  };

  // ── a conversa de cada passo ─────────────────────────────────────
  const OLA = 'Oi! Eu faço cartões de estudo com as frases dos vídeos que você vê.';
  const COMECO = {
    antes: () => daIA(`${OLA} Não precisa configurar nada.`) + convite(),
    depois: () => `${daIA(OLA)}
      ${daIA('Os cartões ficam no Anki, o programa onde você estuda. Vamos ligá-lo primeiro.')}
      ${botaoDeSeguir('Ligar o Anki', 'anki')}`,
  };

  const DEPOIS_DE_LIGAR = {
    antes: () => `${daIA('Anki ligado. Criei o baralho <b>Inglês</b>, pelo idioma da legenda, e guardei nele o seu primeiro cartão.')}
      ${botaoDeSeguir('Continuar o vídeo', 'depois')}`,
    depois: () => daIA('Anki ligado.') + convite(),
  };
  const ESPERANDO_O_ANKI = '<div class="acoes"><button type="button" class="botao-do-prototipo" data-anki-respondeu>Simular: o Anki respondeu</button></div>';

  function fioDoAnki() {
    const ligado = estado.ankiLigado;
    const passos = PASSOS_DO_ANKI.map((passo) => `<li class="${ligado ? 'feito' : ''}">${passo}</li>`).join('');
    return `${daIA('Para ligar o Anki são estes passos. Eu espero aqui e continuo assim que ele responder.')}
      <ol class="passos-do-anki">${passos}</ol>
      ${ligado ? DEPOIS_DE_LIGAR[estado.anki]() : ESPERANDO_O_ANKI}`;
  }

  const PROXIMO_DEPOIS_DO_NIVEL = {
    antes: () => `${daIA('Este cartão ainda está só aqui, no navegador. Para guardá-lo e fazer os próximos, falta ligar o Anki.')}
      ${botaoDeSeguir('Ligar o Anki', 'anki')}`,
    depois: () => `${daIA('Ele já está no Anki, no baralho <b>Inglês</b>, que eu criei pelo idioma da legenda.')}
      ${botaoDeSeguir('Continuar o vídeo', 'depois')}`,
  };

  function botaoDoNivel(resposta) {
    const marcado = estado.resposta === resposta;
    return `<button type="button" class="veio-botao ${marcado ? 'veio-botao--secundario' : 'veio-botao--contorno'} veio-botao--compacto" aria-pressed="${marcado}" data-resposta="${resposta}">${ROTULO_DA_RESPOSTA[resposta]}</button>`;
  }

  function respostaDoNivel() {
    if (!estado.resposta) return '';
    return `${daPessoa(ROTULO_DA_RESPOSTA[estado.resposta])}
      ${daIA(`${REACAO_AO_NIVEL[estado.resposta]} <button type="button" class="veio-botao veio-botao--link" data-desfazer>↩ Desfazer</button>`)}
      ${PROXIMO_DEPOIS_DO_NIVEL[estado.anki]()}`;
  }

  function depoisDoCartao() {
    const supus = suposicoes([['Inglês', 'pela legenda'], ['Explicação em português', 'pelo seu navegador'], ['Nível Intermediário', 'para começar']]);
    return `<div class="depois" ${quando(MONTAGEM.pronto + 0.3)}>
      ${CAMINHO_DA_FRASE[estado.uau]}
      ${daIA(`Supus pelo que vi: ${supus}`)}
      ${daIA(`Este cartão foi fácil, bom ou difícil?
        <span class="pedidos">${Object.keys(ROTULO_DA_RESPOSTA).map(botaoDoNivel).join('')}</span>`)}
      ${respostaDoNivel()}
    </div>`;
  }

  function fioDoCartao() {
    return `${daPessoa(`<q>${FRASE}</q><small>do vídeo, com ${ATALHO}</small>`)}
      <div class="andamento" data-andamento aria-live="polite">${MARCA}<span>${ANDAMENTO[estado.uau].comeco}</span></div>
      ${UAU[estado.uau]()}
      ${depoisDoCartao()}`;
  }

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

  function janela(corpo) {
    const abas = abasAbertas();
    const etiquetas = abas.map((aba) => `<span class="janela__aba ${aba.ativa ? 'janela__aba--ativa' : ''}">${aba.rotulo}</span>`).join('');
    return `<section class="janela">
      <div class="janela__topo">${etiquetas}<span class="janela__endereco">${abas.find((aba) => aba.ativa).endereco}</span></div>
      <div class="janela__corpo">${corpo}</div>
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
    anki: () => janela(noLugarDaIA(fioDoAnki())),
    video,
    cartao: () => janela(noLugarDaIA(fioDoCartao())),
    depois: () => janela(noLugarDaIA(fioDoDepois())),
  };

  PM.Telas = { estado, TELAS, segundos };
})(globalThis);
