'use strict';

(function (raiz) {
  const { fonteDaFrase } = raiz.Contexto;
  const { foiEnviadaAoAnki, STATUS_ENVIADA_AO_ANKI } = raiz.FiltroDasFrases;

  const POR_PAGINA = 10;

  const fonteGravada = frase => frase.contexto?.fonte || frase.streaming || '';

  function idsTrocados(antes = [], agora) {
    const idsDeAntes = new Set(antes.map(f => f.id));
    const idsDeAgora = new Set(agora.map(f => f.id));
    const entraram = new Set(agora.filter(f => f.nascimento && !idsDeAntes.has(f.id)).map(f => f.nascimento));
    return antes.filter(f => !idsDeAgora.has(f.id) && entraram.has(f.nascimento)).map(f => f.id);
  }

  function criarSelecao({ avisar, idsDaPagina, visiveis }) {
    const marcadas = new Set();

    function marcar(id, marcada) {
      if (marcada) marcadas.add(id);
      else         marcadas.delete(id);
      avisar('selecao', [id]);
    }

    function alternarPagina() {
      const ids = idsDaPagina();
      const todasMarcadas = ids.every(id => marcadas.has(id));
      if (todasMarcadas) ids.forEach(id => marcadas.delete(id));
      else               ids.forEach(id => marcadas.add(id));
      avisar('selecao', ids);
    }

    function selecionarTodas() {
      visiveis().forEach(f => marcadas.add(f.id));
      avisar('selecao', idsDaPagina());
    }

    function desmarcarTodas() {
      const ids = [...marcadas];
      marcadas.clear();
      avisar('selecao', ids);
    }

    return {
      marcadas, marcar, alternarPagina, selecionarTodas, desmarcarTodas,
      tem: id => marcadas.has(id),
      tirar: ids => ids.forEach(id => marcadas.delete(id)),
      limpar: () => marcadas.clear(),
    };
  }

  function criar({ historico, filtrar, porPagina = POR_PAGINA }) {
    let frases = [];
    let visiveis = [];
    let pagina = 1;
    let carregada = false;
    const palavras = {};
    const criterio = { fonte: 'all', idioma: 'all', esconderEnviadas: false, busca: '', ordem: 'novas' };
    const ouvintes = [];

    const avisar = (tipo, detalhe) => ouvintes.forEach(ouvinte => ouvinte(tipo, detalhe));
    const selecao = criarSelecao({ avisar, idsDaPagina: () => idsDaPagina(), visiveis: () => visiveis });
    const indiceDe = id => frases.findIndex(f => f.id === id);
    const totalPaginas = () => Math.max(1, Math.ceil(visiveis.length / porPagina));

    function recalcular() {
      visiveis = filtrar(frases, criterio);
      pagina = Math.min(pagina, totalPaginas());
    }

    function conferirFonte() {
      const fontes = [...new Set(frases.map(fonteDaFrase).filter(Boolean))];
      if (criterio.fonte !== 'all' && !fontes.includes(criterio.fonte)) criterio.fonte = 'all';
      return fontes;
    }

    function guardarPalavrasDeTodas() {
      Object.keys(palavras).forEach(id => delete palavras[id]);
      frases.forEach(f => { if (f.keywords?.length) palavras[f.id] = f.keywords; });
    }

    function carregou(novas) {
      if (novas) frases = novas;
      guardarPalavrasDeTodas();
      carregada = true;
      conferirFonte();
      recalcular();
      avisar('carregou');
    }

    function receberDoArmazenamento(locais, { comConta, antes }) {
      if (!comConta) return carregou(locais);
      const trocadas = idsTrocados(antes, locais);
      retirar(trocadas);
      selecao.tirar(trocadas);
      const existentes = new Set(frases.map(f => String(f.id)));
      const adicionadas = locais.filter(f => !existentes.has(String(f.id)));
      if (adicionadas.length) carregou([...adicionadas, ...frases]);
    }

    function editarCampos(idx, campos) {
      frases[idx] = { ...frases[idx], ...campos };
      return historico.editar(frases[idx].id, campos);
    }

    function retirar(ids) {
      const saem = new Set(ids);
      frases = frases.filter(f => !saem.has(f.id));
      ids.forEach(id => delete palavras[id]);
      return saem;
    }

    async function apagar(ids) {
      const saem = retirar(ids);
      selecao.tirar(ids);
      avisar('apagando', saem);
      await historico.apagar(ids);
      recalcular();
      avisar('apagou');
    }

    function apagarTudo(ids) {
      retirar(ids);
      selecao.limpar();
      avisar('selecao', []);
      return historico.apagar(ids).then(() => {
        pagina = 1;
        recalcular();
        avisar('apagou');
      });
    }

    async function marcarEnviadas(ids) {
      const marcar = new Set(ids.map(Number));
      const marcadas = [];
      frases = frases.map(frase => {
        if (!marcar.has(Number(frase.id)) || foiEnviadaAoAnki(frase)) return frase;
        const atualizada = { ...frase, status: STATUS_ENVIADA_AO_ANKI };
        marcadas.push(atualizada);
        return atualizada;
      });
      if (marcadas.length === 0) return marcadas;
      await historico.marcarEnviadas(marcadas.map(f => f.id));
      recalcular();
      avisar('mudou');
      return marcadas;
    }

    function definirPalavras(id, novas) {
      if (!novas || novas.length === 0) delete palavras[id];
      else palavras[id] = novas;
      const idx = indiceDe(id);
      if (idx < 0) return null;
      editarCampos(idx, { keywords: palavras[id] || [], autoKeyword: false });
      avisar('palavras', id);
      return frases[idx];
    }

    function mudarTexto(id, texto, idioma, novas) {
      const idx = indiceDe(id);
      if (idx < 0) return null;
      if (novas.length) palavras[id] = novas;
      else delete palavras[id];
      editarCampos(idx, { texto, idioma, keywords: novas });
      recalcular();
      avisar('mudou');
      return frases[idx];
    }

    function terminarContexto() {
      conferirFonte();
      recalcular();
      avisar('contexto');
    }

    function mudarContextoDeUma(id, { fonte, titulo, detalhe }) {
      const idx = indiceDe(id);
      if (idx < 0) return null;
      const novaFonte = fonte || fonteGravada(frases[idx]);
      const pronta = editarCampos(idx, { streaming: novaFonte, contexto: { fonte: novaFonte, titulo, detalhe } }).then(terminarContexto);
      return { frase: frases[idx], pronta };
    }

    function mudarContextoDeVarias(ids, { fonte, titulo, detalhe }) {
      const alvo = new Set(ids);
      const preenchidos = Object.fromEntries(Object.entries({ fonte, titulo, detalhe }).filter(([, v]) => v));
      const edicoes = new Map();
      frases = frases.map(f => {
        if (!alvo.has(f.id)) return f;
        const contexto = { ...(f.contexto || { fonte: f.streaming || '', titulo: '', detalhe: '' }), ...preenchidos };
        edicoes.set(f.id, { ...(fonte ? { streaming: fonte } : {}), contexto });
        return { ...f, ...edicoes.get(f.id) };
      });
      const editadas = frases.filter(f => edicoes.has(f.id));
      return { editadas, pronta: historico.editarVarias(edicoes).then(terminarContexto) };
    }

    function mudarCriterio(campos, { limpaSelecao = true } = {}) {
      Object.assign(criterio, campos);
      if (limpaSelecao) selecao.limpar();
      pagina = 1;
      recalcular();
      avisar('mudou');
    }

    function irPara(p) {
      pagina = Math.max(1, Math.min(p, totalPaginas()));
      avisar('mudou');
    }

    function idsDaPagina() {
      const inicio = (pagina - 1) * porPagina;
      return visiveis.slice(inicio, inicio + porPagina).map(f => f.id);
    }

    return {
      assinar: ouvinte => { ouvintes.push(ouvinte); },
      frases: () => frases,
      frase: id => frases.find(f => f.id === id),
      frasesPorId: ids => {
        const pedidas = new Set(ids.map(Number));
        return frases.filter(f => pedidas.has(Number(f.id)));
      },
      visiveis: () => visiveis,
      pagina: () => pagina,
      totalPaginas,
      idsDaPagina,
      carregada: () => carregada,
      criterio: () => ({ ...criterio }),
      palavras: id => palavras[id] || [],
      selecionada: selecao.tem,
      quantasSelecionadas: () => selecao.marcadas.size,
      idsSelecionados: () => frases.filter(f => selecao.tem(f.id)).map(f => f.id),
      fontesConferidas: conferirFonte,
      carregou,
      receberDoArmazenamento,
      apagar,
      apagarTudo,
      marcarEnviadas,
      definirPalavras,
      mudarTexto,
      mudarContextoDeUma,
      mudarContextoDeVarias,
      mudarCriterio,
      irPara,
      marcar: selecao.marcar,
      alternarPagina: selecao.alternarPagina,
      selecionarTodas: selecao.selecionarTodas,
      desmarcarTodas: selecao.desmarcarTodas,
    };
  }

  raiz.ListaDeFrases = { criar, fonteGravada, POR_PAGINA };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
