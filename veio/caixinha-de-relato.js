'use strict';

(function (raiz) {
  const { criar, abrirModal, iconeVeio } = raiz.Veio;

  const ID_DO_TITULO = 'relato-titulo';
  const ID_DO_CONSENTIMENTO = 'relato-consentimento';
  const LINHAS_DO_CAMPO = 4;

  function botaoDeTexto(classe, texto, documento) {
    const botao = criar('button', classe, texto, documento);
    botao.type = 'button';
    return botao;
  }

  function campoDoRelato({ rotuloDoCampo, dicaDoCampo, inicioDaDescricao = '' }, documento) {
    const campo = criar('textarea', 'veio-campo relato__campo', null, documento);
    campo.rows = LINHAS_DO_CAMPO;
    campo.value = inicioDaDescricao;
    campo.placeholder = dicaDoCampo;
    campo.setAttribute('aria-label', rotuloDoCampo);
    campo.dataset.focoSeguro = '';
    return campo;
  }

  function linhaDoConsentimento({ consentimento, entendi }, documento) {
    const linha = criar('div', 'relato__consentimento', null, documento);
    linha.id = ID_DO_CONSENTIMENTO;
    const entendido = botaoDeTexto('veio-botao veio-botao--fantasma relato__entendi', entendi, documento);
    linha.append(criar('p', 'relato__consentimento-texto', consentimento, documento), entendido);
    return { linha, entendido };
  }

  function montarCaixinha(textos, consentido, documento) {
    const fechar = botaoDeTexto('veio-botao-icone veio-modal__fechar', null, documento);
    fechar.setAttribute('aria-label', textos.fechar);
    fechar.append(iconeVeio('fechar', documento));
    const titulo = criar('h2', 'veio-modal__titulo', textos.titulo, documento);
    titulo.id = ID_DO_TITULO;
    const campo = campoDoRelato(textos, documento);
    const consentimento = linhaDoConsentimento(textos, documento);
    const enviar = botaoDeTexto('veio-botao veio-botao--primario relato__enviar', textos.enviar, documento);
    const acoes = criar('div', 'veio-modal__acoes', null, documento);
    acoes.append(enviar);

    const dialogo = criar('div', 'veio-modal relato', null, documento);
    dialogo.setAttribute('role', 'dialog');
    dialogo.setAttribute('aria-labelledby', ID_DO_TITULO);
    dialogo.append(fechar, titulo, campo, ...(consentido ? [] : [consentimento.linha]), acoes);
    const scrim = criar('div', 'veio-scrim relato-scrim', null, documento);
    scrim.hidden = true;
    scrim.append(dialogo);
    return { scrim, campo, enviar, fechar, consentimento };
  }

  const comTeclaDeComando = evento => evento.ctrlKey || evento.metaKey;
  const eEnviarPeloTeclado = evento => evento.key === 'Enter' && comTeclaDeComando(evento);

  function abrirCaixinhaDeRelato({ textos, consentido, aoConsentir, aoEnviar, aoFechar, documento = document, dentroDe = documento.body }) {
    const partes = montarCaixinha(textos, consentido, documento);
    const { scrim, campo, enviar } = partes;
    dentroDe.append(scrim);

    let liberado = consentido;
    enviar.disabled = !liberado;

    partes.consentimento.entendido.addEventListener('click', () => {
      liberado = true;
      enviar.disabled = false;
      partes.consentimento.linha.remove();
      campo.focus();
      aoConsentir();
    });

    const modal = abrirModal(scrim, { aoFechar: () => { scrim.remove(); if (aoFechar) aoFechar(); } });

    function enviarAgora() {
      if (!liberado) return;
      const descricao = campo.value;
      modal.fechar();
      aoEnviar(descricao);
    }

    enviar.addEventListener('click', enviarAgora);
    partes.fechar.addEventListener('click', () => modal.fechar());
    campo.addEventListener('keydown', evento => {
      if (!eEnviarPeloTeclado(evento)) return;
      evento.preventDefault();
      enviarAgora();
    });
    return modal;
  }

  const textosDaVoz = textoDaVoz => ({
    titulo: textoDaVoz('REL-02.titulo'),
    rotuloDoCampo: textoDaVoz('REL-02.rotuloDoCampo'),
    dicaDoCampo: textoDaVoz('REL-02.dicaDoCampo'),
    enviar: textoDaVoz('REL-02.enviar'),
    fechar: textoDaVoz('REL-02.fechar'),
    consentimento: textoDaVoz('REL-03.consentimento'),
    entendi: textoDaVoz('REL-03.entendi'),
  });

  const textosDoSiteSemSuporte = textoDaVoz => ({
    ...textosDaVoz(textoDaVoz),
    titulo: textoDaVoz('REL-07.titulo'),
    inicioDaDescricao: textoDaVoz('REL-07.inicioDaDescricao'),
  });

  raiz.CaixinhaDeRelato = Object.freeze({ abrir: abrirCaixinhaDeRelato, textosDaVoz, textosDoSiteSemSuporte });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
