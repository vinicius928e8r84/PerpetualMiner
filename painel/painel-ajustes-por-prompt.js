'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, AjustesDeEnvio, AjustesPorPrompt } = raiz;
  const { elemento } = Veio;
  const { IMAGENS, SOTAQUES } = AjustesDeEnvio;
  const porId = id => document.getElementById(id);

  const NOME_DO_AJUSTE = {
    deckName: 'BRG-07.baralho', nivel: 'BRG-42.titulo', imageSource: 'BRG-07.imagens', ttsWordTld: 'BRG-07.sotaquePalavra', ttsPhraseTld: 'BRG-07.sotaqueFrase',
  };
  const VOZ_DA_IMAGEM = { [IMAGENS.FOTO_REAL]: 'BRG-07.fotoReal', [IMAGENS.GERADA_POR_IA]: 'BRG-07.geradaPorIa' };
  function nomeDoSotaque(lang, tld) {
    const voz = SOTAQUES[lang].find(([valor]) => valor === tld)?.[1];
    return voz ? textoDaVoz(voz) : tld;
  }

  const VALOR_LEGIVEL = {
    deckName: (_lang, valor) => AjustesDeEnvio.nomeDoBaralho(valor),
    nivel: (_lang, valor) => textoDaVoz(`BRG-42.${valor}`),
    imageSource: (_lang, valor) => textoDaVoz(VOZ_DA_IMAGEM[valor]),
    ttsWordTld: nomeDoSotaque,
    ttsPhraseTld: nomeDoSotaque,
  };

  const estado = { aberto: false, conferido: null, ocupado: false };

  const nomeDoIdioma = lang => raiz.idiomaDe(lang);

  function textoDaMudanca({ lang, campo, de, para }) {
    const legivel = VALOR_LEGIVEL[campo];
    return textoDaVoz('BRG-53.mudanca', {
      idioma: nomeDoIdioma(lang), ajuste: textoDaVoz(NOME_DO_AJUSTE[campo]), de: legivel(lang, de), para: legivel(lang, para),
    });
  }

  function cabeca() {
    const alternador = elemento('button', 'cfg-alternar', textoDaVoz('BRG-53.titulo'));
    alternador.type = 'button';
    alternador.id = 'ajustes-prompt-titulo';
    alternador.setAttribute('aria-controls', 'ajustes-prompt-corpo');
    alternador.setAttribute('aria-expanded', 'false');
    alternador.addEventListener('click', evento => { evento.stopPropagation(); alternar(); });
    const no = elemento('div', 'cfg-cabeca',
      elemento('span', 'cfg-icone', Veio.iconeVeio('ia')),
      elemento('div', 'cfg-titulos',
        elemento('h2', 'shell-card__titulo', alternador),
        elemento('p', 'cfg-descricao', textoDaVoz('BRG-53.descricao'))),
      elemento('span', 'cfg-resumo'),
      elemento('span', 'cfg-chevron', Veio.iconeVeio('abrir')));
    no.addEventListener('click', alternar);
    return no;
  }

  function alternar() {
    estado.aberto = !estado.aberto;
    porId('ajustes-prompt').classList.toggle('cfg-card--aberto', estado.aberto);
    porId('ajustes-prompt-titulo').setAttribute('aria-expanded', String(estado.aberto));
    porId('ajustes-prompt-corpo').hidden = !estado.aberto;
  }

  function passoDeCopiar() {
    const situacao = elemento('span', 'ajustes-campo__ajuda');
    situacao.id = 'ajustes-prompt-copia';
    situacao.setAttribute('role', 'status');
    const copiar = Veio.botao('veio-botao--contorno', textoDaVoz('BRG-53.copiar'));
    copiar.addEventListener('click', () => copiarOPrompt(situacao));
    return elemento('div', 'ajustes-campo',
      elemento('span', 'ajustes-campo__rotulo', textoDaVoz('BRG-53.copiarPasso')),
      elemento('div', 'ajustes-acoes', copiar, situacao));
  }

  async function copiarOPrompt(situacao) {
    try {
      await navigator.clipboard.writeText(AjustesPorPrompt.textoDoPrompt());
      situacao.textContent = textoDaVoz('BRG-53.copiado');
    } catch {
      situacao.textContent = textoDaVoz('BRG-53.naoCopiou');
    }
  }

  function passoDeColar() {
    const campo = elemento('textarea', 'veio-campo ajustes-prompt__resposta');
    campo.id = 'ajustes-prompt-resposta';
    campo.rows = 6;
    campo.spellcheck = false;
    campo.setAttribute('aria-describedby', 'ajustes-prompt-resposta-ajuda');
    campo.addEventListener('input', () => mostrarResultado(null));
    const rotulo = elemento('label', 'ajustes-campo__rotulo', textoDaVoz('BRG-53.campo'));
    rotulo.htmlFor = campo.id;
    const ajuda = elemento('span', 'ajustes-campo__ajuda', textoDaVoz('BRG-53.colarPasso'));
    ajuda.id = 'ajustes-prompt-resposta-ajuda';
    const conferir = Veio.botao('veio-botao--secundario', textoDaVoz('BRG-53.conferir'));
    conferir.addEventListener('click', () => conferirAResposta(campo.value));
    return elemento('div', 'ajustes-campo', rotulo, ajuda, campo, elemento('div', 'ajustes-acoes', conferir));
  }

  async function conferirAResposta(texto) {
    const conferido = AjustesPorPrompt.conferir(texto, await AjustesDeEnvio.ler());
    estado.conferido = conferido.ok ? conferido : null;
    mostrarResultado(conferido.ok ? listaDasMudancas(conferido) : semMudancas(conferido));
  }

  function linhaDoQueFicouDeFora(deFora) {
    return deFora ? [elemento('p', 'ajustes-campo__ajuda', textoDaVoz('BRG-53.deFora', { n: deFora }))] : [];
  }

  function semMudancas({ motivo, deFora }) {
    const texto = elemento('p', motivo === 'sem_configuracao' ? 'veio-campo-erro' : 'ajustes-prompt__nota',
      textoDaVoz(motivo === 'sem_configuracao' ? 'BRG-53.semConfiguracao' : 'BRG-53.nadaMuda'));
    texto.setAttribute('role', motivo === 'sem_configuracao' ? 'alert' : 'status');
    return [texto, ...linhaDoQueFicouDeFora(deFora)];
  }

  function listaDasMudancas(conferido) {
    const titulo = elemento('h3', 'ajustes-campo__rotulo', textoDaVoz('BRG-53.vaiMudar'));
    titulo.id = 'ajustes-prompt-mudancas-titulo';
    const lista = elemento('ul', 'ajustes-prompt__mudancas', ...conferido.mudancas.map(mudanca => elemento('li', '', textoDaMudanca(mudanca))));
    lista.setAttribute('aria-labelledby', titulo.id);
    const aplicar = Veio.botao('veio-botao--primario', textoDaVoz('BRG-53.aplicar'));
    aplicar.addEventListener('click', () => aplicarAsMudancas(conferido));
    const cancelar = Veio.botao('veio-botao--fantasma', textoDaVoz('BRG-53.cancelar'));
    cancelar.addEventListener('click', () => { estado.conferido = null; mostrarResultado(null); });
    return [titulo, lista, ...linhaDoQueFicouDeFora(conferido.deFora), elemento('div', 'ajustes-acoes', aplicar, cancelar)];
  }

  function mostrarResultado(partes) {
    if (!partes) estado.conferido = null;
    porId('ajustes-prompt-resultado').replaceChildren(...(partes || []));
  }

  async function gravar(registro) {
    if (estado.ocupado) return null;
    estado.ocupado = true;
    try {
      return await AjustesPorPrompt.aplicar(registro);
    } catch (erro) {
      mostrarAviso({ texto: textoDaVoz('BRG-53.naoSalvou'), detalhes: String(erro?.message || erro) });
      return null;
    } finally {
      estado.ocupado = false;
    }
  }

  async function aplicarAsMudancas(conferido) {
    const resultado = await gravar(conferido);
    if (!resultado) return;
    mostrarResultado(null);
    if (resultado.ok) return mostrarAviso({ tom: 'info', texto: textoDaVoz('BRG-53.aplicados'), desfazer: resultado.desfazer });
    const idioma = nomeDoIdioma(resultado.lang);
    if (resultado.desfazer) return mostrarAviso({ texto: textoDaVoz('BRG-53.mudaramEmParte', { idioma }), desfazer: resultado.desfazer });
    mostrarAviso({ texto: textoDaVoz('BRG-53.mudaramAntes', { idioma }) });
  }

  async function desfazer(registro) {
    const resultado = await gravar(registro);
    if (!resultado) return;
    if (resultado.ok) {
      fecharAviso();
      return Veio.mostrarToastDeSucesso(textoDaVoz('BRG-53.desfeitos'));
    }
    const idioma = nomeDoIdioma(resultado.lang);
    mostrarAviso({ texto: textoDaVoz(resultado.desfazer ? 'BRG-53.naoDesfezEmParte' : 'BRG-53.naoDesfez', { idioma }) });
  }

  function mostrarAviso({ tom, texto, detalhes, desfazer: registro }) {
    const acao = registro ? { rotulo: textoDaVoz('BRG-53.desfazer'), aoUsar: () => desfazer(registro) } : undefined;
    porId('ajustes-prompt-aviso').replaceChildren(Veio.montarAviso({ tom, texto, acao, detalhes, rotuloDeFechar: textoDaVoz('PAI-34'), aoFechar: fecharAviso }));
  }

  function fecharAviso() {
    porId('ajustes-prompt-aviso').replaceChildren();
  }

  function montar() {
    const resultado = elemento('div', 'ajustes-prompt__resultado');
    resultado.id = 'ajustes-prompt-resultado';
    const aviso = elemento('div', 'ajustes-prompt__aviso');
    aviso.id = 'ajustes-prompt-aviso';
    const corpo = elemento('div', 'cfg-corpo ajustes-prompt__corpo', passoDeCopiar(), passoDeColar(), resultado, aviso);
    corpo.id = 'ajustes-prompt-corpo';
    corpo.hidden = true;
    const cartao = elemento('section', 'shell-card cfg-card ajustes-prompt', cabeca(), corpo);
    cartao.id = 'ajustes-prompt';
    cartao.setAttribute('aria-labelledby', 'ajustes-prompt-titulo');
    porId('ajustes-prompt-lugar').replaceWith(cartao);
  }

  document.addEventListener('DOMContentLoaded', montar);
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
