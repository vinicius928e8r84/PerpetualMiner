'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, Shell, ContasDoHistorico, MapaDoAno, MapaDoProgresso } = raiz;
  const { criar, botao } = Veio;
  const AREA = 'progresso';
  const porId = id => document.getElementById(id);
  const tipos = () => [...document.querySelectorAll('input[name="progresso-tipo"]')];

  const escolha = { tipo: 'semana', dia: null };
  let lista = null;
  let vista = null;

  function escolher(nova) {
    if (!nova) return;
    Object.assign(escolha, nova);
    desenhar();
  }

  function desenhar() {
    if (Shell.areaAtual() !== AREA || !lista.carregada()) return;
    const contas = ContasDoHistorico.contar(lista.frases(), Date.now());
    vista = MapaDoAno.montar(contas, escolha);
    if (vista) escolha.dia = vista.dia;

    mostrarOTotal(contas);
    mostrarOVazio(contas);
    porId('progresso-corpo').hidden = !vista;
    if (vista) mostrarOPeriodo(contas.periodos.dia.atual.fim);
  }

  function mostrarOTotal(contas) {
    const partes = [];
    if (contas) partes.push(textoDaVoz('PRG-01.historico', { n: contas.total }));
    if (contas?.semHora) partes.push(textoDaVoz('PRG-01.semData', { n: contas.semHora }));
    porId('progresso-historico').textContent = partes.join(' · ');
  }

  function vazioDe(contas) {
    if (!contas) return { caso: 'novo' };
    if (!vista) return { caso: 'semData' };
    return vista.ano.total === 0 ? { caso: 'ano', ano: String(vista.ano.numero) } : null;
  }

  function mostrarOVazio(contas) {
    const vazio = vazioDe(contas);
    const lugar = porId('progresso-vazio');
    lugar.hidden = !vazio;
    lugar.replaceChildren();
    if (!vazio) return;
    lugar.append(
      criar('p', 'veio-vazio__titulo', textoDaVoz(`PRG-05.${vazio.caso}`, vazio)),
      criar('p', 'veio-vazio__texto', textoDaVoz(`PRG-05.${vazio.caso}Texto`)));
    if (vazio.caso === 'ano') lugar.append(botaoDoAnoComFrases(contas));
  }

  function botaoDoAnoComFrases(contas) {
    const { fim } = contas.periodos.ano.serie.findLast(({ total, fim: ultimo }) => total && Number(ultimo.slice(0, 4)) < vista.ano.numero);
    const ver = botao('veio-botao--contorno', textoDaVoz('PRG-05.ver', { ano: fim.slice(0, 4) }));
    ver.addEventListener('click', () => {
      escolher({ tipo: 'ano', dia: fim });
      tipos().find(radio => radio.checked).focus();
    });
    return ver;
  }

  function mostrarOPeriodo(hoje) {
    const { tipo, periodo } = vista;
    for (const radio of tipos()) radio.checked = radio.value === tipo;
    porId('progresso-periodo').textContent = MapaDoProgresso.nomeDoPeriodo(tipo, periodo);
    porId('progresso-anterior').setAttribute('aria-disabled', String(!vista.anteriorA));
    porId('progresso-proxima').setAttribute('aria-disabled', String(!vista.proxima));

    const anoVazio = vista.ano.total === 0;
    porId('progresso-mapa').hidden = anoVazio;
    porId('progresso-numeros').hidden = anoVazio;
    if (anoVazio) return;
    MapaDoProgresso.desenhar(porId('progresso-mapa'), { ...vista, hoje }, escolher);
    mostrarOsNumeros();
  }

  function mostrarOsNumeros() {
    const { tipo, periodo, anterior, comparacao } = vista;
    porId('progresso-total').textContent = periodo.total.toLocaleString('pt-BR');
    porId('progresso-comparacao').textContent = textoDaVoz(`PRG-03.${comparacao.caso}_${tipo}`, { n: comparacao.diferenca });
    porId('progresso-antes').hidden = !anterior;
    if (!anterior) return;
    porId('progresso-antes-legenda').textContent = textoDaVoz(`PRG-03.antes_${tipo}`);
    porId('progresso-antes-total').textContent = anterior.total.toLocaleString('pt-BR');
  }

  function iniciar({ lista: aLista }) {
    if (!raiz.PROGRESSO_LIGADO) return;
    lista = aLista;
    for (const radio of tipos()) radio.addEventListener('change', () => escolher({ tipo: radio.value }));
    porId('progresso-anterior').addEventListener('click', () => escolher(vista.anteriorA));
    porId('progresso-proxima').addEventListener('click', () => escolher(vista.proxima));
    Shell.aoEntrarNaArea(AREA, desenhar);
    lista.assinar(desenhar);
  }

  raiz.Progresso = Object.freeze({ iniciar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
