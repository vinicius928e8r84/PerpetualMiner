'use strict';

(function (raiz) {
  const { criar, abrirModal, iconeVeio } = raiz.Veio;
  const { RelatoAnexos } = raiz;

  const ID_DO_TITULO = 'relato-titulo';
  const ID_DO_CONSENTIMENTO = 'relato-consentimento';
  const LINHAS_DO_CAMPO = 4;
  const LADO_DA_MINIATURA = 112;
  const CLASSE_DE_SOLTAR = 'relato--soltar';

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

  function blocoDosAnexos({ anexar, dicaDoAnexo }, documento) {
    const lista = criar('ul', 'relato__miniaturas', null, documento);
    lista.hidden = true;
    const botao = botaoDeTexto('veio-botao veio-botao--fantasma relato__anexar', null, documento);
    botao.append(iconeVeio('foto', documento), anexar);
    const linha = criar('div', 'relato__anexar-linha', null, documento);
    linha.append(botao, criar('span', 'relato__anexar-dica', dicaDoAnexo, documento));
    const aviso = criar('p', 'relato__aviso', null, documento);
    aviso.setAttribute('role', 'status');
    const seletor = criar('input', null, null, documento);
    Object.assign(seletor, { type: 'file', multiple: true, accept: RelatoAnexos.TIPOS.join(','), hidden: true });
    const bloco = criar('div', 'relato__anexos', null, documento);
    bloco.append(lista, linha, aviso, seletor);
    return { bloco, lista, botao, aviso, seletor };
  }

  function montarCaixinha(textos, consentido, documento) {
    const fechar = botaoDeTexto('veio-botao-icone veio-modal__fechar', null, documento);
    fechar.setAttribute('aria-label', textos.fechar);
    fechar.append(iconeVeio('fechar', documento));
    const titulo = criar('h2', 'veio-modal__titulo', textos.titulo, documento);
    titulo.id = ID_DO_TITULO;
    const campo = campoDoRelato(textos, documento);
    const anexos = blocoDosAnexos(textos, documento);
    const consentimento = linhaDoConsentimento(textos, documento);
    const enviar = botaoDeTexto('veio-botao veio-botao--primario relato__enviar', textos.enviar, documento);
    const acoes = criar('div', 'veio-modal__acoes', null, documento);
    acoes.append(enviar);

    const dialogo = criar('div', 'veio-modal relato', null, documento);
    dialogo.setAttribute('role', 'dialog');
    dialogo.setAttribute('aria-labelledby', ID_DO_TITULO);
    dialogo.append(fechar, titulo, campo, anexos.bloco, ...(consentido ? [] : [consentimento.linha]), acoes);
    const scrim = criar('div', 'veio-scrim relato-scrim', null, documento);
    scrim.hidden = true;
    scrim.append(dialogo);
    return { scrim, dialogo, campo, anexos, enviar, fechar, consentimento };
  }

  const lerComoDataUrl = arquivo => new Promise((resolver, recusar) => {
    const leitor = new FileReader();
    leitor.onload = () => resolver(leitor.result);
    leitor.onerror = () => recusar(leitor.error);
    leitor.readAsDataURL(arquivo);
  });

  async function lerUmAnexoQueAbreComoImagem(arquivo) {
    const imagem = await createImageBitmap(arquivo).catch(() => null);
    if (!imagem) return null;
    return { imagem, dataUrl: await lerComoDataUrl(arquivo) };
  }

  function desenharAMiniatura({ imagem }, documento) {
    const tela = criar('canvas', 'relato__miniatura-imagem', null, documento);
    tela.width = LADO_DA_MINIATURA;
    tela.height = LADO_DA_MINIATURA;
    tela.setAttribute('role', 'img');
    const escala = LADO_DA_MINIATURA / Math.min(imagem.width, imagem.height);
    const [largura, altura] = [imagem.width * escala, imagem.height * escala];
    tela.getContext('2d').drawImage(imagem, (LADO_DA_MINIATURA - largura) / 2, (LADO_DA_MINIATURA - altura) / 2, largura, altura);
    imagem.close();
    return tela;
  }

  const temArquivos = evento => Boolean(evento.dataTransfer?.types?.includes('Files'));

  function ficarComOArrasto(evento) {
    evento.preventDefault();
    evento.stopPropagation();
  }

  function ligarOsAnexos({ scrim, dialogo, anexos: partes }, textos, documento) {
    const anexos = [];
    let leitura = Promise.resolve();

    const dizer = problema => { partes.aviso.textContent = problema ? textos.avisos[problema] : ''; };

    function itemDaMiniatura(anexo, posicao) {
      anexo.tela.setAttribute('aria-label', textos.miniatura(posicao + 1));
      const tirar = botaoDeTexto('veio-botao-icone relato__tirar', null, documento);
      tirar.setAttribute('aria-label', textos.tirar(posicao + 1));
      tirar.append(iconeVeio('fechar', documento));
      tirar.addEventListener('click', () => tirarO(posicao));
      const item = criar('li', 'relato__miniatura', null, documento);
      item.append(anexo.tela, tirar);
      return item;
    }

    function desenhar() {
      partes.lista.replaceChildren(...anexos.map(itemDaMiniatura));
      partes.lista.hidden = anexos.length === 0;
    }

    function tirarO(posicao) {
      anexos.splice(posicao, 1);
      dizer(null);
      desenhar();
      const botoes = partes.lista.querySelectorAll('.relato__tirar');
      (botoes[Math.min(posicao, botoes.length - 1)] ?? partes.botao).focus();
    }

    async function acrescentar(arquivos) {
      const { aceitos, problema } = RelatoAnexos.avaliar(arquivos, anexos.length);
      const lidos = await Promise.all(aceitos.map(lerUmAnexoQueAbreComoImagem));
      const abertos = lidos.filter(Boolean);
      anexos.push(...abertos.map(lido => ({ dataUrl: lido.dataUrl, tela: desenharAMiniatura(lido, documento) })));
      dizer(problema ?? (abertos.length < lidos.length ? RelatoAnexos.PROBLEMA.TIPO : null));
      desenhar();
    }

    function anexar(lista) {
      const arquivos = [...(lista ?? [])];
      if (arquivos.length) leitura = leitura.then(() => acrescentar(arquivos)).catch(() => dizer(RelatoAnexos.PROBLEMA.TIPO));
    }

    function soltar(evento) {
      if (!temArquivos(evento)) return;
      ficarComOArrasto(evento);
      dialogo.classList.remove(CLASSE_DE_SOLTAR);
      anexar(evento.dataTransfer.files);
    }

    function arrastarPorCima(evento) {
      if (!temArquivos(evento)) return;
      ficarComOArrasto(evento);
      evento.dataTransfer.dropEffect = 'copy';
      dialogo.classList.add(CLASSE_DE_SOLTAR);
    }

    partes.botao.addEventListener('click', () => partes.seletor.click());
    partes.seletor.addEventListener('change', () => {
      anexar(partes.seletor.files);
      partes.seletor.value = '';
    });
    dialogo.addEventListener('paste', evento => {
      const arquivos = evento.clipboardData?.files;
      if (!arquivos?.length) return;
      evento.preventDefault();
      anexar(arquivos);
    });
    for (const tipo of ['dragenter', 'dragover']) scrim.addEventListener(tipo, arrastarPorCima);
    scrim.addEventListener('dragleave', evento => { if (!scrim.contains(evento.relatedTarget)) dialogo.classList.remove(CLASSE_DE_SOLTAR); });
    scrim.addEventListener('drop', soltar);

    return { quandoProntos: () => leitura.then(() => anexos.map(({ dataUrl }) => dataUrl)) };
  }

  const comTeclaDeComando = evento => evento.ctrlKey || evento.metaKey;
  const eEnviarPeloTeclado = evento => evento.key === 'Enter' && comTeclaDeComando(evento);

  function abrirCaixinhaDeRelato({ textos, consentido, aoConsentir, aoEnviar, aoFechar, documento = document, dentroDe = documento.body }) {
    const partes = montarCaixinha(textos, consentido, documento);
    const { scrim, campo, enviar } = partes;
    dentroDe.append(scrim);
    const anexos = ligarOsAnexos(partes, textos, documento);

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
      anexos.quandoProntos().then(lista => aoEnviar(descricao, lista));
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
    anexar: textoDaVoz('REL-07.anexar'),
    dicaDoAnexo: textoDaVoz('REL-07.dica'),
    miniatura: n => textoDaVoz('REL-07.miniatura', { n }),
    tirar: n => textoDaVoz('REL-07.tirar', { n }),
    avisos: {
      [raiz.RelatoAnexos.PROBLEMA.TIPO]: textoDaVoz('REL-07.tipo'),
      [raiz.RelatoAnexos.PROBLEMA.TAMANHO]: textoDaVoz('REL-07.tamanho'),
      [raiz.RelatoAnexos.PROBLEMA.QUANTOS]: textoDaVoz('REL-07.quantos'),
    },
  });

  const textosDoSiteSemSuporte = textoDaVoz => ({
    ...textosDaVoz(textoDaVoz),
    titulo: textoDaVoz('REL-08.titulo'),
    inicioDaDescricao: textoDaVoz('REL-08.inicioDaDescricao'),
  });

  raiz.CaixinhaDeRelato = Object.freeze({ abrir: abrirCaixinhaDeRelato, textosDaVoz, textosDoSiteSemSuporte });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
