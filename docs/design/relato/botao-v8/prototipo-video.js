/*
  PROTÓTIPO DESCARTÁVEL (#958, v8). Não é código da extensão e não vai para a main.

  O overlay de verdade (overlay/overlay.js, sem mudança nenhuma) numa página de vídeo de mentira, com o que
  cada proposta põe nele. A URL escolhe o que acontece ao minerar:
    (nada)        a mineração dá certo
    ?falha=1      a mineração falha e avisa (MIN-03)
    ?mudo=1       a mineração não reage: nenhum aviso (falha sem aviso)
    ?semoverlay=1 site sem suporte: o botão de minerar nem aparece
*/
window.PrototipoDoVideo = function (p) {
  'use strict';

  const { el, icone, kbd, parametros, PROPOSTA, ATALHO } = p;
  const { Overlay, textoDaVoz } = PerpetualMiner;
  const FALHA = parametros.has('falha');
  const MUDO = parametros.has('mudo');
  const SEM_OVERLAY = parametros.has('semoverlay');
  // Na proposta A, o overlay percebe sozinho que a mineração ficou sem resposta e avisa.
  const ESPERA_DA_RESPOSTA_EM_MS = 2500;
  let sombra = null;
  let pm = null;

  const falhar = (titulo, dica) => Overlay.mostrar({ tipo: 'erro', icone: 'alerta', titulo, dica });

  function minerar() {
    const legenda = document.getElementById('legenda');
    // Hoje a extensão já responde assim quando não acha vídeo com legenda na página.
    if (SEM_OVERLAY) return falhar(textoDaVoz('MIN-10.titulo'), textoDaVoz('MIN-10.dica'));
    if (MUDO) {
      if (PROPOSTA === 'a') setTimeout(() => falhar('A mineração não respondeu', 'Conte o que aconteceu.'), ESPERA_DA_RESPOSTA_EM_MS);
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

  function ligar() {
    Overlay.definirRotulo(textoDaVoz('MIN-07.comAtalho', { atalho: 'Alt+S' }), { nome: textoDaVoz('MIN-07.semAtalho'), tecla: 'Alt+S' });
    // Sem container, o overlay fica "livre": sem botão, só o aviso no canto quando há o que dizer.
    Overlay.mostrarBotao(SEM_OVERLAY ? null : document.getElementById('player'));
    Overlay.aoClicar(minerar);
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
          estado.append(p.botaoDeRelatar('pm-relatar', p.NOME_CURTO, kbd(ATALHO.rotulo)));
        }
      }).observe(estado, { childList: true });
    }

    if (PROPOSTA === 'b') {
      const dica = el('span', 'pm-dica', el('span', 'pm-dica-nome', p.NOME_FIXO, kbd(ATALHO.rotulo)));
      const satelite = p.botaoDeRelatar('pm-satelite', icone('relato', ''), dica);
      satelite.setAttribute('aria-label', `${p.NOME_FIXO} (${ATALHO.rotulo})`);
      pilula.append(satelite);
      if (parametros.has('preso')) satelite.classList.add('pm-satelite--preso');
    }

    if (PROPOSTA === 'c') {
      sombra.querySelector('.pm-dica')?.append(el('span', 'pm-dica-relato', `${p.NOME_FIXO} `, kbd(ATALHO.rotulo)));
    }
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
