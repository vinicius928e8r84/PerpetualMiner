'use strict';

(() => {
  const QUANTIDADES = [2, 4, 6];
  const PEDIDO_DO_RESUMO = 'Resuma o que aconteceu no vídeo, do começo ao fim.';
  const LARGURA_DE_CELULAR = 700;
  const FOLGA = 16;
  const ALTURA_DOS_CONTROLES_DO_SITE = 88;
  const PRAZO = 50_000;
  const SEM_RESPOSTA = 'Não deu para responder agora.';

  const ESTILO = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; }
    [hidden] { display: none !important; }
    .botao, .folha { position: fixed; pointer-events: auto; font: 500 16px/1.45 Manrope, system-ui, sans-serif; color: #F2EEE6; letter-spacing: 0; }
    button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; touch-action: manipulation; }
    button:focus-visible { outline: 3px solid #F2EEE6; outline-offset: 2px; }
    .botao { min-height: 48px; padding: 0 20px; border-radius: 12px; background: #F5B83D; color: #1A1204; font-weight: 700; }
    .folha { display: flex; flex-direction: column; background: #1B1A17; }
    .folha.ao-lado { border-left: 1px solid #302D27; }
    .topo { display: flex; align-items: center; justify-content: space-between; min-height: 52px; padding: 4px 4px 0 20px; color: #A89F90; font-size: 14px; }
    .fechar { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 12px; }
    .fechar svg { width: 20px; height: 20px; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
    .meio { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 20px 16px; overscroll-behavior: contain; }
    .meio p + p { margin-top: 8px; }
    h2 { font-size: 20px; line-height: 1.3; font-weight: 700; text-wrap: balance; outline: none; }
    .meio h2 + * { margin-top: 12px; }
    .topo h2 { color: #F2EEE6; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin-top: 20px; padding-top: 16px; border-top: 1px solid #302D27; }
    dt { font-weight: 700; color: #F5B83D; }
    dd { overflow-wrap: anywhere; }
    .opcao { display: flex; gap: 12px; align-items: center; width: 100%; min-height: 52px; padding: 8px 16px; margin-top: 8px; border: 1px solid #736B5D; border-radius: 12px; text-align: left; }
    .opcao i { flex: none; width: 16px; font-style: normal; font-weight: 700; color: #A89F90; text-align: center; }
    .opcao:disabled { cursor: default; color: #A89F90; border-color: #302D27; }
    .opcao.certa { color: #F2EEE6; border-color: #6FCF8E; } .opcao.certa i { color: #6FCF8E; }
    .opcao.errada { color: #F2EEE6; border-color: #FF7A66; } .opcao.errada i { color: #FF7A66; }
    .fala { margin-top: 16px; font-size: 16px; color: #F2EEE6; }
    .rever { margin-top: 20px; } .rever b { display: block; font-weight: 500; color: #A89F90; }
    .pe { padding: 12px 20px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid #302D27; }
    .pe:empty { display: none; }
    .acao { width: 100%; min-height: 48px; border-radius: 12px; background: #F5B83D; color: #1A1204; font-weight: 700; }
    .quantas { display: flex; align-items: center; gap: 8px; } .quantas span { flex: 1; }
    .quantas button { width: 56px; min-height: 48px; border-radius: 12px; background: #F5B83D; color: #1A1204; font-weight: 700; }
    .exemplo { padding: 0 20px 8px; font-size: 12px; color: #A89F90; }
    .pe + .exemplo { padding-bottom: calc(8px + env(safe-area-inset-bottom)); }
    @media (hover: hover) { .opcao:enabled:hover { background: #262420; } .fechar:hover { background: #262420; } }
    @media (prefers-reduced-motion: no-preference) { .folha { animation: entrar .16s ease-out; } @keyframes entrar { from { opacity: 0; transform: translateY(8px); } } }
  `;

  const normal = texto => String(texto || '').replace(/\s+/g, ' ').trim();
  const peca = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
  const botao = (className, texto, onclick) => peca('button', { type: 'button', className, onclick }, texto);
  const emIngles = e => { e.lang = 'en'; return e; };

  function respostaGravada(rota, corpo) {
    const G = globalThis.RESPOSTAS_DE_EXEMPLO;
    const comFala = ({ fala, ...resto }) => { const [de, ate, texto] = G.falas[fala]; return { ...resto, de, ate, fala: texto }; };
    if (rota === '/contexto') return { ok: true, contexto: G.contexto };
    if (rota === '/palavras') return { ok: true, palavras: G.palavras.map(comFala) };
    if (rota === '/quiz-longo') return { ok: true, perguntas: G.perguntas.map(comFala) };
    const quantas = /\d+/.exec(corpo.texto);
    if (quantas) return { ok: true, acao: { nome: 'perguntas', quantas: Number(quantas[0]) }, resposta: '' };
    return { ok: true, acao: null, resposta: G.resumo.filter(([de]) => de <= corpo.tempo).map(([, texto]) => texto).join(' ') };
  }

  function ligar({ video, lerLegenda, servidor }) {
    const vistas = new Map();
    const host = peca('pm-fim-do-video');
    const sombra = host.attachShadow({ mode: 'open' });
    const convite = botao('botao', 'Ver o resumo', () => abrir());
    const topo = peca('span');
    const fechar = botao('fechar', '', () => fecharFolha());
    fechar.setAttribute('aria-label', 'Fechar');
    fechar.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>';
    const meio = peca('div', { className: 'meio' });
    const pe = peca('div', { className: 'pe' });
    const exemplo = peca('p', { className: 'exemplo', textContent: 'respostas de exemplo', hidden: true });
    const folha = peca('section', { className: 'folha', hidden: true }, peca('div', { className: 'topo' }, topo, fechar), meio, pe, exemplo);
    folha.setAttribute('role', 'dialog');
    folha.setAttribute('aria-label', 'Resumo do vídeo');
    convite.hidden = true;
    sombra.append(peca('style', { textContent: ESTILO }), convite, folha);
    host.style.cssText = 'all: initial !important; position: fixed !important; inset: 0 auto auto 0 !important; z-index: 2147483647 !important;';

    let resumoPronto = null;
    let vez = 0;

    async function pedir(rota, corpo) {
      if (servidor !== null) {
        try {
          const r = await fetch(servidor + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(PRAZO) });
          if (r.ok) { const dados = await r.json(); if (dados.exemplo) exemplo.hidden = false; return dados; }
        } catch {}
      }
      exemplo.hidden = false;
      return respostaGravada(rota, corpo);
    }

    const pedirAoAssistente = texto => pedir('/assistente', {
      texto, tempo: video.currentTime, explicar: 'pt', nivel: 'iniciante', turnos: [], fala_de: [...vistas.values()].at(-1),
    });
    const apareceu = ({ fala }) => vistas.has(normal(fala));

    function anotar() {
      if (video.paused && !video.ended) return;
      const texto = normal(lerLegenda());
      if (texto && !vistas.has(texto)) vistas.set(texto, video.currentTime);
    }

    function colocar() {
      const v = video.getBoundingClientRect();
      const celular = innerWidth < LARGURA_DE_CELULAR;
      const cabeEmbaixo = celular && innerHeight - v.bottom >= 260;
      const base = Math.min(v.bottom, innerHeight);
      const direita = Math.max(0, innerWidth - v.right);
      convite.style.cssText = cabeEmbaixo
        ? `left:${FOLGA}px; right:${FOLGA}px; top:${v.bottom + FOLGA}px`
        : `left:${v.left + v.width / 2}px; translate:-50% 0; bottom:${innerHeight - base + ALTURA_DOS_CONTROLES_DO_SITE}px`;
      const largura = Math.min(360, v.width);
      folha.classList.toggle('ao-lado', !cabeEmbaixo);
      folha.style.cssText = cabeEmbaixo
        ? `left:0; right:0; top:${v.bottom}px; bottom:0`
        : `right:${direita}px; width:${largura}px; top:${Math.max(0, v.top)}px; bottom:${innerHeight - base}px`;
    }

    function mostrarConvite() {
      const tela = document.fullscreenElement;
      (tela && tela !== video ? tela : document.documentElement).append(host);
      colocar();
      convite.hidden = false;
    }

    function sumir() { vez += 1; convite.hidden = folha.hidden = true; }
    function fecharFolha() { vez += 1; folha.hidden = true; mostrarConvite(); convite.focus({ preventScroll: true }); }

    function pintar(titulo, conteudo, acao = [], foco = null) {
      topo.replaceChildren(titulo || conteudo.shift());
      meio.replaceChildren(...conteudo);
      pe.replaceChildren(...acao);
      meio.scrollTop = 0;
      (foco || folha.querySelector('h2')).focus({ preventScroll: true });
    }
    const tituloDaVista = texto => peca('h2', { tabIndex: -1, textContent: texto });
    const esperar = texto => pintar('', [tituloDaVista(texto)]);
    const falhou = (motivo, deNovo) => { const b = botao('acao', 'Tentar de novo', deNovo); pintar('', [tituloDaVista(motivo || SEM_RESPOSTA)], [b], b); };

    async function abrir() {
      convite.hidden = true;
      folha.hidden = false;
      colocar();
      if (resumoPronto) { mostrarResumo(); return; }
      const minha = ++vez;
      esperar('Lendo as falas que você viu…');
      const [contexto, resumo, palavras] = await Promise.all([pedir('/contexto', { explicar: 'pt' }), pedirAoAssistente(PEDIDO_DO_RESUMO), pedir('/palavras', { nivel: 'iniciante' })]);
      if (minha !== vez) return;
      if (!resumo.ok || !resumo.resposta) { falhou(resumo.motivo, abrir); return; }
      resumoPronto = { textos: [contexto.contexto, resumo.resposta].filter(Boolean), palavras: (palavras.palavras || []).filter(apareceu) };
      mostrarResumo();
    }

    function mostrarResumo() {
      const { textos, palavras } = resumoPronto;
      const lista = peca('dl', {}, ...palavras.flatMap(p => [emIngles(peca('dt', { textContent: p.palavra })), peca('dd', { textContent: p.pt })]));
      const quero = botao('acao', 'Quero perguntas', escolherQuantas);
      pintar('', [tituloDaVista('O que aconteceu'), ...textos.map(t => peca('p', { textContent: t })), ...(palavras.length ? [lista] : [])], [quero], quero);
    }

    function escolherQuantas() {
      const opcoes = QUANTIDADES.map(n => { const b = botao('', String(n), () => comecar(n)); b.setAttribute('aria-label', `${n} perguntas`); return b; });
      pe.replaceChildren(peca('div', { className: 'quantas' }, peca('span', { textContent: 'Quantas?' }), ...opcoes));
      opcoes[0].focus({ preventScroll: true });
    }

    async function comecar(n) {
      const minha = ++vez;
      esperar('Preparando as perguntas…');
      const pedido = await pedirAoAssistente(`Faça ${n} perguntas para eu ver se entendi a história.`);
      const quiz = pedido.ok && pedido.acao?.nome === 'perguntas' ? await pedir('/quiz-longo', { nivel: 'iniciante' }) : pedido;
      if (minha !== vez) return;
      const boas = (quiz.perguntas || []).filter(apareceu);
      if (!boas.length) { falhou(quiz.motivo, () => comecar(n)); return; }
      const quantas = Math.min(pedido.acao.quantas, boas.length);
      perguntar(Array.from({ length: quantas }, (_, i) => boas[Math.floor((i + 0.5) * boas.length / quantas)]), 0, []);
    }

    function perguntar(perguntas, i, dadas) {
      const p = perguntas[i];
      const dada = dadas[i];
      const respondeu = dada !== undefined;
      const marca = n => (respondeu && n === p.certa ? ['certa', '✓', 'Resposta certa: '] : n === dada ? ['errada', '✕', 'Sua resposta: '] : ['', String(n + 1), '']);
      const opcoes = p.pt.opcoes.map((texto, n) => {
        const [classe, sinal, dito] = marca(n);
        const b = peca('button', { type: 'button', className: `opcao ${classe}`, disabled: respondeu, onclick: () => perguntar(perguntas, i, [...dadas, n]) }, peca('i', { textContent: sinal }), texto);
        if (dito) b.setAttribute('aria-label', dito + texto);
        return b;
      });
      const ultima = i + 1 === perguntas.length;
      const seguir = botao('acao', ultima ? 'Terminar' : 'Próxima', () => (ultima ? terminar(perguntas, dadas) : perguntar(perguntas, i + 1, dadas)));
      const fala = emIngles(peca('p', { className: 'fala', textContent: `“${p.fala}”` }));
      pintar(`${i + 1} de ${perguntas.length}`, [tituloDaVista(p.pt.pergunta), ...opcoes, ...(respondeu ? [fala] : [])], respondeu ? [seguir] : [], respondeu ? seguir : null);
    }

    function terminar(perguntas, dadas) {
      const erradas = perguntas.filter((p, i) => dadas[i] !== p.certa);
      const voltar = botao('acao', 'Voltar ao resumo', mostrarResumo);
      pintar('', [tituloDaVista(`Você acertou ${perguntas.length - erradas.length} de ${perguntas.length}`),
        ...erradas.map(p => peca('p', { className: 'rever' }, peca('b', { textContent: p.pt.pergunta }), p.pt.opcoes[p.certa]))], [voltar], voltar);
    }

    const botaoDoNumero = tecla => [...sombra.querySelectorAll('.opcao:enabled')][tecla - 1]
      || [...sombra.querySelectorAll('.quantas button')].find(b => b.textContent === tecla);

    function focoLivreOuNoPlayer() {
      const foco = document.activeElement || document.body;
      return foco === document.body || foco.contains(video);
    }

    function acaoDaTecla(tecla, naFolha) {
      if (tecla === 'Escape') return folha.hidden ? null : fecharFolha;
      if (naFolha) { const alvo = /^[1-9]$/.test(tecla) && botaoDoNumero(tecla); return alvo ? () => alvo.click() : null; }
      return tecla === 'Enter' && !convite.hidden && focoLivreOuNoPlayer() ? abrir : null;
    }

    const teclaSozinha = e => e.type === 'keydown' && ![e.repeat, e.ctrlKey, e.metaKey, e.altKey].some(Boolean);

    function tecla(e) {
      const naFolha = e.composedPath().includes(host);
      const acao = teclaSozinha(e) ? acaoDaTecla(e.key, naFolha) : null;
      if (naFolha || acao) e.stopImmediatePropagation();
      if (!acao) return;
      e.preventDefault();
      acao();
    }

    video.addEventListener('timeupdate', anotar);
    video.addEventListener('play', () => { if (!host.isConnected) return; sumir(); });
    video.addEventListener('ended', () => { resumoPronto = null; if (vistas.size) mostrarConvite(); });
    video.addEventListener('emptied', () => { vistas.clear(); resumoPronto = null; sumir(); });
    for (const tipo of ['keydown', 'keyup', 'keypress']) window.addEventListener(tipo, tecla, true);
    for (const tipo of ['click', 'dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend']) host.addEventListener(tipo, e => e.stopPropagation(), { passive: true });
    for (const tipo of ['resize', 'scroll']) window.addEventListener(tipo, () => { if (!convite.hidden || !folha.hidden) colocar(); }, { passive: true, capture: true });
  }

  globalThis.FimDoVideo = Object.freeze({ ligar });
})();
