/*
  PROTÓTIPO DESCARTÁVEL (#958, v8, rodada 2). Não é código da extensão e não vai para a main.

  O overlay de verdade (overlay/overlay.js, sem mudança nenhuma) numa página de vídeo de mentira, com a
  mistura por cima: Reportar dentro do aviso de erro e um lugar fixo que só aparece com o mouse no botão
  de minerar ou logo depois de minerar. A URL escolhe o que acontece ao minerar:
    (nada)        a mineração dá certo (ou minera a frase errada: o erro disfarçado de acerto)
    ?falha=1      a mineração falha e avisa (MIN-03)
    ?mudo=1       a mineração não reage: nenhum aviso na hora
    ?semoverlay=1 site sem suporte: o botão de minerar nem aparece
  o desenho do lugar fixo (?v=1 etiqueta, 2 ícone que abre, 3 gaveta) e o gesto no botão de minerar
  (?gesto=duplo, longo = segurar 3 s, longo-curto = segurar 1,5 s).
*/
window.PrototipoDoVideo = function (p) {
  'use strict';

  const { el, icone, kbd, parametros, DESENHO, ATALHO } = p;
  const { Overlay, textoDaVoz } = PerpetualMiner;
  const FALHA = parametros.has('falha');
  const MUDO = parametros.has('mudo');
  const SEM_OVERLAY = parametros.has('semoverlay');
  const GESTO = parametros.get('gesto');
  const SEGURAR_EM_MS = { longo: 3000, 'longo-curto': 1500 }[GESTO];
  // Para o duplo clique não minerar antes, o clique simples espera para ver se vem o segundo.
  const ESPERA_DO_SEGUNDO_CLIQUE_EM_MS = 300;
  // O overlay percebe sozinho que a mineração ficou sem resposta e avisa (comportamento novo).
  const ESPERA_DA_RESPOSTA_EM_MS = 2500;
  const DICA_DO_GESTO = { duplo: 'Duplo clique: reportar', longo: 'Segure 3 s: reportar', 'longo-curto': 'Segure 1,5 s: reportar' }[GESTO];
  let sombra = null;
  let pm = null;

  const falhar = (titulo, dica) => Overlay.mostrar({ tipo: 'erro', icone: 'alerta', titulo, dica });

  function minerar() {
    const legenda = document.getElementById('legenda');
    // Hoje a extensão já responde assim quando não acha vídeo com legenda na página.
    if (SEM_OVERLAY) return falhar(textoDaVoz('MIN-10.titulo'), textoDaVoz('MIN-10.dica'));
    if (MUDO) {
      setTimeout(() => falhar('A mineração não respondeu', 'Conte o que aconteceu.'), ESPERA_DA_RESPOSTA_EM_MS);
      return undefined;
    }
    if (FALHA) return falhar(textoDaVoz('MIN-03.titulo'), textoDaVoz('MIN-03.dica'));
    return Overlay.mostrar({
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

  // ---------- os dois gestos que o dono quis testar no botão de minerar ----------

  let engolirOClique = false;
  let segundoClique = null;

  function clicarEmMinerar() {
    if (engolirOClique) {
      engolirOClique = false;
      return;
    }
    if (GESTO !== 'duplo') {
      minerar();
      return;
    }
    if (segundoClique) {
      clearTimeout(segundoClique);
      segundoClique = null;
      p.abrir('duplo');
      return;
    }
    segundoClique = setTimeout(() => {
      segundoClique = null;
      minerar();
    }, ESPERA_DO_SEGUNDO_CLIQUE_EM_MS);
  }

  // Segurar: um anel se fecha em volta do botão; soltar antes minera como hoje.
  function ligarOSegurar(botao) {
    const anel = el('span', 'pm-anel');
    anel.innerHTML = '<svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="26"/></svg>';
    botao.append(anel);
    botao.style.setProperty('--segurar', `${SEGURAR_EM_MS}ms`);
    let relogio = null;
    const soltar = () => {
      clearTimeout(relogio);
      relogio = null;
      botao.classList.remove('pm-botao--segurando');
    };
    botao.addEventListener('pointerdown', evento => {
      if (evento.button !== 0) return;
      soltar();
      engolirOClique = false;
      botao.classList.add('pm-botao--segurando');
      relogio = setTimeout(() => {
        soltar();
        engolirOClique = true;
        p.abrir('longo');
      }, SEGURAR_EM_MS);
    });
    for (const tipo of ['pointerup', 'pointerleave', 'pointercancel']) botao.addEventListener(tipo, soltar);
    // Segurar o botão por muito tempo abre o menu do navegador em tela de toque.
    botao.addEventListener('contextmenu', evento => evento.preventDefault());
  }

  // ---------- o lugar fixo, em três desenhos ----------

  function montarOLugarFixo(pilula) {
    const nome = `${p.NOME_FIXO} (${ATALHO.rotulo})`;
    let fixo;
    if (DESENHO === '1') {
      // 1 · Etiqueta: ícone e nome, acima do botão de minerar.
      fixo = p.botaoDeRelatar('pm-fixo pm-fixo--etiqueta', icone('relato', ''), p.NOME_CURTO);
    } else if (DESENHO === '2') {
      // 2 · Ícone que abre: só o ícone; o nome e a tecla saem dele quando o mouse chega.
      fixo = p.botaoDeRelatar('pm-fixo pm-fixo--icone', icone('relato', ''), el('span', 'pm-fixo__nome', p.NOME_FIXO, kbd(ATALHO.rotulo)));
    } else {
      // 3 · Gaveta: a pílula do botão de minerar abre para o lado, como já faz para os avisos.
      fixo = el('div', 'pm-gaveta', p.botaoDeRelatar('pm-relatar pm-relatar--calmo', icone('relato', ''), p.NOME_FIXO, kbd(ATALHO.rotulo)));
    }
    (fixo.matches('button') ? fixo : fixo.firstChild).setAttribute('aria-label', nome);
    if (parametros.has('preso')) fixo.classList.add('pm-fixo--preso');
    pilula.append(fixo);
  }

  function ligar() {
    Overlay.definirRotulo(textoDaVoz('MIN-07.comAtalho', { atalho: 'Alt+S' }), { nome: textoDaVoz('MIN-07.semAtalho'), tecla: 'Alt+S' });
    // Sem container, o overlay fica "livre": sem botão, só o aviso no canto quando há o que dizer.
    Overlay.mostrarBotao(SEM_OVERLAY ? null : document.getElementById('player'));
    Overlay.aoClicar(clicarEmMinerar);
    document.addEventListener('keydown', evento => {
      if (evento.altKey && !evento.shiftKey && !evento.ctrlKey && evento.code === 'KeyS') {
        evento.preventDefault();
        minerar();
      }
    });

    sombra = document.querySelector('perpetualminer-overlay').shadowRoot;
    sombra.append(p.folhaDoPrototipo());
    pm = sombra.querySelector('.pm');
    const pilula = sombra.querySelector('.pm-pilula');
    const estado = sombra.querySelector('.pm-estado');
    const botao = sombra.querySelector('.pm-botao');
    pm.dataset.desenho = DESENHO;

    // O aviso não some enquanto o mouse ou o foco está nele (a extensão de verdade precisaria fazer o mesmo).
    const segurar = valor => () => { window.PilulaDoPrototipo.segurar = valor; };
    pilula.addEventListener('mouseenter', segurar(true));
    pilula.addEventListener('mouseleave', segurar(false));
    pilula.addEventListener('focusin', segurar(true));
    pilula.addEventListener('focusout', segurar(false));

    // Com erro, Reportar entra no próprio aviso. Com acerto, o lugar fixo aparece sozinho enquanto o
    // aviso de "Frase minerada" está na tela: é a hora de dizer que a frase veio errada.
    new MutationObserver(() => {
      const aberta = pilula.classList.contains('pm-pilula--aberta');
      const erro = aberta && pilula.classList.contains('pm-pilula--erro');
      if (erro && !estado.querySelector('.pm-relatar')) {
        estado.append(p.botaoDeRelatar('pm-relatar', icone('relato', ''), p.NOME_CURTO, kbd(ATALHO.rotulo)));
      }
      const agradecendo = estado.textContent.startsWith('Relato enviado');
      pm.classList.toggle('pm--falou', Boolean(estado.childElementCount) && !erro && !agradecendo);
    }).observe(estado, { childList: true });

    if (SEM_OVERLAY) return;
    montarOLugarFixo(pilula);
    if (SEGURAR_EM_MS) ligarOSegurar(botao);
    if (DICA_DO_GESTO) sombra.querySelector('.pm-dica')?.append(el('span', 'pm-dica-relato', DICA_DO_GESTO));
  }

  function montarCaixinha() {
    const fechar = el('button', 'veio-botao-icone', icone('fechar', ''));
    fechar.setAttribute('aria-label', 'Fechar');
    fechar.addEventListener('click', p.fechar);
    const campo = p.campoDoRelato('pm-relato__campo', 3);
    const cartao = el('div', 'pm-relato', el('div', 'pm-relato__titulo', p.NOME_LONGO, fechar), campo,
      el('div', 'pm-relato__acoes', p.botaoDeEnviar('veio-botao veio-botao--primario veio-botao--compacto relato__enviar')));
    cartao.setAttribute('role', 'dialog');
    cartao.setAttribute('aria-label', p.NOME_LONGO);
    cartao.addEventListener('keydown', p.teclasDaCaixinha);
    cartao.addEventListener('keyup', evento => evento.stopPropagation());
    cartao.addEventListener('keypress', evento => evento.stopPropagation());
    pm.append(cartao);

    // Fica acima do botão flutuante (ou do aviso, no site sem botão); sem espaço em cima, vai para o lado.
    // Nunca sai da janela.
    const ancora = ['.pm-botao', '.pm-pilula'].map(s => sombra.querySelector(s).getBoundingClientRect()).find(r => r.width);
    const { width, height } = cartao.getBoundingClientRect();
    const margem = 8;
    let esquerda = ancora.right - width;
    // No site sem botão e sem aviso aberto, a caixinha ocupa o canto onde o aviso apareceria.
    const pilula = sombra.querySelector('.pm-pilula').classList;
    const noCanto = pilula.contains('pm-pilula--livre') && !pilula.contains('pm-pilula--aberta');
    let cima = noCanto ? ancora.bottom - height : ancora.top - 10 - height;
    if (cima < margem) {
      cima = Math.max(margem, Math.min(ancora.bottom - height, innerHeight - height - margem));
      esquerda = ancora.left - 10 - width;
    }
    cartao.style.left = `${Math.max(margem, Math.min(esquerda, innerWidth - width - margem))}px`;
    cartao.style.top = `${Math.max(margem, cima)}px`;
    return { no: cartao, campo };
  }

  return { ligar, minerar, montarCaixinha };
};
