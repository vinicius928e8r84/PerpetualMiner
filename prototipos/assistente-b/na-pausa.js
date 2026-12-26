'use strict';
{
  const PALAVRA = /[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu;
  const TOQUE = matchMedia('(pointer: coarse)').matches;
  const RESPIRO = 8;

  function peca(nome, atributos = {}, ...filhos) {
    const e = Object.assign(document.createElement(nome), atributos);
    e.append(...filhos);
    return e;
  }

  function palavrasDe(elemento) {
    const achadas = [];
    const nos = document.createTreeWalker(elemento, NodeFilter.SHOW_TEXT);
    while (nos.nextNode()) {
      for (const p of nos.currentNode.data.matchAll(PALAVRA)) {
        const trecho = document.createRange();
        trecho.setStart(nos.currentNode, p.index);
        trecho.setEnd(nos.currentNode, p.index + p[0].length);
        achadas.push({ texto: p[0], area: trecho.getBoundingClientRect() });
      }
    }
    return achadas;
  }

  function areaDaImagem(video) {
    const r = video.getBoundingClientRect();
    if (!video.videoWidth) return r;
    const escala = Math.min(r.width / video.videoWidth, r.height / video.videoHeight);
    const largura = video.videoWidth * escala, altura = video.videoHeight * escala;
    return new DOMRect(r.left + (r.width - largura) / 2, r.top + (r.height - altura) / 2, largura, altura);
  }

  const soLetras = t => t.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
  const cruza = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

  function ligar({ video, lerLegenda, estilo, foraDaImagem = false, folga = RESPIRO }) {
    const anfitriao = peca('div', { id: 'pm-na-pausa' });
    const sombra = anfitriao.attachShadow({ mode: 'open' });
    const miolo = peca('div', { role: 'status' });
    const dica = peca('button', { type: 'button', className: 'dica' });
    const caixa = peca('div', { className: 'caixa', hidden: true }, miolo, dica);
    const marca = peca('div', { className: 'marca', hidden: true });
    sombra.append(peca('link', { rel: 'stylesheet', href: estilo }), caixa, marca);
    let vez = 0, tela = '', escolhas = [], palavraAtual = -1, tocouNaPalavra = false, visto = 0, prontas = null, jaTocou = false, semServidor = location.protocol === 'file:', deExemplo = true;

    async function pedir(rota, corpo) {
      const guardado = () => Gravadas.responder(rota, corpo);
      if (semServidor) return guardado();
      try {
        const r = await fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error(r.status);
        return await r.json();
      } catch {
        semServidor = true;
        return guardado();
      }
    }
    const legendaNaTela = () => { const l = lerLegenda(); return l && l.texto && l.elemento?.isConnected ? l : null; };
    const falaEm = () => {
      const l = legendaNaTela();
      return l && Gravadas.FALAS.find(f => soLetras(f.fala) === soLetras(l.texto));
    };
    const pedirAoAssistente = texto => pedir('/assistente', { texto, tempo: Math.max(visto, video.currentTime), fala_de: falaEm()?.de, explicar: 'pt', nivel: 'iniciante', turnos: [] });

    function lugar() {
      const casa = document.fullscreenElement && document.fullscreenElement !== video ? document.fullscreenElement : document.documentElement;
      if (anfitriao.parentNode !== casa) casa.append(anfitriao);
      if (caixa.hidden) return;
      const v = areaDaImagem(video), l = legendaNaTela()?.elemento.getBoundingClientRect();
      const largura = Math.min(v.width - 2 * RESPIRO, 620);
      caixa.style.maxWidth = `${largura}px`;
      caixa.style.maxHeight = 'none';
      const altura = caixa.offsetHeight, sobra = innerHeight - v.bottom;
      const embaixo = foraDaImagem && sobra >= Math.min(altura, 180) + 2 * RESPIRO;
      const base = l ? l.top - folga : v.bottom - v.height * .1;
      const topo = embaixo ? v.bottom + RESPIRO : Math.max(v.top + RESPIRO, base - altura);
      caixa.style.maxHeight = `${embaixo ? sobra - 2 * RESPIRO : base - topo}px`;
      caixa.style.top = `${topo}px`;
      caixa.style.left = `${v.left + (v.width - caixa.offsetWidth) / 2}px`;
      const p = palavraAtual >= 0 && l ? palavrasDe(legendaNaTela().elemento)[palavraAtual] : null;
      marca.hidden = !p;
      if (p) Object.assign(marca.style, { left: `${p.area.left}px`, top: `${p.area.top}px`, width: `${p.area.width}px`, height: `${p.area.height + 2}px` });
    }

    function mostrar(nome, ...conteudo) {
      tela = nome;
      const nota = deExemplo && ['resposta', 'pergunta'].includes(nome) ? 'respostas de exemplo · ' : '';
      const ensina = nome === 'resposta' && !jaTocou && legendaNaTela();
      const convite = nome === 'pedidos' ? [TOQUE ? 'Fechar' : peca('kbd', {}, 'Esc'), TOQUE ? '' : ' fecha']
        : TOQUE ? [nome === 'nada' ? 'Toque aqui para pedir' : ensina ? 'toque numa palavra, ou aqui para pedir mais' : 'toque aqui para pedir mais'] : [ensina ? 'toque numa palavra · ' : '', peca('kbd', {}, 'P'), nome === 'nada' ? ' pedidos' : ' pedir mais'];
      miolo.replaceChildren(...conteudo);
      dica.replaceChildren(nota, ...convite);
      caixa.classList.toggle('so-dica', nome === 'nada');
      caixa.hidden = false;
      lugar();
    }
    function fechar() {
      vez += 1; tela = ''; escolhas = []; palavraAtual = -1;
      caixa.hidden = marca.hidden = true;
      if (sombra.activeElement) sombra.activeElement.blur();
    }
    const soADica = () => { vez += 1; escolhas = []; palavraAtual = -1; mostrar('nada'); };

    async function responder(promessa, pintar) {
      const minha = ++vez;
      escolhas = [];
      const espera = setTimeout(() => { if (minha === vez) mostrar('espera', 'Pensando…'); }, 150);
      const r = await promessa;
      clearTimeout(espera);
      if (minha !== vez) return;
      deExemplo = r.exemplo === true;
      if (r.ok) pintar(r);
      else mostrar('resposta', r.motivo || 'Não deu para responder agora.');
    }
    const explicarFrase = l => { palavraAtual = -1; return responder(pedirAoAssistente(`O que quer dizer esta Frase nesta cena? “${l.texto}”`), r => mostrar('resposta', r.resposta || 'Não deu para explicar agora.')); };

    function explicarPalavra(l, i) {
      const palavra = palavrasDe(l.elemento)[i].texto;
      palavraAtual = i;
      jaTocou = true;
      const pronta = prontas?.find(p => p.palavra === palavra.toLowerCase() && soLetras(p.fala) === soLetras(l.texto));
      const pintar = texto => mostrar('resposta', peca('b', {}, `${palavra}: `), texto);
      if (pronta && !deExemplo) { vez += 1; pintar(pronta.pt); return; }
      responder(pedirAoAssistente(`O que é “${palavra}” aqui? A Frase é “${l.texto}”`), r => pintar(r.resposta || 'Não deu para explicar agora.'));
    }

    function listar(nome, titulo, opcoes) {
      escolhas = opcoes.map(([, fazer]) => fazer);
      const lista = peca('ol', {}, ...opcoes.map(([texto], i) => {
        const b = peca('button', { type: 'button' }, peca('kbd', {}, String(i + 1)), texto);
        b.addEventListener('click', () => escolhas[i]?.());
        return peca('li', {}, b);
      }));
      mostrar(nome, ...(titulo ? [peca('p', { className: 'titulo' }, titulo)] : []), lista);
    }
    function abrirPedidos() {
      vez += 1; palavraAtual = -1;
      listar('pedidos', '', [['Do que se trata', contexto], ['Palavras difíceis', palavrasDificeis], ['Contar o que entendi', contar], ['Me fazer perguntas', quantasPerguntas]]);
    }
    const contexto = () => responder(pedir('/contexto', { explicar: 'pt' }), r => mostrar('resposta', r.contexto));
    const palavrasDificeis = () => responder(pedir('/palavras', { nivel: 'iniciante' }), r => {
      prontas = r.palavras;
      const daqui = r.palavras.filter(p => p.ate > video.currentTime);
      mostrar('resposta', peca('dl', {}, ...(daqui.length ? daqui : r.palavras).slice(0, 4).flatMap(p => [peca('dt', { lang: 'en' }, p.palavra), peca('dd', {}, p.pt)])));
    });
    function contar() {
      escolhas = [];
      const campo = peca('input', { type: 'text', maxLength: 200, autocomplete: 'off' });
      campo.setAttribute('aria-label', 'O que você entendeu até aqui');
      const forma = peca('form', {}, campo, peca('button', {}, 'Enviar'));
      forma.addEventListener('submit', e => {
        e.preventDefault();
        const texto = campo.value.trim();
        if (texto) responder(pedirAoAssistente(`Entendi assim: “${texto}”. O que acertei e o que faltou?`), r => mostrar('resposta', r.resposta || 'Não deu para responder agora.'));
      });
      mostrar('contar', peca('p', { className: 'titulo' }, 'O que você entendeu até aqui?'), forma);
      campo.focus();
    }
    function quantasPerguntas() {
      const ate = Gravadas.PERGUNTAS.filter(p => p.depois <= visto + .3);
      if (!ate.length) { vez += 1; mostrar('resposta', 'Veja mais um pouco do vídeo e peça de novo.'); return; }
      listar('quantas', 'Quantas?', ate.map((_, i) => [i ? `${i + 1} perguntas` : '1 pergunta', () => responder(pedirAoAssistente(`Quero ${i + 1} pergunta${i ? 's' : ''} sobre o que já vi.`), r => perguntar(ate.slice(0, Math.min(r.acao?.quantas || i + 1, ate.length)), 0, 0))]));
    }
    function perguntar(perguntas, i, certas) {
      const p = perguntas[i];
      deExemplo = true;
      listar('pergunta', `${i + 1} de ${perguntas.length}. ${p.pergunta}`, p.opcoes.map((texto, n) => [texto, () => {
        const agora = certas + (n === p.certa), ultima = i + 1 === perguntas.length;
        listar('pergunta', `${n === p.certa ? 'Isso.' : `Não: ${p.opcoes[p.certa].toLowerCase()}.`} “${p.fala}”`, [[ultima ? 'Terminar' : 'Próxima', () => {
          if (ultima) { vez += 1; escolhas = []; mostrar('resposta', `Você acertou ${agora} de ${perguntas.length}.`); } else perguntar(perguntas, i + 1, agora);
        }]]);
      }]));
    }

    video.addEventListener('pause', () => {
      if (video.seeking) return;
      const l = legendaNaTela();
      if (tocouNaPalavra) tocouNaPalavra = false;
      else if (l && !video.ended) explicarFrase(l);
      else soADica();
    });
    video.addEventListener('play', fechar);
    video.addEventListener('seeked', () => { if (video.paused && !caixa.hidden) requestAnimationFrame(soADica); });
    video.addEventListener('playing', async () => { if (!prontas) { prontas = []; const r = await pedir('/palavras', { nivel: 'iniciante' }); prontas = r.palavras || []; } }, { once: true });
    dica.addEventListener('click', () => (tela === 'pedidos' ? soADica() : abrirPedidos()));

    document.addEventListener('click', e => {
      const l = e.composedPath().includes(anfitriao) ? null : legendaNaTela();
      if (!l) return;
      const margem = TOQUE ? 10 : 3;
      const i = palavrasDe(l.elemento).findIndex(({ area }) => e.clientX >= area.left - 3 && e.clientX <= area.right + 3 && e.clientY >= area.top - margem && e.clientY <= area.bottom + margem);
      if (i < 0) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (!video.paused) { tocouNaPalavra = true; video.pause(); }
      explicarPalavra(l, i);
    }, true);

    window.addEventListener('keydown', e => {
      if (caixa.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      const escrevendo = e.composedPath()[0].matches?.('input, textarea, [contenteditable]');
      const daqui = e.composedPath().includes(anfitriao);
      const consumir = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      if (e.key === 'Escape') { consumir(); soADica(); return; }
      if (escrevendo) { if (daqui) e.stopImmediatePropagation(); return; }
      if (e.key.toLowerCase() === 'p') { consumir(); abrirPedidos(); return; }
      if (escolhas[+e.key - 1]) { consumir(); escolhas[+e.key - 1](); return; }
      const l = legendaNaTela();
      if (l && ['ArrowLeft', 'ArrowRight'].includes(e.key) && tela !== 'nada') {
        const quantas = palavrasDe(l.elemento).length;
        consumir();
        explicarPalavra(l, e.key === 'ArrowRight' ? (palavraAtual + 1) % quantas : (Math.max(palavraAtual, 0) - 1 + quantas) % quantas);
      } else if (daqui && ['Enter', ' '].includes(e.key)) e.stopImmediatePropagation();
    }, true);

    setInterval(() => { if (!video.paused) visto = Math.max(visto, video.currentTime); lugar(); }, 200);
    for (const nome of ['resize', 'scroll', 'fullscreenchange']) addEventListener(nome, lugar, true);
    if (video.paused) soADica();
    lugar();
    return { coberto: () => { const v = areaDaImagem(video); return caixa.hidden ? 0 : 100 * cruza(caixa.getBoundingClientRect(), v) / (v.width * v.height); } };
  }

  globalThis.NaPausa = { ligar };
}
