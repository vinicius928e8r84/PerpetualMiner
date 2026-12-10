// PROTÓTIPO DESCARTÁVEL (#1051). Nada aqui chama IA, rede ou chrome.*:
// as respostas da IA são as constantes abaixo e as Frases são de teste.
(function () {
  'use strict';

  // ── respostas fixas da IA ────────────────────────────────────────
  const CARTOES = {
    lighthouse: {
      termo: 'lighthouse',
      ipa: '/ˈlaɪt.haʊs/',
      significado: 'farol',
      explicacao: {
        padrao: 'Torre alta com uma luz forte, que guia os navios à noite.',
        simples: 'Torre com uma luz, perto do mar.',
        ingles: 'A tall tower with a bright light that guides ships at night.',
      },
      frase: ['We could see the ', 'lighthouse', ' from the beach.'],
      traducao: 'Dava para ver o farol da praia.',
      foto: fotoDoFarol,
    },
    umbrella: {
      termo: 'umbrella',
      ipa: '/ʌmˈbrel.ə/',
      significado: 'guarda-chuva',
      explicacao: {
        padrao: 'Objeto que você abre em cima da cabeça para não se molhar na chuva.',
        simples: 'Você abre quando chove.',
        ingles: 'A thing you hold over your head to stay dry in the rain.',
      },
      frase: ['Don’t forget your ', 'umbrella', ', it’s going to rain.'],
      traducao: 'Não esqueça o guarda-chuva, vai chover.',
      foto: fotoDoGuardaChuva,
    },
  };
  const ADIVINHADO = 'inglês · Intermediário · explicação em português';
  const MARCA = '<img class="veio-marca" src="../../../veio/icones/icone.svg" alt="PerpetualMiner">';
  // A pesquisa #1046 diz que a loja pede o aceite dentro da extensão antes do primeiro envio:
  // aqui ele é uma linha junto do primeiro gesto, e não uma tela a mais.
  const ACEITE = '<small class="aceite">Ao clicar, a frase vai para a IA do PerpetualMiner. <u>Saiba mais</u></small>';

  const estado = { variante: 'A', passo: 0, termo: 'lighthouse', estilo: 'padrao', semFoto: false, anterior: null };
  const palco = document.getElementById('palco');
  let relogios = [];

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

  function fotoDoGuardaChuva() {
    return `<svg viewBox="0 0 364 168" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Foto de teste: um guarda-chuva na chuva">
      <rect width="364" height="168" fill="#3d5a73"/>
      <g stroke="#a9c4d8" stroke-width="2" opacity=".6"><path d="M40 10l-8 22M90 40l-8 22M300 14l-8 22M330 70l-8 22M60 100l-8 22M280 110l-8 22M130 16l-8 22M250 50l-8 22"/></g>
      <path d="M102 96 A80 70 0 0 1 262 96 Q242 82 222 96 Q202 82 182 96 Q162 82 142 96 Q122 82 102 96Z" fill="#c8402f"/>
      <path d="M182 96 V140 a10 10 0 0 1 -20 0" fill="none" stroke="#f8f4ec" stroke-width="5" stroke-linecap="round"/>
      <rect x="180" y="20" width="4" height="10" fill="#f8f4ec"/>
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

  // O Cartão. `fazendo` faz cada parte chegar na sua vez (0,2 s a 3 s), ou todas juntas no fim
  // com `deUmaVez`; `pronto` dá o brilho do acerto.
  function cartao({ fazendo = false, pronto = false, espera = 0, deUmaVez = false } = {}) {
    const c = CARTOES[estado.termo];
    const quando = (s) => (fazendo ? `style="--quando:${deUmaVez ? 3.4 : s}s"` : '');
    const classes = ['cartao', fazendo ? 'cartao--fazendo' : '', pronto ? 'cartao--pronto' : ''].join(' ');
    const foto = estado.semFoto ? '' : `<div class="cartao__foto parte" ${quando(1.9)}>${c.foto()}</div>`;
    return `<article class="${classes}" style="--espera:${espera}s" aria-label="Cartão: ${c.termo}">
      ${foto}
      <div class="cartao__corpo">
        <div class="cartao__termo parte" ${quando(0.2)}>
          <b>${c.termo}</b><span>${c.ipa}</span>
          <button type="button" class="veio-botao veio-botao--contorno veio-botao--compacto cartao__ouvir parte" ${quando(2.8)} data-ouvir>▶ Ouvir</button>
        </div>
        <p class="cartao__significado parte" ${quando(1.0)}><b>${c.significado}</b> · ${c.explicacao[estado.estilo]}</p>
        <p class="cartao__frase parte" ${quando(0.2)}>${c.frase[0]}<span class="veio-palavra">${c.frase[1]}</span>${c.frase[2]}
          <small>${c.traducao}</small></p>
      </div>
    </article>`;
  }

  // A linha que conta o que a IA está fazendo; os textos trocam por relógio (ver `aoMostrar`).
  function andamento({ contaAsEtapas = true } = {}) {
    const comeco = contaAsEtapas ? 'Lendo a frase…' : 'Fazendo o seu cartão…';
    return `<div class="andamento" data-andamento="${contaAsEtapas ? 'etapas' : 'curto'}" aria-live="polite">${MARCA}<span>${comeco}</span></div>`;
  }

  function animarAndamento() {
    const linha = palco.querySelector('[data-andamento]');
    if (!linha) return;
    const texto = linha.querySelector('span');
    const etapas = [[1000, 'Explicando a palavra…'], [1900, 'Achando uma foto…'], [2800, 'Gravando a voz…']];
    const falas = linha.dataset.andamento === 'etapas' ? etapas : [];
    falas.forEach(([ms, fala]) => relogios.push(setTimeout(() => { texto.textContent = fala; }, ms)));
    relogios.push(setTimeout(() => {
      texto.textContent = 'Seu primeiro cartão está pronto';
      linha.classList.add('andamento--pronto');
    }, 3400));
    // na conversa (B), a pergunta da IA chega depois do Cartão: traz para a vista
    relogios.push(setTimeout(() => {
      palco.querySelector('.conversa .fala:last-child')?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 4000));
  }

  // Os pedidos prontos: a pessoa ajusta sem escrever, e cada ajuste se desfaz.
  function pedidos(pergunta) {
    const botao = (rotulo, attr) => `<button type="button" class="veio-botao veio-botao--contorno veio-botao--compacto" ${attr}>${rotulo}</button>`;
    const desfazer = estado.anterior ? botao('↩ Desfazer', 'data-desfazer') : '';
    return `<div class="pedidos"><span>${pergunta}</span>
      ${botao('Mais simples', 'data-estilo="simples"')}
      ${botao('Explicar em inglês', 'data-estilo="ingles"')}
      ${botao('Sem foto', 'data-sem-foto')}
      ${desfazer}</div>`;
  }

  function video({ legendaClicavel = false, parado = false, extra = '' }) {
    const c = CARTOES.lighthouse;
    const palavras = `${c.frase[0]}${c.frase[1]}${c.frase[2]}`.split(' ');
    const legenda = legendaClicavel
      ? palavras.map((p) => {
        const limpa = p.replace(/[.,]/g, '');
        const chama = limpa === c.termo ? ' class="chama"' : '';
        return `<button type="button" data-palavra="${limpa}"${chama}>${p}</button>`;
      }).join(' ')
      : palavras.join(' ');
    return `<div class="video ${parado ? 'video--parado' : ''}">
      ${cenaDoVideo()}
      <div class="video__legenda">${legenda}</div>
      <div class="video__barra"><span>${parado ? '❚❚' : '▶'}</span><span>0:42</span><i></i><span>3:10</span></div>
      ${extra}
    </div>`;
  }

  function loja() {
    return janela('Chrome Web Store', 'chromewebstore.google.com › perpetualminer', '0:00', `<div class="loja"><div>
      ${MARCA}
      <h1>PerpetualMiner</h1>
      <p>Cartões de estudo com as frases dos vídeos que você vê.</p>
      <button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="1">Usar no Chrome</button>
    </div></div>`);
  }

  function fim() {
    return janela('PerpetualMiner', 'PerpetualMiner › Cartões', '0:40', `<div class="fim">
      <span class="veio-selo veio-selo--ok">Fim do primeiro minuto</span>
      <h1>1 cartão guardado aqui.</h1>
      <div class="fim__numeros">
        <div><b>1</b>cartão feito</div>
        <div><b>0</b>telas de configuração</div>
        <div><b>0</b>coisas escritas</div>
      </div>
      <p>O Anki entra agora, como o passo seguinte: “Ligar o Anki” leva os cartões guardados para lá. Quem não liga continua fazendo cartões.</p>
      <div class="acoes">
        <button type="button" class="veio-botao veio-botao--primario" data-passo-do-anki>Ligar o Anki</button>
        <button type="button" class="veio-botao veio-botao--contorno" data-recomecar>Ver de novo</button>
      </div>
    </div>`);
  }

  // ── A: a IA aparece em cima do vídeo ─────────────────────────────
  const A = [
    loja,
    () => janela('Vídeo de teste', 'video-de-teste.example/watch', '0:08', video({
      legendaClicavel: true,
      extra: `<div class="ilha">${MARCA}<span>Clique numa palavra que você não conhece${ACEITE}</span></div>`,
    })),
    () => janela('Vídeo de teste', 'video-de-teste.example/watch', '0:15', video({
      parado: true,
      extra: `<aside class="ao-lado">
        ${andamento()}
        ${cartao({ fazendo: true, pronto: true, espera: 3.4 })}
        <div class="depois" style="--quando:3.6s">
          <div class="acoes">
            <button type="button" class="veio-botao veio-botao--primario" data-ir="3">Guardar e continuar o vídeo</button>
          </div>
        </div>
        <div class="depois" style="--quando:3.9s">${pedidos('Quer diferente?')}
          <p class="adivinhou">${ADIVINHADO}</p>
        </div>
      </aside>`,
    })),
    fim,
  ];

  // ── B: a IA conversa na Boas-vindas ──────────────────────────────
  const fraseDe = (termo) => CARTOES[termo].frase.join('');
  const B = [
    loja,
    () => janela('PerpetualMiner', 'PerpetualMiner › Boas-vindas', '0:05', `<div class="conversa">
      <div class="fala">${MARCA}<div class="fala__corpo">
        <div class="fala__texto">Eu faço <b>cartões de estudo</b> com as frases dos vídeos que você vê. Escolha uma frase e veja:</div>
        <div class="escolhas">
          <button type="button" class="veio-botao veio-botao--contorno" data-frase="lighthouse">${fraseDe('lighthouse')}</button>
          <button type="button" class="veio-botao veio-botao--contorno" data-frase="umbrella">${fraseDe('umbrella')}</button>
        </div>
        ${ACEITE}
      </div></div>
    </div>`),
    () => janela('PerpetualMiner', 'PerpetualMiner › Boas-vindas', '0:14', `<div class="conversa">
      <div class="fala fala--pessoa"><div class="fala__texto">${fraseDe(estado.termo)}</div></div>
      <div class="fala" style="--quando:.2s">${MARCA}<div class="fala__corpo">
        ${andamento()}
        ${cartao({ fazendo: true, pronto: true, espera: 3.4 })}
      </div></div>
      <div class="fala" style="--quando:3.8s">${MARCA}<div class="fala__corpo">
        <div class="fala__texto">Achei que você é <b>Intermediário</b> em inglês e expliquei em português. Ficou bom?</div>
        <div class="acoes"><button type="button" class="veio-botao veio-botao--primario" data-ir="3">Ficou bom, guardar</button></div>
        ${pedidos('Ou peça:')}
      </div></div>
    </div>`),
    fim,
  ];

  // ── C: o Cartão primeiro, a IA quase invisível ───────────────────
  const C = [
    loja,
    () => {
      const c = CARTOES.lighthouse;
      return janela('PerpetualMiner', 'PerpetualMiner › Boas-vindas', '0:05', `<div class="vitrine">
        <h1>Você vê uma frase. Eu faço o cartão.</h1>
        <div class="vitrine__par">
          <div><span class="rotulo">A legenda do vídeo</span>
            <div class="vitrine__frase">${c.frase[0]}<span class="veio-palavra">${c.frase[1]}</span>${c.frase[2]}</div></div>
          <span class="seta" aria-hidden="true">→</span>
          <div><span class="rotulo">O cartão</span>${cartao({ fazendo: true })}</div>
        </div>
        <button type="button" class="veio-botao veio-botao--primario botao-grande depois" style="--quando:3.2s" data-ir="2">Fazer o meu, num vídeo</button>
      </div>`);
    },
    () => janela('Vídeo de teste', 'video-de-teste.example/watch', '0:20', video({
      legendaClicavel: true,
      extra: `<div class="ilha ilha--topo">${MARCA}<span>Clique numa palavra da legenda${ACEITE}</span></div>`,
    })),
    () => janela('Vídeo de teste', 'video-de-teste.example/watch', '0:28', video({
      parado: true,
      extra: `<aside class="ao-lado">
        ${andamento({ contaAsEtapas: false })}
        ${cartao({ fazendo: true, pronto: true, espera: 3.4, deUmaVez: true })}
        <div class="depois acoes" style="--quando:3.6s">
          <button type="button" class="veio-botao veio-botao--primario" data-ir="4">Guardar e continuar o vídeo</button>
        </div>
        <div class="depois" style="--quando:3.9s">${pedidos('Quer diferente?')}</div>
      </aside>`,
    })),
    fim,
  ];

  const VARIANTES = { A, B, C };

  // ── andar pelas telas ────────────────────────────────────────────
  function mostrar({ semAnimar = false } = {}) {
    relogios.forEach(clearTimeout);
    relogios = [];
    const passos = VARIANTES[estado.variante];
    estado.passo = Math.max(0, Math.min(estado.passo, passos.length - 1));
    palco.innerHTML = passos[estado.passo]();
    palco.classList.toggle('sem-animar', semAnimar);
    if (semAnimar) {
      // depois de um ajuste o Cartão já está feito: troca o texto sem refazer a entrada
      palco.querySelectorAll('.cartao--fazendo').forEach((el) => el.classList.remove('cartao--fazendo'));
      palco.querySelectorAll('.depois, .fala').forEach((el) => el.style.setProperty('--quando', '0s'));
      palco.querySelectorAll('.cartao').forEach((el) => el.style.setProperty('--espera', '0s'));
      const linha = palco.querySelector('[data-andamento]');
      if (linha) {
        linha.classList.add('andamento--pronto');
        linha.querySelector('span').textContent = 'Seu primeiro cartão está pronto';
      }
    } else {
      animarAndamento();
    }
    document.querySelectorAll('[data-variante]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.variante === estado.variante));
    });
    history.replaceState(null, '', `#${estado.variante}${estado.passo}`);
  }

  function ir(passo) {
    estado.passo = passo;
    mostrar();
  }

  function recomecar(variante) {
    Object.assign(estado, { variante: variante || estado.variante, passo: 0, termo: 'lighthouse', estilo: 'padrao', semFoto: false, anterior: null });
    mostrar();
  }

  function ajustar(mudanca) {
    estado.anterior = { estilo: estado.estilo, semFoto: estado.semFoto };
    Object.assign(estado, mudanca);
    mostrar({ semAnimar: true });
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
    const fala = new SpeechSynthesisUtterance(CARTOES[estado.termo].termo);
    fala.lang = 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(fala);
  }

  function escolherPalavra(palavra) {
    if (palavra !== 'lighthouse') return avisar('No protótipo, só “lighthouse” tem resposta gravada.');
    estado.termo = 'lighthouse';
    return ir(estado.passo + 1);
  }

  function desfazer() {
    if (!estado.anterior) return;
    Object.assign(estado, estado.anterior, { anterior: null });
    mostrar({ semAnimar: true });
  }

  const ACOES = {
    variante: (d) => recomecar(d.variante),
    recomecar: () => recomecar(),
    ir: (d) => ir(Number(d.ir)),
    ouvir: () => ouvir(),
    frase: (d) => { estado.termo = d.frase; ir(2); },
    palavra: (d) => escolherPalavra(d.palavra),
    estilo: (d) => ajustar({ estilo: d.estilo }),
    semFoto: () => ajustar({ semFoto: true }),
    desfazer: () => desfazer(),
    passoDoAnki: () => avisar('Fora deste protótipo: aqui começa o passo do Anki.'),
  };

  document.addEventListener('click', (evento) => {
    const alvo = evento.target.closest('button');
    if (!alvo) return;
    const nome = Object.keys(ACOES).find((acao) => acao in alvo.dataset);
    if (nome) ACOES[nome](alvo.dataset);
  });

  const doEndereco = /^#([ABC])(\d)$/.exec(location.hash);
  if (doEndereco) {
    estado.variante = doEndereco[1];
    estado.passo = Number(doEndereco[2]);
  }
  mostrar();
})();
