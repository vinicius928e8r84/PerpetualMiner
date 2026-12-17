'use strict';

(function (raiz) {
  const { textoDaVoz, FrasesCartao, FrasesAcoes } = raiz;
  const { refletirSelecao } = raiz.Veio;

  let lista = null;

  function iniciar(ligacao) {
    lista = ligacao.lista;
    lista.assinar((tipo, ids) => {
      if (tipo !== 'selecao') return;
      ids.forEach(FrasesCartao.refletirSelecao);
      atualizarContador();
    });
    document.getElementById('btn-bulk-edit').addEventListener('click', () => FrasesAcoes.abrirEditarContexto(lista.idsSelecionados()));
    document.getElementById('btn-delete-selected').addEventListener('click', () => FrasesAcoes.pedirParaApagar(lista.idsSelecionados()));
    document.getElementById('sel-pagina').addEventListener('change', lista.alternarPagina);
    document.getElementById('btn-sel-todas').addEventListener('click', lista.selecionarTodas);
    document.getElementById('btn-desmarcar-todas').addEventListener('click', () => {
      lista.desmarcarTodas();
      document.getElementById('sel-pagina').focus();
    });
    document.getElementById('frases-lista').addEventListener('change', aoMarcarUmaFrase);
  }

  function atualizarContador() {
    const linha = document.getElementById('frases-selecao');
    const idsPag = lista.idsDaPagina();
    const n = lista.quantasSelecionadas();
    const naPagina = idsPag.filter(lista.selecionada).length;

    linha.hidden = !lista.carregada() || (idsPag.length === 0 && n === 0);
    refletirSelecao(document.getElementById('sel-pagina'), naPagina, idsPag.length);
    linha.classList.toggle('frases-selecao--barra', n > 0);
    document.getElementById('sel-pagina-rotulo').classList.toggle('veio-so-leitor', n > 0);
    document.getElementById('frases-barra').hidden = n === 0;
    if (n === 0) return;

    document.getElementById('selection-count').textContent = textoDaVoz('PAI-06', { n });
    const todas = document.getElementById('btn-sel-todas');
    const paginaInteira = idsPag.length > 0 && naPagina === idsPag.length;
    todas.hidden = !paginaInteira || lista.visiveis().every(f => lista.selecionada(f.id));
    if (!todas.hidden) todas.textContent = textoDaVoz('PAI-32.selecionarTodas', { n: lista.visiveis().length });
  }

  function aoMarcarUmaFrase(e) {
    const chk = e.target.closest('.frase-check');
    if (chk) lista.marcar(Number(chk.dataset.id), chk.checked);
  }

  raiz.FrasesSelecao = { iniciar, atualizarContador };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
