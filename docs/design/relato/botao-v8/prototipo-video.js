/*
  PROTÓTIPO DESCARTÁVEL (#958, v8, rodada 3). Não é código da extensão e não vai para a main.

  O overlay de verdade (overlay/overlay.js, sem mudança nenhuma) numa página de vídeo de mentira, com a
  mistura por cima: Reportar dentro do aviso de erro (sem a tecla) e o Ícone que abre, o desenho que o dono
  escolheu na rodada 2, em três variações (?v=1 A acima do botão, 2 B selo no botão, 3 C sempre à vista).
  Sem gesto no botão de minerar. A URL escolhe o que acontece ao minerar:
    (nada)        a mineração dá certo (ou minera a frase errada: o erro disfarçado de acerto)
    ?falha=1      a mineração falha e avisa (MIN-03)
    ?mudo=1       a mineração não reage: nenhum aviso na hora
    ?semoverlay=1 site sem suporte: o botão de minerar nem aparece, e a extensão sugere mandar como bug
*/
window.PrototipoDoVideo = function (p) {
  'use strict';

  const { el, icone, parametros, DESENHO } = p;
  const { Overlay, textoDaVoz } = PerpetualMiner;
  const FALHA = parametros.has('falha');
  const MUDO = parametros.has('mudo');
  const SEM_OVERLAY = parametros.has('semoverlay');
  // O overlay percebe sozinho que a mineração ficou sem resposta e avisa (comportamento novo).
  const ESPERA_DA_RESPOSTA_EM_MS = 2500;
  // Site sem suporte: a sugestão aparece um instante depois de a página carregar, uma vez por site.
  const SUGESTAO_EM_MS = 1200;
  let sombra = null;
  let pm = null;
  let sugestaoAberta = false;

  const falhar = (titulo, dica) => Overlay.mostrar({ tipo: 'erro', icone: 'alerta', titulo, dica });

  function minerar() {
    const legenda = document.getElementById('legenda');
    // Hoje a extensão já responde assim quando não acha vídeo com legenda na página.
    if (SEM_OVERLAY) return sugerirSemSuporte();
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

  // ---------- site sem suporte: a extensão percebe e já sugere mandar como bug ----------

  // A página tem um vídeo, mas o site não está na lista dos que a extensão lê. Em vez de calar, o aviso
  // do canto sugere mandar como bug, com o endereço já escrito. Fica até a pessoa enviar ou fechar.
  function sugerirSemSuporte() {
    if (sugestaoAberta) return undefined;
    sugestaoAberta = true;
    window.PilulaDoPrototipo.parada = true;
    return Overlay.mostrar({ tipo: 'info', icone: 'info', titulo: 'Este site ainda não tem suporte', dica: 'Mande como bug e a gente olha.' });
  }

  function fecharASugestao() {
    sugestaoAberta = false;
    window.PilulaDoPrototipo.parada = false;
    // O overlay não tem "fechar" público: o protótipo fecha a pílula à mão.
    sombra.querySelector('.pm-pilula').classList.remove('pm-pilula--aberta');
    sombra.querySelector('.pm-estado').replaceChildren();
  }

  // ---------- o lugar fixo: o Ícone que abre, em três variações ----------

  function montarOLugarFixo(pilula) {
    // O nome muda conforme a hora: com o mouse, "Reportar bug"; logo depois de minerar, a pergunta.
    const nome = el('span', 'pm-fixo__nome',
      el('span', 'pm-fixo__nome-mouse', p.NOME_FIXO),
      el('span', 'pm-fixo__nome-depois', 'Frase errada? Reportar'));
    const fixo = p.botaoDeRelatar(`pm-fixo pm-fixo--icone pm-fixo--v${DESENHO}`, icone('relato', ''), nome);
    fixo.setAttribute('aria-label', p.NOME_FIXO);
    if (parametros.has('preso')) fixo.classList.add('pm-fixo--preso');
    pilula.append(fixo);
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
    pm.dataset.desenho = DESENHO;

    // O aviso não some enquanto o mouse ou o foco está nele (a extensão de verdade precisaria fazer o mesmo).
    const segurar = valor => () => { window.PilulaDoPrototipo.segurar = valor; };
    pilula.addEventListener('mouseenter', segurar(true));
    pilula.addEventListener('mouseleave', segurar(false));
    pilula.addEventListener('focusin', segurar(true));
    pilula.addEventListener('focusout', segurar(false));

    // Com erro, Reportar entra no próprio aviso, sem a tecla. Com acerto, o lugar fixo aparece sozinho
    // enquanto o aviso de "Frase minerada" está na tela: é a hora de dizer que a frase veio errada.
    // No site sem suporte, a sugestão ganha "Enviar como bug" e um ×.
    new MutationObserver(() => {
      const aberta = pilula.classList.contains('pm-pilula--aberta');
      const erro = aberta && pilula.classList.contains('pm-pilula--erro');
      if (erro && !estado.querySelector('.pm-relatar')) {
        estado.append(p.botaoDeRelatar('pm-relatar', icone('relato', ''), p.NOME_CURTO));
      }
      if (sugestaoAberta && aberta && !estado.querySelector('.pm-relatar')) {
        const enviar = p.botaoDeRelatar('pm-relatar pm-relatar--sugestao', icone('relato', ''), p.NOME_SEM_SUPORTE);
        enviar.dataset.semSuporte = 'sim';
        const fechar = el('button', 'pm-sugestao-fechar', icone('fechar', ''));
        fechar.setAttribute('aria-label', 'Agora não');
        fechar.title = 'Agora não';
        fechar.addEventListener('click', fecharASugestao);
        estado.append(enviar, fechar);
        pilula.classList.add('pm-pilula--sugestao');
      }
      if (!aberta) pilula.classList.remove('pm-pilula--sugestao');
      const agradecendo = estado.textContent.startsWith('Relato enviado');
      pm.classList.toggle('pm--falou', Boolean(estado.childElementCount) && !erro && !agradecendo && !sugestaoAberta);
    }).observe(estado, { childList: true });

    if (SEM_OVERLAY) {
      setTimeout(sugerirSemSuporte, SUGESTAO_EM_MS);
      return;
    }
    montarOLugarFixo(pilula);
  }

  function montarCaixinha({ semSuporte = false } = {}) {
    if (sugestaoAberta) fecharASugestao();
    const fechar = el('button', 'veio-botao-icone', icone('fechar', ''));
    fechar.setAttribute('aria-label', 'Fechar');
    fechar.addEventListener('click', p.fechar);
    const campo = p.campoDoRelato('pm-relato__campo', 3, semSuporte);
    const titulo = semSuporte ? p.NOME_SEM_SUPORTE : p.NOME_LONGO;
    const cartao = el('div', 'pm-relato', el('div', 'pm-relato__titulo', titulo, fechar), campo,
      el('div', 'pm-relato__acoes', p.botaoDeEnviar('veio-botao veio-botao--primario veio-botao--compacto relato__enviar')));
    cartao.setAttribute('role', 'dialog');
    cartao.setAttribute('aria-label', titulo);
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
