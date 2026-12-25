'use strict';

(function (raiz) {
  const { textoDaVoz } = raiz;
  const { nomeDaFonte } = raiz.Contexto;

  let lista = null;

  function iniciar(ligacao) {
    lista = ligacao.lista;
    configurar();
  }

  function construirFiltroDeFonte() {
    const select = document.getElementById('filtro-fonte');
    const fontes = lista.fontesConferidas();
    select.replaceChildren(
      new Option(textoDaVoz('PAI-10.todasAsFontes'), 'all'),
      ...fontes.map(fonte => new Option(nomeDaFonte(fonte), fonte)));
    select.value = lista.criterio().fonte;
  }

  function nomeNoFiltro(idioma) {
    return idioma === raiz.FiltroDasFrases.IDIOMA_EM_DUVIDA ? textoDaVoz('PAI-10.semIdioma') : textoDaVoz('PAI-10.idioma', { idioma });
  }

  function construirFiltroDeIdioma() {
    const select = document.getElementById('filtro-idioma');
    const contagem = lista.contagemPorIdioma();
    const escolhido = lista.criterio().idioma;
    if (escolhido !== 'all' && !contagem.some(([idioma]) => idioma === escolhido)) return lista.mudarCriterio({ idioma: 'all' });
    const total = contagem.reduce((soma, [, n]) => soma + n, 0);
    const comContagem = (nome, n) => textoDaVoz('PAI-10.comContagem', { nome, n });
    select.replaceChildren(
      new Option(comContagem(textoDaVoz('PAI-10.todosOsIdiomas'), total), 'all'),
      ...contagem.map(([idioma, n]) => new Option(comContagem(nomeNoFiltro(idioma), n), idioma)));
    select.value = lista.criterio().idioma;
  }

  function construirFiltros() {
    construirFiltroDeFonte();
    construirFiltroDeIdioma();
  }

  function configurar() {
    const fonte   = document.getElementById('filtro-fonte');
    const idioma  = document.getElementById('filtro-idioma');
    const ordem   = document.getElementById('filtro-ordem');
    const busca   = document.getElementById('busca-frases');
    const ocultar = document.getElementById('filtro-ocultar');

    construirFiltros();
    busca.placeholder = textoDaVoz('PAI-23');

    fonte.addEventListener('change',   () => lista.mudarCriterio({ fonte: fonte.value }));
    idioma.addEventListener('change',  () => lista.mudarCriterio({ idioma: idioma.value }));
    ordem.addEventListener('change',   () => lista.mudarCriterio({ ordem: ordem.value }, { limpaSelecao: false }));
    ocultar.addEventListener('change', () => lista.mudarCriterio({ esconderEnviadas: ocultar.checked }));
    busca.addEventListener('input',    () => {
      mostrarLimparBusca(busca.value);
      lista.mudarCriterio({ busca: busca.value });
    });
    document.getElementById('btn-limpar-busca').addEventListener('click', limparBusca);
  }

  function mostrarLimparBusca(busca) {
    document.getElementById('btn-limpar-busca').hidden = !busca;
  }

  function ligados() {
    const { fonte, idioma, esconderEnviadas } = lista.criterio();
    return fonte !== 'all' || idioma !== 'all' || esconderEnviadas;
  }

  function limpar() {
    document.getElementById('filtro-fonte').value = 'all';
    document.getElementById('filtro-idioma').value = 'all';
    document.getElementById('filtro-ocultar').checked = false;
    lista.mudarCriterio({ fonte: 'all', idioma: 'all', esconderEnviadas: false });
  }

  function limparBusca() {
    const busca = document.getElementById('busca-frases');
    busca.value = '';
    mostrarLimparBusca('');
    lista.mudarCriterio({ busca: '' });
    busca.focus();
  }

  raiz.FrasesFiltros = { iniciar, construirFiltros, ligados, limpar, limparBusca };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
