globalThis.Assistente = (() => {
  const DESENHOS = {
    balao: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
    fechar: 'M6 6l12 12M18 6L6 18',
    enviar: 'M5 12h14M13 6l6 6-6 6',
  };
  const PREFIXO_DE_QUEM_CONTA = 'Contei com as minhas palavras: ';
  const SVG = 'http://www.w3.org/2000/svg';

  function peca(tag, classe, ...filhos) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    e.append(...filhos.filter(f => f != null && f !== false));
    return e;
  }
  function desenho(nome) {
    const svg = document.createElementNS(SVG, 'svg'), traco = document.createElementNS(SVG, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    traco.setAttribute('d', DESENHOS[nome]);
    svg.append(traco);
    return svg;
  }
  function botao(classe, conteudo, fazer, rotulo) {
    const b = peca('button', classe, conteudo);
    b.type = 'button';
    if (rotulo) b.setAttribute('aria-label', rotulo);
    b.addEventListener('click', fazer);
    return b;
  }

  function quadroDoVideo(video) {
    const r = video.getBoundingClientRect(), forma = video.videoWidth / video.videoHeight || r.width / r.height;
    const largura = Math.min(r.width, r.height * forma), altura = Math.min(r.height, r.width / forma);
    const esquerda = r.left + (r.width - largura) / 2, topo = r.top + (r.height - altura) / 2;
    return { esquerda, topo, largura, altura, direita: esquerda + largura, pe: topo + altura };
  }

  function ligar({ video, lerFala, guardar, perguntas, servidor }) {
    const casa = peca('div', ''), sombra = casa.attachShadow({ mode: 'open' });
    casa.id = 'pm-assistente';
    sombra.append(peca('style', '', globalThis.ESTILO_DO_ASSISTENTE));

    let aberto = false, tocavaAntes = false, contando = false, explicar = 'pt', visto = 0, fala = null, comServidor = Boolean(servidor), pedidoAtual = 0;
    const turnos = [];

    const abrir = botao('abrir parado', peca('span', '', desenho('balao')), () => mostrar(), 'Perguntar sobre o vídeo (Alt+A)');
    const falaNaTela = peca('p', 'fala'), resposta = peca('div', 'resposta'), pedidos = peca('div', 'pedidos');
    const campo = peca('input', ''), escrever = peca('form', 'escrever', campo, botao('', desenho('enviar'), null, 'Enviar'));
    const exemplo = peca('p', 'exemplo', 'respostas de exemplo');
    const chat = peca('section', 'chat', peca('div', 'topo', falaNaTela, botao('fechar', desenho('fechar'), () => fechar(true), 'Fechar e voltar ao vídeo')), resposta, pedidos, escrever, exemplo);
    escrever.lastElementChild.type = 'submit';
    Object.assign(campo, { type: 'text', maxLength: 240, autocomplete: 'off', enterKeyHint: 'send' });
    chat.setAttribute('role', 'dialog');
    chat.setAttribute('aria-label', 'Perguntar sobre o vídeo');
    resposta.setAttribute('aria-live', 'polite');
    resposta.tabIndex = -1;
    chat.hidden = true;
    sombra.append(abrir, chat);

    async function buscar(rota, corpo) {
      if (comServidor) {
        try {
          const r = await fetch(servidor + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(50000) });
          if (!r.ok) throw new Error(String(r.status));
          const dados = await r.json();
          exemplo.hidden = !dados.exemplo;
          return dados;
        } catch { comServidor = false; }
      }
      exemplo.hidden = false;
      return globalThis.Respostas.responder(rota, corpo);
    }

    function posicionar() {
      const q = quadroDoVideo(video), tela = globalThis.visualViewport, altura = tela?.height || innerHeight;
      const some = q.largura < 160 || q.pe < 40 || q.topo > innerHeight;
      abrir.hidden = aberto || some;
      abrir.style.left = `${Math.min(q.direita, innerWidth) - 50}px`;
      abrir.style.top = `${Math.max(q.topo, 0) + 6}px`;
      if (!aberto) return;
      const embaixo = q.largura < 600 && altura - q.pe >= 230;
      const apertado = !embaixo && q.altura < 460;
      chat.classList.toggle('embaixo', embaixo);
      chat.classList.toggle('apertado', apertado);
      if (embaixo) {
        Object.assign(chat.style, { left: `${q.esquerda}px`, top: `${q.pe}px`, width: `${q.largura}px`, maxHeight: `${altura - q.pe}px` });
        return;
      }
      const largura = Math.min(352, q.largura - 16), topo = Math.max(q.topo, 0) + 8;
      const teto = Math.min(q.pe, altura) - topo - 8, atéALegenda = (lerFala()?.topo ?? Infinity) - topo - 12;
      Object.assign(chat.style, { left: `${(apertado ? innerWidth : q.direita) - largura - 8}px`, top: `${topo}px`, width: `${largura}px`, maxHeight: `${atéALegenda >= (apertado ? 220 : 300) ? Math.min(teto, atéALegenda) : teto}px` });
    }

    function pintarFala() {
      falaNaTela.lang = fala ? 'en' : 'pt-BR';
      if (!fala) { falaNaTela.replaceChildren('O que você quer saber?'); return; }
      const palavras = [];
      falaNaTela.replaceChildren(...fala.texto.split(/([\p{L}’'-]+)/u).map(parte => {
        if (!/\p{L}/u.test(parte)) return parte;
        const b = botao('', parte, () => explicarPalavra(parte, b), `O que quer dizer ${parte}`);
        b.tabIndex = palavras.length ? -1 : 0;
        palavras.push(b);
        return b;
      }));
      falaNaTela.onkeydown = e => {
        const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key], onde = palavras.indexOf(e.target);
        if (!passo || onde < 0) return;
        e.preventDefault();
        const novo = palavras[(onde + passo + palavras.length) % palavras.length];
        for (const b of palavras) b.tabIndex = b === novo ? 0 : -1;
        novo.focus();
      };
    }

    const PRONTOS = {
      explicar: ['Explicar a Frase', () => explicarFrase()],
      contexto: ['Sobre o que é o vídeo?', () => contexto()],
      palavras: ['Palavras difíceis', () => palavrasDificeis()],
      perguntas: ['Me faça perguntas', () => escolherQuantas()],
      contar: ['Contar o que vi', () => contar()],
    };
    function pintarPedidos(usado) {
      const nomes = ['palavras', 'perguntas', 'contar'];
      if (!jaVistas().length) nomes.splice(1);
      if (video.ended) nomes.reverse();
      else nomes.unshift(fala ? 'explicar' : 'contexto');
      pedidos.hidden = false;
      escrever.hidden = false;
      pedidos.replaceChildren(...nomes.filter(n => n !== usado).map(n => botao('pedido', PRONTOS[n][0], PRONTOS[n][1])));
    }

    function responder(...conteudo) {
      resposta.replaceChildren(...conteudo.filter(Boolean));
      resposta.scrollTop = 0;
      posicionar();
    }
    function turno(pedido, usado) {
      contando = false;
      campo.placeholder = 'Pergunte ou peça';
      for (const b of falaNaTela.querySelectorAll('[aria-pressed]')) b.removeAttribute('aria-pressed');
      const tinhaOFoco = pedidos.contains(sombra.activeElement) || resposta.contains(sombra.activeElement);
      pintarPedidos(usado);
      const meu = peca('p', 'meu', pedido), numero = ++pedidoAtual;
      responder(meu, peca('p', 'espera', 'Um instante…'));
      if (tinhaOFoco) resposta.focus({ preventScroll: true });
      return { valeAinda: () => numero === pedidoAtual, por: (...conteudo) => { if (numero === pedidoAtual) responder(meu, ...conteudo); } };
    }
    const falhou = (t, r, denovo) => t.por(peca('p', '', r.motivo || 'Não deu para responder agora.'), botao('pedido', 'Tentar de novo', denovo));
    const corpoDoPedido = texto => ({ texto, tempo: visto, fala_de: fala?.de ?? null, explicar, nivel: 'iniciante', turnos: turnos.slice(-3) });

    async function pedir(texto, mostrado = texto, usado) {
      const t = turno(mostrado, usado), r = await buscar('/assistente', corpoDoPedido(texto));
      if (!t.valeAinda()) return;
      if (!r.ok) { falhou(t, r, () => pedir(texto, mostrado, usado)); return; }
      if (r.acao) { agir(r.acao, t); return; }
      turnos.push({ ele: texto, voce: r.resposta });
      t.por(peca('p', '', r.resposta));
    }
    const explicarFrase = () => pedir(`Explique esta fala inteira, nesta cena: “${fala.texto}”`, 'Explicar a Frase', 'explicar');
    function explicarPalavra(palavra, b) {
      pedir(`O que quer dizer “${palavra}” nesta fala: ${fala.texto}`, palavra);
      b.setAttribute('aria-pressed', 'true');
    }

    async function contexto() {
      const t = turno('Sobre o que é o vídeo?', 'contexto'), r = await buscar('/contexto', { explicar });
      r.ok ? t.por(peca('p', '', r.contexto)) : falhou(t, r, contexto);
    }
    async function palavrasDificeis() {
      const t = turno('Palavras difíceis', 'palavras'), r = await buscar('/palavras', { nivel: 'iniciante' });
      if (!r.ok) { falhou(t, r, palavrasDificeis); return; }
      const daqui = r.palavras.filter(p => p.ate >= video.currentTime), usar = (daqui.length ? daqui : r.palavras).slice(0, 5);
      t.por(peca('p', '', daqui.length ? 'Preste atenção nestas, daqui para a frente:' : 'As que apareceram no vídeo:'), peca('dl', '', ...usar.flatMap(p => {
        const dt = peca('dt', '', p.palavra);
        dt.lang = 'en';
        return [dt, peca('dd', '', explicar === 'pt' ? p.pt : p.en)];
      })));
    }

    const jaVistas = () => perguntas.filter(p => p.ate <= visto + 0.5);
    function escolherQuantas() {
      const t = turno('Me faça perguntas', 'perguntas'), total = jaVistas().length;
      if (total < 2) { fazerPerguntas(1, t); return; }
      const quantias = [...new Set([1, Math.min(3, total), total])];
      t.por(peca('p', '', 'Quantas?'), peca('div', 'linha', ...quantias.map(n => botao('pedido', String(n), () => fazerPerguntas(n, t)))));
      resposta.querySelector('.pedido').focus({ preventScroll: true });
    }
    function fazerPerguntas(quantas, t) {
      const usar = jaVistas().slice(-quantas), erradas = [];
      if (!usar.length) { t.por(peca('p', '', 'Ainda é cedo. Veja mais um pouco e peça de novo.')); return; }
      exemplo.hidden = false;
      const fim = () => {
        pintarFala();
        pintarPedidos('perguntas');
        t.por(peca('p', '', `Você acertou ${usar.length - erradas.length} de ${usar.length}.`), ...erradas.map(p => botao('pedido', `Rever: ${p.fala}`, () => verACena(p.de))));
        resposta.focus({ preventScroll: true });
      };
      const mostrarPergunta = i => {
        const p = usar[i], opcoes = p.opcoes.map((o, n) => botao('opcao', o, () => {
          for (const b of opcoes) b.disabled = true;
          opcoes[p.certa].classList.add('certa');
          if (n !== p.certa) { opcoes[n].classList.add('errada'); erradas.push(p); }
          const seguir = botao('pedido', i + 1 < usar.length ? 'Próxima' : 'Ver o resultado', () => (i + 1 < usar.length ? mostrarPergunta(i + 1) : fim()));
          resposta.append(peca('p', '', n === p.certa ? 'Isso.' : `Era “${p.opcoes[p.certa]}”.`), seguir);
          seguir.focus();
        }));
        pedidos.hidden = escrever.hidden = true;
        falaNaTela.lang = 'pt-BR';
        falaNaTela.replaceChildren(`${i + 1} de ${usar.length}`);
        responder(peca('p', '', p.pergunta), ...opcoes);
        opcoes[0].focus({ preventScroll: true });
      };
      mostrarPergunta(0);
    }

    function contar() {
      const t = turno('Contar o que vi', 'contar');
      t.por(peca('p', '', 'Conte o que você entendeu até aqui, em português ou em inglês.'));
      contando = true;
      campo.placeholder = 'Conte do seu jeito';
      campo.focus({ preventScroll: true });
    }

    function verACena(de) {
      video.currentTime = Math.max(0, de - 0.2);
      video.play().catch(() => {});
      fechar(false);
    }
    const ACOES = {
      perguntas: (a, t) => fazerPerguntas(Math.min(a.quantas, Math.max(1, jaVistas().length)), t),
      palavras: () => palavrasDificeis(),
      preparar: () => palavrasDificeis(),
      contexto: () => contexto(),
      contar: () => contar(),
      cena: a => verACena(a.de),
      progresso: (a, t) => t.por(peca('p', '', 'Isso fica no painel do PerpetualMiner, não aqui no vídeo.')),
      ajustar: (a, t) => { if (a.lingua) explicar = a.lingua; t.por(peca('p', '', a.lingua === 'en' ? 'Pronto: agora explico em inglês simples.' : 'Pronto: agora explico em português.')); },
      guardar_frase: async (a, t) => t.por(peca('p', '', await guardar(a.frase))),
    };
    const agir = (acao, t) => ACOES[acao.nome](acao, t);

    function mostrar() {
      if (aberto) return;
      tocavaAntes = !video.paused && !video.ended;
      video.pause();
      aberto = true;
      fala = lerFala() || fala;
      chat.hidden = false;
      campo.value = '';
      contando = false;
      campo.placeholder = 'Pergunte ou peça';
      pintarFala();
      pintarPedidos();
      responder();
      pedidos.firstElementChild.focus({ preventScroll: true });
    }
    function fechar(retomar) {
      if (!aberto) return;
      aberto = false;
      pedidoAtual++;
      chat.hidden = true;
      posicionar();
      abrir.focus({ preventScroll: true });
      if (retomar && tocavaAntes) video.play().catch(() => {});
    }

    escrever.addEventListener('submit', e => {
      e.preventDefault();
      const texto = campo.value.trim();
      if (!texto) return;
      campo.value = '';
      contando ? pedir(PREFIXO_DE_QUEM_CONTA + texto, texto, 'contar') : pedir(texto);
    });
    for (const tipo of ['keydown', 'keyup', 'keypress', 'click', 'pointerdown', 'dblclick']) {
      sombra.addEventListener(tipo, e => {
        if (tipo === 'keydown' && e.key === 'Escape' && aberto) { e.preventDefault(); fechar(true); }
        if (!(e.altKey && e.code === 'KeyA')) e.stopPropagation();
      });
    }
    globalThis.addEventListener('keydown', e => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== 'KeyA') return;
      e.preventDefault();
      aberto ? fechar(true) : mostrar();
    }, true);
    video.addEventListener('play', () => { abrir.classList.remove('parado'); fechar(false); });
    video.addEventListener('pause', () => abrir.classList.add('parado'));
    video.addEventListener('timeupdate', () => {
      visto = Math.max(visto, video.currentTime);
      fala = aberto ? fala : lerFala() || fala;
    });
    video.addEventListener('seeked', () => { if (!aberto) fala = lerFala(); });
    video.addEventListener('loadedmetadata', posicionar);
    new ResizeObserver(posicionar).observe(video);
    for (const alvo of [globalThis, globalThis.visualViewport].filter(Boolean)) for (const tipo of ['resize', 'scroll']) alvo.addEventListener(tipo, posicionar, { passive: true });
    document.addEventListener('fullscreenchange', () => {
      const cheia = document.fullscreenElement;
      (cheia && cheia !== video ? cheia : document.documentElement).append(casa);
      posicionar();
    });
    document.documentElement.append(casa);
    posicionar();
    return casa;
  }

  return { ligar, quadroDoVideo };
})();
