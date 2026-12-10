// PROTÓTIPO DESCARTÁVEL (#1051). Nada aqui chama IA, rede ou chrome.*:
// a resposta da IA é a constante abaixo e a Frase é de teste.
// Segue as recomendações ★ da página do grilling #1050, ainda sem resposta do dono.
(function () {
  'use strict';

  // ── resposta fixa da IA ──────────────────────────────────────────
  const CARTAO = {
    termo: 'lighthouse',
    ipa: '/ˈlaɪt.haʊs/',
    significado: 'farol',
    explicacao: {
      dificil: 'Torre com uma luz, perto do mar.',
      bom: 'Torre alta com uma luz forte, que guia os navios à noite.',
      facil: 'A tall tower with a bright light that guides ships at night.',
    },
    frase: ['We could see the ', 'lighthouse', ' from the beach.'],
    traducao: 'Dava para ver o farol da praia.',
  };
  // ★4: o Nível começa em Intermediário e a IA só pergunta depois do primeiro Cartão.
  const NIVEL_DA_RESPOSTA = { facil: 'Avançado', bom: 'Intermediário', dificil: 'Iniciante' };
  // ★5: o Cartão se monta em cerca de 10 s, uma parte de cada vez.
  const MONTAGEM = { frase: 0.3, termo: 2, explicacao: 4, foto: 7, voz: 9, pronto: 10 };
  const NARRACAO = [
    [MONTAGEM.termo, 'Achei a palavra nova…'],
    [MONTAGEM.explicacao, 'Explicando…'],
    [MONTAGEM.foto, 'Achando uma foto…'],
    [MONTAGEM.voz, 'Gravando a voz…'],
  ];
  const MARCA = '<img class="veio-marca" src="../../../veio/icones/icone.svg" alt="PerpetualMiner">';
  const ATALHO = '<kbd class="veio-kbd">Alt</kbd> + <kbd class="veio-kbd">S</kbd>';
  const PASSO_DO_VIDEO = 2;
  const PASSO_DO_CARTAO = 3;

  const estado = { variante: 'A', passo: 0, resposta: null, rapido: false };
  const palco = document.getElementById('palco');
  let relogios = [];

  const segundos = (s) => Number((s * (estado.rapido ? 0.3 : 1)).toFixed(2));
  const quando = (s) => `style="--quando:${segundos(s)}s"`;

  // ── desenhos que fazem de foto e de vídeo ────────────────────────
  function fotoDoFarol() {
    return `<svg viewBox="0 0 364 168" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Foto de teste: um farol na praia">
      <defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3557"/><stop offset="1" stop-color="#f4a261"/></linearGradient></defs>
      <rect width="364" height="168" fill="url(#ceu)"/>
      <circle cx="70" cy="112" r="22" fill="#ffd27a"/>
      <rect y="118" width="364" height="50" fill="#1b4965"/>
      <path d="M150 168 Q230 120 364 132 V168Z" fill="#e9c98c"/>
      <polygon points="232,34 300,10 300,58" fill="#fff3c4" opacity=".55"/>
      <polygon points="212,140 252,140 244,46 220,46" fill="#f8f4ec"/>
      <polygon points="214.500,112 249.500,112 247.500,90 216.500,90" fill="#c8402f"/>
      <polygon points="218.500,68 245.500,68 244,46 220,46" fill="#c8402f"/>
      <rect x="222" y="28" width="20" height="18" fill="#ffd27a"/>
      <polygon points="218,28 246,28 232,14" fill="#33302a"/>
    </svg>`;
  }

  function cenaDoVideo() {
    return `<svg class="cena" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="ceu-video" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16324f"/><stop offset="1" stop-color="#e8956a"/></linearGradient></defs>
      <rect width="960" height="540" fill="url(#ceu-video)"/>
      <circle cx="210" cy="330" r="54" fill="#ffd27a"/>
      <rect y="350" width="960" height="190" fill="#1b4965"/>
      <path d="M340 540 Q600 380 960 420 V540Z" fill="#d9b779"/>
      <polygon points="700,118 900,50 900,186" fill="#fff3c4" opacity=".45"/>
      <polygon points="650,430 750,430 730,150 670,150" fill="#f8f4ec"/>
      <polygon points="657,340 743,340 738,270 662,270" fill="#c8402f"/>
      <polygon points="666,212 734,212 730,150 670,150" fill="#c8402f"/>
      <rect x="676" y="104" width="48" height="46" fill="#ffd27a"/>
      <polygon points="666,104 734,104 700,70" fill="#33302a"/>
    </svg>`;
  }

  // ── peças ────────────────────────────────────────────────────────
  function janela(aba, endereco, segundo, corpo) {
    return `<section class="janela">
      <div class="janela__topo">
        <span class="janela__aba">${aba}</span>
        <span class="janela__endereco">${endereco}</span>
        <span class="janela__relogio" title="Quanto do primeiro minuto já passou">${segundo}</span>
      </div>
      <div class="janela__corpo">${corpo}</div>
    </section>`;
  }

  // O Cartão, que se monta parte por parte: a frase, o Termo marcado, a explicação, a foto e a voz.
  function cartao({ deitado = false } = {}) {
    const c = CARTAO;
    const nivel = estado.resposta || 'bom';
    return `<article class="cartao cartao--fazendo cartao--pronto ${deitado ? 'cartao--deitado' : ''}" style="--espera:${segundos(MONTAGEM.pronto)}s" aria-label="Cartão: ${c.termo}">
      <div class="cartao__foto parte" ${quando(MONTAGEM.foto)}>${fotoDoFarol()}</div>
      <div class="cartao__corpo">
        <div class="cartao__termo parte" ${quando(MONTAGEM.termo)}>
          <b>${c.termo}</b><span>${c.ipa}</span>
          <button type="button" class="veio-botao veio-botao--contorno veio-botao--compacto cartao__ouvir parte" ${quando(MONTAGEM.voz)} data-ouvir>▶ Ouvir</button>
        </div>
        <p class="cartao__significado parte" ${quando(MONTAGEM.explicacao)}><b>${c.significado}</b> · ${c.explicacao[nivel]}</p>
        <p class="cartao__frase parte" ${quando(MONTAGEM.frase)}>${c.frase[0]}<span class="veio-palavra grifo" ${quando(MONTAGEM.termo)}>${c.frase[1]}</span>${c.frase[2]}
          <small>${c.traducao}</small></p>
      </div>
    </article>`;
  }

  function andamento() {
    return `<div class="andamento" data-andamento aria-live="polite">${MARCA}<span>Lendo a frase…</span></div>`;
  }

  function darPorPronto(linha) {
    linha.querySelector('span').textContent = 'Seu primeiro cartão está pronto';
    linha.classList.add('andamento--pronto');
  }

  function narrarAMontagem() {
    const linha = palco.querySelector('[data-andamento]');
    if (!linha) return;
    const texto = linha.querySelector('span');
    NARRACAO.forEach(([s, fala]) => relogios.push(setTimeout(() => { texto.textContent = fala; }, segundos(s) * 1000)));
    relogios.push(setTimeout(() => darPorPronto(linha), segundos(MONTAGEM.pronto) * 1000));
  }

  // ★4: a única pergunta, com botões, e só depois do Cartão. ★5: no fim, uma linha mostra o caminho.
  function depoisDoCartao() {
    const botao = (rotulo, resposta) => {
      const marcado = estado.resposta === resposta;
      return `<button type="button" class="veio-botao ${marcado ? 'veio-botao--secundario' : 'veio-botao--contorno'} veio-botao--compacto" aria-pressed="${marcado}" data-resposta="${resposta}">${rotulo}</button>`;
    };
    const entendido = estado.resposta
      ? `<p class="adivinhou">Certo. Os próximos vêm no Nível <b>${NIVEL_DA_RESPOSTA[estado.resposta]}</b>.
          <button type="button" class="veio-botao veio-botao--link" data-desfazer>↩ Desfazer</button></p>`
      : '';
    return `<div class="depois" ${quando(MONTAGEM.pronto + 0.3)}>
      <p class="caminho"><span>legenda</span> → <b>Cartão</b> → <span>Anki</span></p>
      <div class="pedidos"><span>Este cartão foi</span>
        ${botao('Fácil', 'facil')}${botao('Bom', 'bom')}${botao('Difícil', 'dificil')}</div>
      ${entendido}
      <div class="acoes"><button type="button" class="veio-botao veio-botao--primario" data-ir="4">Continuar o vídeo</button></div>
    </div>`;
  }

  function video({ parado = false, classe = '', extra = '', dica = '' }) {
    const c = CARTAO;
    return `<div class="video ${parado ? 'video--parado' : ''} ${classe}">
      ${cenaDoVideo()}
      <div class="video__legenda">${c.frase.join('')}${dica}</div>
      <div class="video__barra"><span>${parado ? '❚❚' : '▶'}</span><span>0:42</span><i></i><span>3:10</span></div>
      ${extra}
    </div>`;
  }

  // ── as telas ─────────────────────────────────────────────────────
  function loja() {
    return janela('Chrome Web Store', 'chromewebstore.google.com › perpetualminer', '0:00', `<div class="loja"><div>
      ${MARCA}
      <h1>PerpetualMiner</h1>
      <p>Cartões de estudo com as frases dos vídeos que você vê.</p>
      <button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="1">Usar no Chrome</button>
    </div></div>`);
  }

  // ★2: a instalação só diz "abra um vídeo com legenda", com um de exemplo.
  // Já decidido: o aceite dos dados é 1 toque, antes do primeiro envio, e entra no minuto.
  function abaDaInstalacao() {
    return janela('PerpetualMiner', 'PerpetualMiner › instalado', '0:05', `<div class="loja"><div>
      ${MARCA}
      <h1>Abra um vídeo com legenda.</h1>
      <p>Eu apareço em cima dele e faço o cartão da frase que você escolher.</p>
      <button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="${PASSO_DO_VIDEO}">Aceitar e abrir um vídeo de exemplo</button>
      <small class="aceite">Ao aceitar, a frase que você escolher vai para a IA do PerpetualMiner. <u>Saiba mais</u></small>
    </div></div>`);
  }

  // ★2 e ★4: a IA aparece em cima do vídeo e mostra o atalho de fábrica; nenhuma pergunta antes do Cartão.
  const CHAMADA = `<span>Gostou da frase? Aperte ${ATALHO}</span>`;
  const BALAO_DE_CADA_VARIANTE = {
    A: () => ({ extra: `<button type="button" class="ilha" data-ir="${PASSO_DO_CARTAO}">${MARCA}${CHAMADA}</button>` }),
    B: () => ({ extra: `<button type="button" class="ilha ilha--canto" data-ir="${PASSO_DO_CARTAO}">${MARCA}${CHAMADA}</button>` }),
    C: () => ({ dica: `<button type="button" class="dica-na-legenda" data-ir="${PASSO_DO_CARTAO}">${MARCA}${CHAMADA}</button>` }),
  };

  function videoComBalao() {
    return janela('Vídeo de exemplo', 'video-de-exemplo.example/watch', '0:12', video(BALAO_DE_CADA_VARIANTE[estado.variante]()));
  }

  // ★5: vídeo pausado e o Cartão se montando na frente da pessoa. O que muda entre as variantes é onde.
  const PALCO_DE_CADA_VARIANTE = {
    A: () => ({ classe: 'video--com-lado', extra: `<aside class="ao-lado">${andamento()}${cartao()}${depoisDoCartao()}</aside>` }),
    B: () => ({ classe: 'video--sem-legenda', extra: `<div class="no-centro">${andamento()}${cartao()}${depoisDoCartao()}</div>` }),
    C: () => ({ classe: 'video--sem-legenda', extra: `<div class="na-legenda">${andamento()}${cartao({ deitado: true })}${depoisDoCartao()}</div>` }),
  };

  function videoComCartao() {
    const palcoDoCartao = PALCO_DE_CADA_VARIANTE[estado.variante]();
    return janela('Vídeo de exemplo', 'video-de-exemplo.example/watch', '0:15', video({ parado: true, ...palcoDoCartao }));
  }

  // ★6 e ★7: o Anki só é pedido ao mandar o Cartão, e até 10 Cartões saem antes disso.
  function fim() {
    return janela('Vídeo de exemplo', 'video-de-exemplo.example/watch', '0:30', `<div class="fim">
      <span class="veio-selo veio-selo--ok">Fim do primeiro minuto</span>
      <h1>1 cartão feito.</h1>
      <div class="fim__numeros">
        <div><b>2</b>toques: aceitar e ${ATALHO}</div>
        <div><b>0</b>perguntas antes do cartão</div>
        <div><b>9</b>cartões ainda, antes do Anki</div>
      </div>
      <p>A Boas-vindas de 9 passos saiu. O Anki é pedido só agora, para estudar: ele recebe os cartões já feitos.</p>
      <div class="acoes">
        <button type="button" class="veio-botao veio-botao--primario" data-passo-do-anki>Mandar ao Anki</button>
        <button type="button" class="veio-botao veio-botao--contorno" data-recomecar>Ver de novo</button>
      </div>
    </div>`);
  }

  const PASSOS = [loja, abaDaInstalacao, videoComBalao, videoComCartao, fim];

  // ── andar pelas telas ────────────────────────────────────────────
  function mostrarJaMontado() {
    palco.querySelectorAll('.cartao--fazendo').forEach((el) => el.classList.remove('cartao--fazendo'));
    palco.querySelectorAll('.depois').forEach((el) => el.style.setProperty('--quando', '0s'));
    palco.querySelectorAll('.cartao').forEach((el) => el.style.setProperty('--espera', '0s'));
    const linha = palco.querySelector('[data-andamento]');
    if (linha) darPorPronto(linha);
  }

  function mostrar({ semAnimar = false } = {}) {
    relogios.forEach(clearTimeout);
    relogios = [];
    estado.passo = Math.max(0, Math.min(estado.passo, PASSOS.length - 1));
    palco.innerHTML = PASSOS[estado.passo]();
    palco.classList.toggle('sem-animar', semAnimar);
    if (semAnimar) mostrarJaMontado();
    else narrarAMontagem();
    document.querySelectorAll('[data-variante]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.variante === estado.variante));
    });
    document.querySelector('[data-ritmo]').textContent = estado.rapido ? 'Espera: 3 s' : 'Espera: 10 s';
    history.replaceState(null, '', `#${estado.variante}${estado.passo}`);
  }

  function ir(passo) {
    estado.passo = passo;
    mostrar();
  }

  function recomecar(variante) {
    Object.assign(estado, { variante: variante || estado.variante, passo: 0, resposta: null });
    mostrar();
  }

  function responder(resposta) {
    estado.resposta = resposta;
    mostrar({ semAnimar: true });
  }

  function trocarORitmo() {
    estado.rapido = !estado.rapido;
    mostrar();
  }

  function avisar(texto) {
    document.querySelector('.aviso-proto')?.remove();
    const aviso = document.createElement('div');
    aviso.className = 'aviso-proto';
    aviso.textContent = texto;
    document.body.append(aviso);
    setTimeout(() => aviso.remove(), 2600);
  }

  function ouvir() {
    if (!('speechSynthesis' in window)) return avisar('Aqui tocaria a voz do cartão.');
    const fala = new SpeechSynthesisUtterance(CARTAO.termo);
    fala.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(fala);
  }

  const ACOES = {
    variante: (d) => recomecar(d.variante),
    recomecar: () => recomecar(),
    ritmo: () => trocarORitmo(),
    ir: (d) => ir(Number(d.ir)),
    ouvir: () => ouvir(),
    resposta: (d) => responder(d.resposta),
    desfazer: () => responder(null),
    passoDoAnki: () => avisar('Fora deste protótipo: aqui a IA pede o Anki.'),
  };

  document.addEventListener('click', (evento) => {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const nome = Object.keys(ACOES).find((acao) => acao in alvo.dataset);
    if (nome) ACOES[nome](alvo.dataset);
  });

  const ehOAtalhoDeFabrica = (evento) => evento.altKey && evento.code === 'KeyS';

  document.addEventListener('keydown', (evento) => {
    if (estado.passo !== PASSO_DO_VIDEO) return;
    if (!ehOAtalhoDeFabrica(evento)) return;
    evento.preventDefault();
    ir(PASSO_DO_CARTAO);
  });

  const doEndereco = /^#([ABC])(\d)$/.exec(location.hash);
  if (doEndereco) {
    estado.variante = doEndereco[1];
    estado.passo = Number(doEndereco[2]);
  }
  mostrar();
})();
