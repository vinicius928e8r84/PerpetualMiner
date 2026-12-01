/*
  PROTÓTIPO DESCARTÁVEL (#958, v8, rodada 4). Não é código da extensão e não vai para a main.

  O overlay de verdade (overlay/overlay.js, sem mudança nenhuma) numa página de vídeo de mentira, com a
  mistura por cima: Reportar dentro do aviso de erro (sem a tecla) e o Ícone que abre acima do botão de
  minerar (a A, escolha do dono na rodada 3). A URL escolhe o que acontece ao minerar:
    (nada)        a mineração dá certo (ou minera a frase errada: o erro disfarçado de acerto)
    ?falha=1      a mineração falha e avisa (MIN-03)
    ?mudo=1       a mineração não reage: nenhum aviso na hora
    ?semoverlay=1 site sem suporte: a extensão sugere mandar como bug, num aviso no estilo do ícone A,
                  em três versões (?v=1 se recolhe sozinho, 2 ponto e mouse, 3 botão apagado)
*/
window.PrototipoDoVideo = function (p) {
  'use strict';

  const { el, icone, parametros, AVISO } = p;
  const { Overlay, textoDaVoz } = PerpetualMiner;
  const FALHA = parametros.has('falha');
  const MUDO = parametros.has('mudo');
  const SEM_OVERLAY = parametros.has('semoverlay');
  // O overlay percebe sozinho que a mineração ficou sem resposta e avisa (comportamento novo).
  const ESPERA_DA_RESPOSTA_EM_MS = 2500;
  // Site sem suporte: o aviso aparece um instante depois de a página carregar e, nas versões 1 e 3, fica
  // com o nome aberto por um tempo antes de se recolher no ícone.
  const AVISO_EM_MS = 1200;
  const AVISO_ABERTO_POR_MS = 6000;
  let sombra = null;
  let pm = null;
  let avisoSemSuporte = null;
  let recolher = 0;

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

  // A página tem um vídeo, mas o site não está na lista dos que a extensão lê. O aviso é o mesmo círculo
  // do ícone A, com o nome saindo dele. As três versões:
  //   1 · se recolhe sozinho: no lugar do botão de minerar, aberto por 6 s, depois só o círculo;
  //   2 · ponto e mouse: só o círculo, com um ponto âmbar; o nome sai com o mouse;
  //   3 · botão apagado: o botão de minerar aparece apagado, com o círculo acima dele (aberto por 6 s).
  function montarOAvisoDeSemSuporte(pilula) {
    const nome = el('span', 'pm-fixo__nome', AVISO === '2' ? 'Site sem suporte? Enviar como bug' : 'Site sem suporte · Enviar como bug');
    avisoSemSuporte = p.botaoDeRelatar(`pm-fixo pm-fixo--sem pm-fixo--sem-${AVISO}`, icone('relato', ''), nome);
    avisoSemSuporte.dataset.semSuporte = 'sim';
    avisoSemSuporte.title = `Este site ainda não tem suporte. ${p.NOME_SEM_SUPORTE}: ${p.SITE_SEM_SUPORTE}`;
    avisoSemSuporte.setAttribute('aria-label', avisoSemSuporte.title);
    pilula.append(avisoSemSuporte);
    setTimeout(sugerirSemSuporte, AVISO_EM_MS);
  }

  // Ao carregar, e de novo quando a pessoa tenta minerar (o botão apagado ou Alt+S): o aviso aparece e,
  // fora da versão 2, abre o nome por um tempo.
  function sugerirSemSuporte() {
    avisoSemSuporte.classList.add('pm-fixo--visivel');
    if (AVISO === '2') return;
    avisoSemSuporte.classList.add('pm-fixo--aberto');
    clearTimeout(recolher);
    if (!parametros.has('parada')) recolher = setTimeout(() => avisoSemSuporte.classList.remove('pm-fixo--aberto'), AVISO_ABERTO_POR_MS);
  }

  // ---------- o lugar fixo: o Ícone que abre, em três variações ----------

  function montarOLugarFixo(pilula) {
    // O nome muda conforme a hora: com o mouse, "Reportar bug"; logo depois de minerar, a pergunta.
    const nome = el('span', 'pm-fixo__nome',
      el('span', 'pm-fixo__nome-mouse', p.NOME_FIXO),
      el('span', 'pm-fixo__nome-depois', 'Frase errada? Reportar'));
    const fixo = p.botaoDeRelatar('pm-fixo pm-fixo--icone pm-fixo--v1', icone('relato', ''), nome);
    fixo.setAttribute('aria-label', p.NOME_FIXO);
    if (parametros.has('preso')) fixo.classList.add('pm-fixo--preso');
    pilula.append(fixo);
  }

  function ligar() {
    Overlay.definirRotulo(textoDaVoz('MIN-07.comAtalho', { atalho: 'Alt+S' }), { nome: textoDaVoz('MIN-07.semAtalho'), tecla: 'Alt+S' });
    Overlay.mostrarBotao(document.getElementById('player'));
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
    pm.dataset.desenho = '1';
    if (SEM_OVERLAY) pm.dataset.aviso = AVISO;

    // O aviso não some enquanto o mouse ou o foco está nele (a extensão de verdade precisaria fazer o mesmo).
    const segurar = valor => () => { window.PilulaDoPrototipo.segurar = valor; };
    pilula.addEventListener('mouseenter', segurar(true));
    pilula.addEventListener('mouseleave', segurar(false));
    pilula.addEventListener('focusin', segurar(true));
    pilula.addEventListener('focusout', segurar(false));

    // Com erro, Reportar entra no próprio aviso, sem a tecla. Com acerto, o lugar fixo aparece sozinho
    // enquanto o aviso de "Frase minerada" está na tela: é a hora de dizer que a frase veio errada.
    new MutationObserver(() => {
      const aberta = pilula.classList.contains('pm-pilula--aberta');
      const erro = aberta && pilula.classList.contains('pm-pilula--erro');
      if (erro && !estado.querySelector('.pm-relatar')) {
        estado.append(p.botaoDeRelatar('pm-relatar', icone('relato', ''), p.NOME_CURTO));
      }
      const agradecendo = estado.textContent.startsWith('Relato enviado');
      pm.classList.toggle('pm--falou', Boolean(estado.childElementCount) && !erro && !agradecendo);
    }).observe(estado, { childList: true });

    if (SEM_OVERLAY) montarOAvisoDeSemSuporte(pilula);
    else montarOLugarFixo(pilula);
  }

  function montarCaixinha({ semSuporte = false } = {}) {
    if (avisoSemSuporte) avisoSemSuporte.classList.remove('pm-fixo--aberto');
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

    // Fica acima do botão flutuante; sem espaço em cima, vai para o lado.
    // Nunca sai da janela.
    const ancora = ['.pm-botao', '.pm-pilula'].map(s => sombra.querySelector(s).getBoundingClientRect()).find(r => r.width);
    const { width, height } = cartao.getBoundingClientRect();
    const margem = 8;
    let esquerda = ancora.right - width;
    let cima = ancora.top - 10 - height;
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
