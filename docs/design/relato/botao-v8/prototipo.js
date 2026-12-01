/*
  PROTÓTIPO DESCARTÁVEL (#958, v8, rodada 2). Não é código da extensão e não vai para a main.

  Cada tela em telas/ é o DOM de verdade da extensão (gravado pelos testes visuais, ver captura/LEIA-ME.md),
  sem os scripts dela. Este arquivo põe por cima a proposta da rodada 2, que é uma só (a mistura): Reportar
  dentro de todo aviso de erro, um lugar fixo por tela e o atalho Alt+R. A URL escolhe o desenho do lugar
  fixo (?v=1|2|3) e, no vídeo, o gesto no botão de minerar (?gesto=duplo|longo|longo-curto).
*/
(function () {
  'use strict';

  const eu = document.currentScript;
  const TELA = eu.dataset.tela;
  const BASE = new URL('.', eu.src).href;
  const parametros = new URLSearchParams(location.search);
  const DESENHO = ['1', '2', '3'].includes(parametros.get('v')) ? parametros.get('v') : '1';
  const ATALHO = { rotulo: 'Alt+R', casa: e => e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyR' };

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

  // Ícone novo, no traço da Base Veio (24, linha 2, pontas redondas): um inseto, que é como se desenha "bug".
  const ICONES = {
    relato: '<path d="M8 10.5a4 4 0 0 1 8 0v4.5a4 4 0 0 1-8 0Z"/><path d="M9.5 3.5 11 6M14.5 3.5 13 6M8 13H4.5M16 13h3.5M8.3 9.8 5.5 8M15.7 9.8 18.5 8M8.4 16.6 5.5 18.5M15.6 16.6l2.9 1.9"/>',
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

  // ---------- a caixinha (dublê: o desenho dela é outra pergunta do mapa) ----------

  let caixinha = null;

  function abrirCaixinha(origem) {
    if (caixinha) {
      caixinha.campo.focus();
      return;
    }
    const voltarPara = document.activeElement;
    caixinha = video ? video.montarCaixinha() : montarCaixinhaNaTela();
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
    if (video) {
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

  // ---------- os botões ----------

  function botaoDeRelatar(classe, ...filhos) {
    const botao = el('button', classe, ...filhos);
    botao.dataset.relato = 'abrir';
    botao.title = `${NOME_FIXO} (${ATALHO.rotulo})`;
    botao.addEventListener('click', evento => {
      evento.preventDefault();
      evento.stopPropagation();
      abrirCaixinha('botao');
    });
    return botao;
  }

  // Dentro de todo aviso de erro: a ação fica na própria mensagem, com o ícone e o nome curto.
  function nosErros() {
    document.querySelectorAll('.veio-aviso[role="alert"] .veio-aviso__acoes').forEach(acoes => {
      const relatar = botaoDeRelatar('veio-botao veio-botao--fantasma relato-no-aviso', icone('relato'), NOME_CURTO);
      const fechar = acoes.querySelector('.veio-botao-icone');
      if (fechar) fechar.before(relatar);
      else acoes.append(relatar);
    });
    document.querySelectorAll('.envio-resumo__baralho [data-foco="tentar"]').forEach(tentar => {
      const par = el('div', 'relato-par');
      tentar.replaceWith(par);
      par.append(tentar, botaoDeRelatar('veio-botao veio-botao--fantasma veio-botao--compacto relato-no-aviso', icone('relato'), NOME_CURTO));
    });
    document.querySelectorAll('.popup-falha, .bv-falha:not([hidden])').forEach(falha => {
      if (!falha.textContent.trim()) return;
      // O texto e o link ficam no mesmo fluxo, para o link cair no fim da frase e não num canto.
      const frase = el('span', 'relato-frase', ...[...falha.childNodes].filter(no => no.nodeType === Node.TEXT_NODE));
      frase.append(' ', botaoDeRelatar('veio-botao veio-botao--link relato-no-erro', NOME_CURTO));
      falha.append(frase);
    });
  }

  // O lugar fixo de cada tela. No Painel, o desenho vem da URL (?v=1|2|3).
  function lugarFixo() {
    const cabecalho = document.querySelector('.popup-cabecalho');
    if (cabecalho) cabecalho.append(botaoDeRelatar('relato-fixo relato-fixo--popup', icone('relato'), NOME_CURTO));

    // O erro disfarçado de acerto, visto depois: a frase errada na lista. A ação aparece com o mouse na frase.
    document.querySelectorAll('.veio-frase__acoes').forEach(acoes => {
      const botao = botaoDeRelatar('veio-botao-icone relato-na-frase', icone('relato', ''));
      botao.title = 'Reportar um problema nesta frase';
      botao.setAttribute('aria-label', botao.title);
      (acoes.querySelector('[data-action="delete"]') || acoes.lastChild).before(botao);
    });

    if (TELA.startsWith('popup')) return;

    if (DESENHO === '3') {
      // 3: o mesmo botão do vídeo, no canto de toda página da extensão. Fica por cima dos modais.
      document.body.append(botaoDeRelatar('relato-flutuante', icone('relato'), el('span', 'relato-flutuante__nome', NOME_CURTO), kbd(ATALHO.rotulo)));
      return;
    }

    const configuracoes = document.querySelector('.shell-pe .shell-item[data-area="configuracoes"]');
    if (configuracoes && DESENHO === '1') {
      // 1: mais um item da lateral, igual aos outros.
      const item = el('a', 'shell-item relato-fixo', icone('relato', ''), el('span', 'shell-rotulo', NOME_FIXO), kbd(ATALHO.rotulo));
      item.href = '#';
      item.title = `${NOME_FIXO} (${ATALHO.rotulo})`;
      item.dataset.relato = 'abrir';
      item.addEventListener('click', evento => {
        evento.preventDefault();
        abrirCaixinha('botao');
      });
      configuracoes.after(item);
    } else if (configuracoes) {
      // 2: um botão de contorno, que se destaca dos itens de navegação.
      configuracoes.after(botaoDeRelatar('veio-botao veio-botao--contorno relato-fixo relato-fixo--botao',
        icone('relato'), el('span', 'shell-rotulo', NOME_FIXO), kbd(ATALHO.rotulo)));
    }
    const voltar = document.querySelector('.foto-topo .foto-voltar');
    if (voltar) {
      voltar.before(botaoDeRelatar(`veio-botao veio-botao--${DESENHO === '1' ? 'fantasma' : 'contorno'} relato-fixo`, icone('relato'), NOME_FIXO));
    }
    const passos = document.querySelector('.bv:not([hidden]) .bv-lista');
    if (passos) {
      passos.append(botaoDeRelatar(`bv-lista__item relato-fixo${DESENHO === '2' ? ' relato-fixo--botao' : ''}`, icone('relato', ''), NOME_FIXO, kbd(ATALHO.rotulo)));
    }
  }

  // O atalho novo aparece em Configurações > Atalhos, na mesma linha dos outros dois.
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

  // ---------- montagem ----------

  document.head.append(folhaDoPrototipo());
  document.documentElement.dataset.desenho = DESENHO;
  // O overlay de verdade, na página de vídeo de mentira: prototipo-video.js.
  const video = TELA === 'video' ? window.PrototipoDoVideo({
    el, icone, kbd, folhaDoPrototipo, botaoDeRelatar, campoDoRelato, botaoDeEnviar, teclasDaCaixinha, abrir: abrirCaixinha,
    fechar: () => fecharCaixinha(false), parametros, DESENHO, ATALHO, NOME_CURTO, NOME_FIXO, NOME_LONGO,
  }) : null;
  if (video) {
    video.ligar();
  } else {
    nosErros();
    lugarFixo();
    linhaEmAtalhos();
  }

  // A moldura ajusta a altura do popup e sabe quando a tela está pronta. O que está atrás de um modal não conta,
  // nem o botão do canto, que acompanha a janela.
  const medir = () => {
    const novo = [...document.querySelectorAll('[data-relato="abrir"]:not(.relato-na-frase, .relato-flutuante), [data-relato="linha"]')].find(no => no.getClientRects().length && !no.closest('[inert]'));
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
    if (parametros.has('minerar') && video) video.minerar();
    if (parametros.has('abrir')) abrirCaixinha('url');
  }, 350));
})();
