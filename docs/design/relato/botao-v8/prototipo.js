/*
  PROTÓTIPO DESCARTÁVEL (#958, v8). Não é código da extensão e não vai para a main.

  Cada tela em telas/ é o DOM de verdade da extensão (gravado pelos testes visuais, ver captura/LEIA-ME.md),
  sem os scripts dela. Este arquivo põe por cima o que cada proposta acrescenta, abre a caixinha e conta
  os toques. A proposta e o atalho vêm da URL: ?p=a|b|c e ?atalho=r|s.
*/
(function () {
  'use strict';

  const eu = document.currentScript;
  const TELA = eu.dataset.tela;
  const BASE = new URL('.', eu.src).href;
  const RAIZ = new URL('../../../../', BASE).href;
  const parametros = new URLSearchParams(location.search);
  const PROPOSTA = ['a', 'b', 'c'].includes(parametros.get('p')) ? parametros.get('p') : 'a';
  const FALHA = parametros.has('falha');

  const ATALHOS = {
    r: { rotulo: 'Alt+R', casa: e => e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyR' },
    s: { rotulo: 'Alt+Shift+S', casa: e => e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyS' },
  };
  const ATALHO = ATALHOS[parametros.get('atalho')] || ATALHOS.r;

  const NOME_CURTO = 'Reportar';
  const NOME_FIXO = 'Reportar bug';
  const NOME_LONGO = 'Reportar um problema';

  // ---------- ajudantes ----------

  function el(tag, classe, ...filhos) {
    const no = document.createElement(tag);
    if (classe) no.className = classe;
    no.append(...filhos.filter(f => f !== null && f !== undefined && f !== false));
    if (tag === 'button') no.type = 'button';
    return no;
  }

  // Ícone novo, no traço da Base Veio (24, linha 2, pontas redondas): um balão com uma exclamação.
  const ICONES = {
    relato: '<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M12 7.5v3.5M12 13.8v.01"/>',
    fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  };

  function icone(nome, classe = 'relato-icone') {
    const molde = document.createElement('template');
    molde.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome]}</svg>`;
    const svg = molde.content.firstChild;
    if (classe) svg.setAttribute('class', classe);
    return svg;
  }

  function kbd(rotulo) {
    return el('kbd', 'veio-kbd', rotulo);
  }

  function teclas(rotulo) {
    const grupo = el('span', 'veio-teclas');
    rotulo.split('+').forEach((tecla, i) => {
      if (i) grupo.append('+');
      grupo.append(kbd(tecla));
    });
    return grupo;
  }

  function folhaDoPrototipo() {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${BASE}prototipo.css`;
    return link;
  }

  // ---------- contagem dos toques e conversa com a moldura (index.html) ----------

  // Onde está o que interessa nesta tela: a moldura rola até lá numa janela estreita.
  function focoEm(no) {
    if (!no) return undefined;
    const { left, top, width, height } = no.getBoundingClientRect();
    return width ? { x: left, y: top, largura: width, altura: height } : undefined;
  }

  function avisarAMoldura(dados) {
    if (window.parent !== window) window.parent.postMessage({ pmRelato: true, tela: TELA, ...dados }, '*');
  }

  window.addEventListener('message', evento => {
    if (!evento.data?.pmRelato) return;
    if (evento.data.pedido === 'atalho') abrirCaixinha('atalho');
    if ('janela' in evento.data) {
      const { janela } = evento.data;
      const raiz = document.documentElement.style;
      if (janela) {
        raiz.setProperty('--janela-x', `${janela.x}px`);
        raiz.setProperty('--janela-largura', `${janela.largura}px`);
      } else {
        raiz.removeProperty('--janela-x');
        raiz.removeProperty('--janela-largura');
      }
    }
  });

  document.addEventListener('keydown', evento => {
    if (!ATALHO.casa(evento)) return;
    evento.preventDefault();
    evento.stopPropagation();
    abrirCaixinha('atalho');
  }, true);

  // ---------- a caixinha ----------

  let caixinha = null;

  function abrirCaixinha(origem) {
    fecharMenu();
    if (caixinha) {
      caixinha.campo.focus();
      return;
    }
    const voltarPara = document.activeElement;
    caixinha = TELA === 'video' ? montarCaixinhaNoOverlay() : montarCaixinhaNaTela();
    caixinha.voltarPara = voltarPara;
    caixinha.campo.focus();
    avisarAMoldura({ caixinha: 'aberta', origem });
  }

  function fecharCaixinha(enviou) {
    if (!caixinha) return;
    caixinha.no.remove();
    const { voltarPara } = caixinha;
    caixinha = null;
    if (voltarPara?.isConnected) voltarPara.focus?.();
    if (enviou) agradecer();
    avisarAMoldura({ caixinha: enviou ? 'enviada' : 'fechada' });
  }

  function teclasDaCaixinha(evento) {
    evento.stopPropagation();
    if (evento.key === 'Escape') {
      evento.preventDefault();
      fecharCaixinha(false);
    } else if (evento.key === 'Enter' && (evento.ctrlKey || evento.metaKey)) {
      evento.preventDefault();
      fecharCaixinha(true);
    }
  }

  function botaoDeEnviar(classe) {
    const enviar = el('button', classe, 'Enviar ', kbd('Ctrl+Enter'));
    enviar.addEventListener('click', () => fecharCaixinha(true));
    return enviar;
  }

  function campoDoRelato(classe, linhas) {
    const campo = el('textarea', classe);
    campo.rows = linhas;
    campo.placeholder = 'O que aconteceu? Pode enviar em branco.';
    campo.setAttribute('aria-label', 'O que aconteceu?');
    return campo;
  }

  function montarCaixinhaNaTela() {
    const scrim = el('div', `veio-scrim relato-scrim${TELA.startsWith('popup') ? ' relato-scrim--popup' : ''}`);
    const fechar = el('button', 'veio-botao-icone veio-modal__fechar', icone('fechar', ''));
    fechar.setAttribute('aria-label', 'Fechar');
    fechar.addEventListener('click', () => fecharCaixinha(false));
    const titulo = el('h2', 'veio-modal__titulo', NOME_LONGO);
    titulo.id = 'relato-titulo';
    const campo = campoDoRelato('veio-campo relato__campo', 4);
    const cancelar = el('button', 'veio-botao veio-botao--fantasma', 'Cancelar');
    cancelar.addEventListener('click', () => fecharCaixinha(false));
    const modal = el('div', 'veio-modal relato', fechar, titulo, campo,
      el('div', 'veio-modal__acoes', cancelar, botaoDeEnviar('veio-botao veio-botao--primario relato__enviar')));
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'relato-titulo');
    scrim.append(modal);
    scrim.addEventListener('keydown', teclasDaCaixinha);
    scrim.addEventListener('pointerdown', evento => { if (evento.target === scrim) fecharCaixinha(false); });
    document.body.append(scrim);
    return { no: scrim, campo };
  }

  function agradecer() {
    if (TELA === 'video') {
      PerpetualMiner.Overlay.mostrar({ tipo: 'sucesso', icone: 'certo', titulo: 'Relato enviado', dica: 'Obrigado.' });
      return;
    }
    let pilha = document.querySelector('.veio-toasts');
    if (!pilha) {
      pilha = el('div', 'veio-toasts');
      pilha.setAttribute('role', 'status');
      document.body.append(pilha);
    }
    const toast = el('div', 'veio-toast', el('span', 'veio-toast__ponto'), 'Relato enviado. Obrigado.');
    pilha.append(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  // ---------- proposta C: o menu do clique direito (desenho do menu do Chrome) ----------

  let menu = null;

  function fecharMenu() {
    menu?.remove();
    menu = null;
  }

  function abrirMenu(evento) {
    evento.preventDefault();
    fecharMenu();
    menu = el('ul', 'cromo-menu');
    menu.setAttribute('role', 'menu');
    const linha = () => el('li', 'cromo-menu__linha');
    const marca = el('img');
    marca.src = `${RAIZ}veio/icones/icone.svg`;
    marca.alt = '';
    const nosso = el('li', 'cromo-menu__nosso', marca, `${NOME_LONGO} no PerpetualMiner`);
    nosso.setAttribute('role', 'menuitem');
    nosso.tabIndex = 0;
    nosso.addEventListener('click', () => abrirCaixinha('menu'));
    menu.append(el('li', '', 'Voltar'), el('li', '', 'Recarregar'), linha(), el('li', '', 'Salvar como…'),
      el('li', '', 'Imprimir…'), linha(), nosso, linha(), el('li', '', 'Inspecionar'));
    document.body.append(menu);
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(evento.clientX, innerWidth - width - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(evento.clientY, innerHeight - height - 8))}px`;
    avisarAMoldura({ foco: focoEm(menu) });
  }

  if (PROPOSTA === 'c') {
    document.addEventListener('contextmenu', abrirMenu);
    document.addEventListener('pointerdown', evento => { if (menu && !menu.contains(evento.target)) fecharMenu(); }, true);
    document.addEventListener('keydown', evento => { if (evento.key === 'Escape') fecharMenu(); });
  }

  // ---------- o que cada proposta põe nas telas da extensão ----------

  function botaoDeRelatar(classe, ...filhos) {
    const botao = el('button', classe, ...filhos);
    botao.dataset.relato = 'abrir';
    botao.addEventListener('click', evento => {
      evento.preventDefault();
      abrirCaixinha('botao');
    });
    return botao;
  }

  // Comum às três: o atalho novo aparece em Configurações > Atalhos, na mesma linha dos outros dois.
  function linhaEmAtalhos() {
    document.querySelectorAll('.cfg-atalho--restaurar').forEach(restaurar => {
      const linha = el('div', 'cfg-atalho',
        el('div', 'cfg-atalho__texto', el('b', 'cfg-atalho__nome', NOME_LONGO),
          el('span', 'cfg-nota', 'Abre a caixinha de relato em qualquer tela.')),
        el('div', 'cfg-acoes', el('span', 'cfg-atalho__tecla', kbd(ATALHO.rotulo)),
          el('button', 'veio-botao veio-botao--contorno', 'Gravar atalho')));
      linha.setAttribute('role', 'group');
      linha.dataset.relato = 'linha';
      restaurar.before(linha);
      const nota = restaurar.querySelector('.cfg-nota');
      if (nota) nota.textContent = nota.textContent.replace(/\.$/, `, ${NOME_LONGO} em ${ATALHO.rotulo}.`);
    });
  }

  const PROPOSTAS = {
    // A: Reportar anda junto com o erro. Onde a extensão diz que algo falhou, a ação fica na própria mensagem.
    a() {
      document.querySelectorAll('.veio-aviso[role="alert"] .veio-aviso__acoes').forEach(acoes => {
        const relatar = botaoDeRelatar('veio-botao veio-botao--fantasma', NOME_CURTO);
        const fechar = acoes.querySelector('.veio-botao-icone');
        if (fechar) fechar.before(relatar);
        else acoes.append(relatar);
      });
      document.querySelectorAll('.envio-resumo__baralho [data-foco="tentar"]').forEach(tentar => {
        const par = el('div', 'relato-par');
        tentar.replaceWith(par);
        par.append(tentar, botaoDeRelatar('veio-botao veio-botao--fantasma veio-botao--compacto', NOME_CURTO));
      });
      document.querySelectorAll('.popup-falha, .bv-falha:not([hidden])').forEach(falha => {
        if (!falha.textContent.trim()) return;
        // O texto e o link ficam no mesmo fluxo, para o link cair no fim da frase e não num canto.
        const frase = el('span', 'relato-frase', ...[...falha.childNodes].filter(no => no.nodeType === Node.TEXT_NODE));
        frase.append(' ', botaoDeRelatar('veio-botao veio-botao--link relato-no-erro', NOME_CURTO));
        falha.append(frase);
      });
      const rodape = document.querySelector('.popup-rodape');
      if (rodape) {
        rodape.append(el('span', 'relato-quebra'),
          el('span', 'popup-rodape__texto', teclas(ATALHO.rotulo), ' reporta um problema'),
          botaoDeRelatar('veio-botao veio-botao--fantasma veio-botao--compacto popup-atalhos', NOME_CURTO));
      }
    },

    // B: um lugar fixo por tela, sempre no mesmo canto dela.
    b() {
      const configuracoes = document.querySelector('.shell-pe .shell-item[data-area="configuracoes"]');
      if (configuracoes) {
        const item = el('a', 'shell-item relato-fixo', icone('relato', ''), el('span', 'shell-rotulo', NOME_FIXO),
          el('span', 'shell-contador', ATALHO.rotulo));
        item.href = '#';
        item.title = `${NOME_FIXO} (${ATALHO.rotulo})`;
        item.dataset.relato = 'abrir';
        item.addEventListener('click', evento => {
          evento.preventDefault();
          abrirCaixinha('botao');
        });
        configuracoes.after(item);
      }
      const cabecalho = document.querySelector('.popup-cabecalho');
      if (cabecalho) {
        const botao = botaoDeRelatar('veio-botao veio-botao--fantasma veio-botao--compacto relato-fixo', icone('relato'), NOME_FIXO);
        botao.title = `${NOME_FIXO} (${ATALHO.rotulo})`;
        cabecalho.append(botao);
      }
      const voltar = document.querySelector('.foto-topo .foto-voltar');
      if (voltar) {
        const botao = botaoDeRelatar('veio-botao veio-botao--fantasma relato-fixo', icone('relato'), NOME_FIXO);
        botao.title = `${NOME_FIXO} (${ATALHO.rotulo})`;
        voltar.before(botao);
      }
      const passos = document.querySelector('.bv:not([hidden]) .bv-lista');
      if (passos) {
        passos.append(botaoDeRelatar('bv-lista__item relato-fixo', icone('relato', ''), NOME_FIXO, kbd(ATALHO.rotulo)));
      }
    },

    // C: sem botão. O atalho e o clique direito; as telas só ensinam o atalho onde já ensinam os outros.
    c() {
      const rodape = document.querySelector('.popup-rodape');
      if (rodape) {
        rodape.append(el('span', 'relato-quebra'),
          el('span', 'popup-rodape__texto', teclas(ATALHO.rotulo), ' reporta um problema'));
      }
    },
  };

  // ---------- o overlay de verdade, numa página de vídeo de mentira ----------

  function ligarOVideo() {
    const { Overlay, textoDaVoz } = PerpetualMiner;
    const player = document.getElementById('player');
    const legenda = document.getElementById('legenda');

    Overlay.definirRotulo(textoDaVoz('MIN-07.comAtalho', { atalho: 'Alt+S' }), { nome: textoDaVoz('MIN-07.semAtalho'), tecla: 'Alt+S' });
    Overlay.mostrarBotao(player);

    function minerar() {
      if (FALHA) {
        Overlay.mostrar({ tipo: 'erro', icone: 'alerta', titulo: textoDaVoz('MIN-03.titulo'), dica: textoDaVoz('MIN-03.dica') });
        return;
      }
      Overlay.mostrar({
        tipo: 'sucesso',
        icone: 'legenda',
        titulo: textoDaVoz('MIN-01'),
        frase: legenda.textContent,
        palavras: ['harbor'],
        meta: 'EN',
        lugar: () => {
          const faixa = document.createRange();
          faixa.selectNode(legenda);
          return faixa;
        },
      });
    }

    Overlay.aoClicar(minerar);
    document.addEventListener('keydown', evento => {
      if (evento.altKey && !evento.shiftKey && !evento.ctrlKey && evento.code === 'KeyS') {
        evento.preventDefault();
        minerar();
      }
    });

    const sombra = document.querySelector('perpetualminer-overlay').shadowRoot;
    sombra.append(folhaDoPrototipo());
    const pm = sombra.querySelector('.pm');
    const pilula = sombra.querySelector('.pm-pilula');
    const estado = sombra.querySelector('.pm-estado');
    pm.dataset.proposta = PROPOSTA;

    // O aviso não some enquanto o mouse ou o foco está nele (a extensão de verdade precisaria fazer o mesmo).
    const segurar = valor => () => { window.PilulaDoPrototipo.segurar = valor; };
    pilula.addEventListener('mouseenter', segurar(true));
    pilula.addEventListener('mouseleave', segurar(false));
    pilula.addEventListener('focusin', segurar(true));
    pilula.addEventListener('focusout', segurar(false));

    if (PROPOSTA === 'a') {
      new MutationObserver(() => {
        const erro = pilula.classList.contains('pm-pilula--erro') && estado.childElementCount;
        if (erro && !estado.querySelector('.pm-relatar')) {
          estado.append(botaoDeRelatar('pm-relatar', NOME_CURTO, kbd(ATALHO.rotulo)));
        }
      }).observe(estado, { childList: true });
    }

    if (PROPOSTA === 'b') {
      const dica = el('span', 'pm-dica', el('span', 'pm-dica-nome', NOME_FIXO, kbd(ATALHO.rotulo)));
      const satelite = botaoDeRelatar('pm-satelite', icone('relato', ''), dica);
      satelite.setAttribute('aria-label', `${NOME_FIXO} (${ATALHO.rotulo})`);
      pilula.append(satelite);
      if (parametros.has('preso')) satelite.classList.add('pm-satelite--preso');
    }

    if (PROPOSTA === 'c') {
      const dica = sombra.querySelector('.pm-dica');
      dica?.append(el('span', 'pm-dica-relato', `${NOME_FIXO} `, kbd(ATALHO.rotulo)));
    }

    return { sombra, pm };
  }

  let overlay = null;

  function montarCaixinhaNoOverlay() {
    const { sombra, pm } = overlay;
    const fechar = el('button', 'veio-botao-icone', icone('fechar', ''));
    fechar.setAttribute('aria-label', 'Fechar');
    fechar.addEventListener('click', () => fecharCaixinha(false));
    const campo = campoDoRelato('pm-relato__campo', 3);
    const cartao = el('div', 'pm-relato', el('div', 'pm-relato__titulo', NOME_LONGO, fechar), campo,
      el('div', 'pm-relato__acoes', botaoDeEnviar('veio-botao veio-botao--primario veio-botao--compacto relato__enviar')));
    cartao.setAttribute('role', 'dialog');
    cartao.setAttribute('aria-label', NOME_LONGO);
    cartao.addEventListener('keydown', teclasDaCaixinha);
    cartao.addEventListener('keyup', evento => evento.stopPropagation());
    cartao.addEventListener('keypress', evento => evento.stopPropagation());
    pm.append(cartao);

    // Fica acima do botão flutuante; sem espaço em cima, vai para o lado dele. Nunca sai da janela.
    const botao = sombra.querySelector('.pm-botao').getBoundingClientRect();
    const { width, height } = cartao.getBoundingClientRect();
    const margem = 8;
    let esquerda = botao.right - width;
    let cima = botao.top - 10 - height;
    if (cima < margem) {
      cima = Math.max(margem, Math.min(botao.bottom - height, innerHeight - height - margem));
      esquerda = botao.left - 10 - width;
    }
    cartao.style.left = `${Math.max(margem, Math.min(esquerda, innerWidth - width - margem))}px`;
    cartao.style.top = `${Math.max(margem, cima)}px`;
    return { no: cartao, campo };
  }

  // ---------- montagem ----------

  document.head.append(folhaDoPrototipo());
  if (TELA === 'video') overlay = ligarOVideo();
  else PROPOSTAS[PROPOSTA]();
  linhaEmAtalhos();

  // A moldura ajusta a altura do popup e sabe quando a tela está pronta.
  const medir = () => {
    const novo = [...document.querySelectorAll('[data-relato="abrir"], [data-relato="linha"]')].find(no => no.getClientRects().length);
    const lugar = novo?.getBoundingClientRect();
    // O popup não rola: é a moldura que acerta a altura dele.
    if (lugar && !TELA.startsWith('popup') && (lugar.top < 60 || lugar.bottom > innerHeight - 60)) novo.scrollIntoView({ block: 'center', inline: 'nearest' });
    avisarAMoldura({ pronta: true, altura: Math.ceil(document.body.getBoundingClientRect().height), foco: focoEm(novo) });
  };
  window.addEventListener('load', () => setTimeout(medir, 60));
  if (document.readyState === 'complete') setTimeout(medir, 60);

  // Para as capturas: ?minerar=1 aperta o botão de minerar, ?parada=1 deixa o aviso na tela, ?abrir=1 abre a caixinha.
  window.addEventListener('load', () => setTimeout(() => {
    if (parametros.has('parada') && window.PilulaDoPrototipo) window.PilulaDoPrototipo.parada = true;
    if (parametros.has('minerar') && TELA === 'video') overlay.sombra.querySelector('.pm-botao').click();
    if (parametros.has('abrir')) abrirCaixinha('url');
  }, 350));
})();
