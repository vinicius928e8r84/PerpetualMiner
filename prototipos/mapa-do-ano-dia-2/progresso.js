'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const contas = criarContas(ANO);
  const textos = criarTextos(contas);
  const alcancados = contas.marcos.filter(marco => !marco.futuro);
  const comFrases = contas.cadaDia({ de: contas.desde, ate: contas.hoje }).filter(dia => contas.registro(dia).frases.length);
  const NOME_DO_PASSO = { dia: ['Dia anterior', 'Dia seguinte'], semana: ['Semana anterior', 'Semana seguinte'], mes: ['Mês anterior', 'Mês seguinte'], ano: ['Ano anterior', 'Ano seguinte'], marco: ['Marco anterior', 'Marco seguinte'] };

  const estado = { tipo: 'semana', dia: comFrases.at(-1), marco: alcancados.at(-1) };

  const mapa = criarMapa(contas, textos, {
    aoAbrirDia: dia => ir({ tipo: 'dia', dia }),
    aoAbrirMes: dia => ir({ tipo: 'mes', dia: dentroDosDados(dia) }),
    aoTocarNoMarco: tocarNoMarco,
  });
  const mostrarConteudo = criarConteudo(contas, textos, { aoAbrir: ir, aoTocarNoMarco: tocarNoMarco });

  function dentroDosDados(dia) {
    return [dia, contas.desde, contas.hoje].sort()[1];
  }

  function tocarNoMarco(marco) {
    ir(marco.futuro ? { tipo: 'marco', marco } : { tipo: 'dia', dia: marco.dia });
  }

  function vizinhoDoEstado(passo) {
    if (estado.tipo !== 'marco') {
      const dia = contas.vizinho(estado.tipo, estado.dia, passo);
      return dia && { dia };
    }
    const marco = contas.marcos[contas.marcos.indexOf(estado.marco) + passo];
    return marco && { marco };
  }

  function mostrarControles() {
    const { tipo, dia, marco } = estado;
    for (const botao of document.querySelectorAll('[data-tipo]')) botao.setAttribute('aria-pressed', String(botao.dataset.tipo === tipo));
    $('titulo').textContent = tipo === 'marco' ? textos.nomeDoMarco(marco) : textos.titulo(tipo, dia);
    $('apoio').textContent = tipo === 'marco' ? textos.apoioDoMarco(marco) : textos.apoio(tipo, dia);
    [$('antes'), $('depois')].forEach((seta, i) => {
      seta.disabled = !vizinhoDoEstado(i ? 1 : -1);
      seta.setAttribute('aria-label', NOME_DO_PASSO[tipo][i]);
    });
  }

  function desenhar() {
    mostrarControles();
    mapa.mostrar(estado);
    mostrarConteudo(estado);
  }

  function manterOFoco(focado) {
    const perdeuOFoco = [!focado.isConnected, focado.disabled, !focado.offsetParent].some(Boolean);
    if (focado !== document.body && perdeuOFoco) $('titulo').focus({ preventScroll: true });
  }

  function trazerOConteudo() {
    const falta = $('conteudo').getBoundingClientRect().top - document.querySelector('.controles').getBoundingClientRect().bottom;
    if (falta < 0) scrollBy(0, falta - 8);
  }

  function ir(mudanca) {
    const focado = document.activeElement;
    Object.assign(estado, mudanca);
    if (mudanca.marco && !mudanca.marco.futuro) estado.dia = mudanca.marco.dia;
    desenhar();
    manterOFoco(focado);
    trazerOConteudo();
  }

  function andar(passo) {
    const topo = $('conteudo').getBoundingClientRect().top;
    const conteudoNaTela = topo < innerHeight / 2;
    ir(vizinhoDoEstado(passo));
    if (conteudoNaTela) scrollBy(0, $('conteudo').getBoundingClientRect().top - topo);
  }

  function escolherTipo(tipo) {
    const noDia = alcancados.find(marco => marco.dia === estado.dia);
    ir(tipo === 'marco' ? { tipo, marco: noDia || estado.marco } : { tipo });
  }

  for (const botao of document.querySelectorAll('[data-tipo]')) botao.onclick = () => escolherTipo(botao.dataset.tipo);
  $('antes').onclick = () => andar(-1);
  $('depois').onclick = () => andar(1);
  $('inicio').onclick = evento => {
    evento.preventDefault();
    ir({ tipo: 'semana', dia: comFrases.at(-1) });
    scrollTo(0, 0);
  };
  $('ano').textContent = `${contas.hoje.slice(0, 4)}, desde ${textos.porExtenso(contas.desde)}`;
  desenhar();
})();
