// PROTÓTIPO DESCARTÁVEL (#1051). As telas de cada variante. O que elas repartem é só o que não é desenho nosso
// (a janela do navegador, a Loja, o vídeo) e o Cartão; o resto cada variante desenha do seu jeito:
// A = o palco (palco.js), B = a conversa no Painel, C = a conversa na aba, o Cartão no Anki (cena-anki.js) e o Painel.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { CARTAO, REVISAO, ROTULO_DA_RESPOSTA, REACAO_AO_NIVEL, MONTAGEM } = PM.Simulado;
  const { cenaDoVideo } = PM.Desenhos;
  const { estado, MARCA, ATALHO, jaPassouPor, oAnkiEstaLigado, lugarDeAgora, quando, daIA, daPessoa, botaoDeSeguir, suposicoes, oQueSupus, MUDAR_EM_CONFIGURACOES } = PM.Pecas;
  const Cartao = PM.TelaDoCartao;
  const { fioDoAnki, conviteDoAnki, janelaDoSistema } = PM.TelaDoAnki;
  const { Palco, CenaDoAnki } = PM;

  // ── a conversa de cada passo (variantes B e C) ───────────────────
  function convite() {
    return `${daIA(`Abra um vídeo com legenda e, quando gostar de uma frase, aperte ${ATALHO}. O resto é comigo.`)}
      <div class="acoes"><button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="video">Aceitar e abrir um vídeo de exemplo</button></div>
      <small class="aceite">Ao aceitar, a frase que você escolher vai para a IA do PerpetualMiner. <u>Saiba mais</u></small>`;
  }

  const OLA = 'Oi! Eu faço cartões de estudo com as frases dos vídeos que você vê.';
  const comecoSemAnki = () => daIA(`${OLA} Não precisa configurar nada.`) + convite();
  const comecoPeloAnki = () => daIA(OLA) + conviteDoAnki();

  function fioDoDepois() {
    return `${daIA(`Pronto. Daqui em diante é só ${ATALHO} na frase: o cartão vai direto para o Anki.`)}
      ${daIA('O resto eu peço na hora em que fizer falta. A Conta, por exemplo, só quando você quiser as suas frases em outro computador.')}
      ${daIA(`O que eu supus até aqui: ${suposicoes(oQueSupus())} ${MUDAR_EM_CONFIGURACOES}`)}`;
  }

  // Variante C: a revisão foi no Anki, e a conversa continua no Painel pela única pergunta de ajuste.
  function vistoNoAnki() {
    if (!estado.nota) return daIA('O seu primeiro cartão está no Anki, no baralho <b>Inglês</b>, que eu criei pelo idioma da legenda.');
    const { rotulo, volta } = REVISAO[estado.nota];
    return daIA(`Vi a sua resposta no Anki: <b>${rotulo}</b>. Ela já vale como a primeira revisão do cartão, que volta ${volta}.`);
  }

  function fechoDoNivel() {
    if (!estado.resposta) return '';
    return `${daPessoa(ROTULO_DA_RESPOSTA[estado.resposta])}
      ${daIA(`${REACAO_AO_NIVEL[estado.resposta]} ${Cartao.DESFAZER_O_NIVEL}`)}
      ${fioDoDepois()}`;
  }

  const fioDoDepoisNoPainel = () => `${vistoNoAnki()}
      ${daIA(`${Cartao.PERGUNTA_DO_NIVEL} ${Cartao.botoesDoNivel()}`)}
      ${fechoDoNivel()}`;

  // ── onde a IA fala: a aba da instalação (C) ou o Painel (B, e o fim da C) ──
  const TAMBEM_NO_PAINEL = { aba: '', painel: '', dois: '<span class="pagina-ia__tambem">Esta conversa continua no Painel</span>' };

  function paginaDaIA(fio) {
    return `<div class="pagina-ia">
      <header class="pagina-ia__topo">${MARCA}<b>PerpetualMiner</b>${TAMBEM_NO_PAINEL[estado.lugar]}</header>
      <div class="fio" data-fio>${fio}</div>
    </div>`;
  }

  // O selo da Frase acompanha o Cartão: sendo feito, esperando o Anki, enviada.
  const SELO_FAZENDO = '<span class="veio-selo veio-selo--lendo"><i class="veio-selo__ponto"></i>Fazendo o cartão…</span>';
  const SELO_DO_ANKI = {
    true: '<span class="veio-selo veio-selo--ok">Enviada ao Anki</span>',
    false: '<span class="veio-selo">Falta o Anki</span>',
  };
  const naEspera = () => [estado.passo === 'cartao', estado.animar].every(Boolean);

  function seloDaFrase() {
    const selo = SELO_DO_ANKI[oAnkiEstaLigado()];
    if (!naEspera()) return selo;
    return `<span class="selos"><span class="some" ${quando(MONTAGEM.pronto)}>${SELO_FAZENDO}</span><span class="chega" ${quando(MONTAGEM.pronto)}>${selo}</span></span>`;
  }

  function frasesDoPainel() {
    if (!jaPassouPor('cartao')) return '<p class="painel__vazio">Suas frases aparecem aqui.</p>';
    return `<div class="painel__frase"><p>${CARTAO.frase[0]}<span class="veio-palavra">${CARTAO.frase[1]}</span>${CARTAO.frase[2]}</p>${seloDaFrase()}</div>`;
  }

  function painelComAIA(fio) {
    return `<div class="painel">
      <nav class="painel__nav" aria-label="Navegação do painel">
        ${MARCA}
        <span aria-current="page">Frases</span><span>Conexão com o Anki</span><span>Configurações</span>
        <small class="painel__conta">Sem conta · só neste computador</small>
      </nav>
      <section class="painel__frases"><h2>Frases mineradas</h2>${frasesDoPainel()}</section>
      <aside class="painel__ia">
        <h2>${MARCA}IA do PerpetualMiner</h2>
        <div class="fio" data-fio>${fio}</div>
      </aside>
    </div>`;
  }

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

  // ── as telas iguais nas três variantes ───────────────────────────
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
      <div class="video__legenda">${Cartao.FRASE}</div>
      <div class="video__barra"><span>▶</span><span>0:42</span><i></i><span>3:10</span></div>
      <button type="button" class="ilha" data-ir="cartao">${MARCA}<span>Gostou da frase? Aperte ${ATALHO}</span></button>
    </div>`);
  }

  // ── as telas de cada variante ────────────────────────────────────
  const DA_VARIANTE = {
    A: {
      ia: () => janela(Palco.inicio()),
      cartao: () => janela(Palco.cartao()),
      anki: () => janela(Palco.anki(), janelaDoSistema()),
      depois: () => janela(Palco.depois()),
    },
    B: {
      ia: () => janela(painelComAIA(comecoSemAnki())),
      cartao: () => janela(painelComAIA(Cartao.fioDoCartao())),
      anki: () => janela(painelComAIA(fioDoAnki(botaoDeSeguir('Continuar o vídeo', 'depois'))), janelaDoSistema()),
      depois: () => janela(painelComAIA(fioDoDepois())),
    },
    C: {
      ia: () => janela(paginaDaIA(comecoPeloAnki())),
      anki: () => janela(paginaDaIA(fioDoAnki(convite())), janelaDoSistema()),
      cartao: () => CenaDoAnki.cartaoNoAnki(),
      depois: () => janela(painelComAIA(fioDoDepoisNoPainel())),
    },
  };
  const daVariante = (passo) => () => DA_VARIANTE[estado.variante][passo]();

  const TELAS = { loja, video, ia: daVariante('ia'), cartao: daVariante('cartao'), anki: daVariante('anki'), depois: daVariante('depois') };

  PM.Telas = { TELAS };
})(globalThis);
