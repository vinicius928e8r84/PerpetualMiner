/* A escolha (dia, semana, mês, ano ou marco) e o que ela muda na tela. */
(() => {
  'use strict';

  const { $, compacto, hoje, desde, abre, marcos, meses, periodo, titulo, vizinho, dataPorExtenso, dataTitulo, dataCurta, somar, contar, totalDoAno, ano, formatar } = Ano;

  const estado = { tipo: 'semana', dia: hoje, marco: 0, metrica: 'mineracao' };
  let antesDoDia = 'semana'; // para onde a folha do celular volta ao fechar

  function escolher(nova) {
    if (nova.tipo === 'dia' && estado.tipo !== 'dia') antesDoDia = estado.tipo;
    Object.assign(estado, nova);
    desenhar();
  }

  const abrirDia = n => { if (abre(n)) escolher({ tipo: 'dia', dia: n }); };

  function abrirMarco(i) {
    if (marcos[i].dia === null) escolher({ tipo: 'marcos', marco: i });
    else escolher({ tipo: 'dia', dia: marcos[i].dia, marco: i });
  }

  function passoDoPeriodo(passo) {
    const { tipo, dia, marco } = estado;
    if (tipo === 'marcos') return marcos[marco + passo] ? { marco: marco + passo } : null;
    const n = vizinho(tipo, dia, passo);
    return n === null ? null : { dia: n };
  }

  function andar(passo) {
    const nova = passoDoPeriodo(passo);
    if (nova) escolher(nova);
  }


  /* ---------- Desenhar ---------- */

  const nomeDaEscolha = () => estado.tipo === 'marcos'
    ? `${marcos[estado.marco].numero} ${marcos[estado.marco].nome}`
    : titulo(estado.tipo, estado.dia);

  function desenhar() {
    const { tipo, dia, marco, metrica } = estado;
    document.body.dataset.tipo = tipo;
    for (const b of document.querySelectorAll('[data-tipo]')) if (b !== document.body) b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
    Mapa.mostrar(estado);
    Mapa.escreverTotais(metrica);

    $('periodo-titulo').textContent = nomeDaEscolha();
    $('periodo-resumo').textContent = resumoDaEscolha();
    prepararSeta($('periodo-anterior'), -1);
    prepararSeta($('periodo-seguinte'), 1);

    $('dia').hidden = tipo !== 'dia';
    $('periodo-corpo').hidden = tipo === 'dia';
    if (tipo === 'dia') desenharDia(dia);
    else $('periodo-corpo').replaceChildren(...(tipo === 'marcos' ? Detalhe.dosMarcos(marco, abrirDia) : Detalhe.doPeriodo(tipo, dia)));
  }

  function resumoDaEscolha() {
    if (estado.tipo === 'marcos') return `${marcos.filter(m => m.dia !== null).length} de ${marcos.length} alcançados`;
    const { de, ate } = periodo(estado.tipo, estado.dia);
    const t = somar(de, ate);
    return `${contar(t.frases, 'Frase', 'Frases')} · ${contar(t.revisados, 'Cartão revisado', 'Cartões revisados')}`;
  }

  const NOME_DO_PASSO = { dia: ['Dia anterior', 'Dia seguinte'], semana: ['Semana anterior', 'Semana seguinte'], mes: ['Mês anterior', 'Mês seguinte'], ano: ['Ano anterior', 'Ano seguinte'], marcos: ['Marco anterior', 'Marco seguinte'] };

  function prepararSeta(botao, passo) {
    botao.setAttribute('aria-disabled', !passoDoPeriodo(passo));
    botao.setAttribute('aria-label', NOME_DO_PASSO[estado.tipo][passo < 0 ? 0 : 1]);
  }

  function desenharDia(n) {
    $('dia-titulo').textContent = dataTitulo(n);
    prepararPasso($('anterior'), n - 1, 'Dia anterior');
    prepararPasso($('seguinte'), n + 1, 'Dia seguinte');
    $('dia-corpo').replaceChildren(...Detalhe.doDia(n));
    $('dia-corpo').scrollTop = 0;
    if (compacto.matches && !$('folha').open) $('folha').showModal();
  }

  function prepararPasso(botao, n, nome) {
    botao.setAttribute('aria-disabled', !abre(n));
    botao.setAttribute('aria-label', abre(n) ? `${nome}: ${dataPorExtenso(n)}` : nome);
    botao.querySelector('span').textContent = dataCurta(n);
  }

  function trocarMetrica(metrica) {
    estado.metrica = metrica;
    document.body.dataset.metrica = metrica;
    for (const b of document.querySelectorAll('[data-ver]')) b.setAttribute('aria-pressed', b.dataset.ver === metrica);
    Mapa.escreverTotais(metrica);
  }


  /* ---------- Celular: o dia vai para a folha. Computador: fica embaixo do mapa. ---------- */

  function acomodar() {
    if (compacto.matches) {
      $('folha').append($('dia'));
      if (estado.tipo === 'dia') $('folha').showModal();
      return;
    }
    $('lugar').append($('dia'));
    if ($('folha').open) $('folha').close();
  }

  function aoFecharFolha() {
    if (!compacto.matches) return;
    const { dia } = estado;
    escolher({ tipo: antesDoDia });
    Mapa.irPara(antesDoDia === 'marcos' ? marcos[estado.marco].dia ?? dia : dia);
  }


  /* ---------- Início ---------- */

  let relogio;
  function avisar(texto) {
    $('aviso').textContent = texto;
    $('aviso').classList.add('visivel');
    clearTimeout(relogio);
    relogio = setTimeout(() => $('aviso').classList.remove('visivel'), 3000);
  }

  for (const e of document.querySelectorAll('.ano')) e.textContent = ano;
  $('conta-frases').textContent = formatar(totalDoAno.frases);
  for (const b of document.querySelectorAll('.tipos button')) b.addEventListener('click', () => escolher({ tipo: b.dataset.tipo }));
  for (const b of document.querySelectorAll('[data-ver]')) b.addEventListener('click', () => trocarMetrica(b.dataset.ver));
  for (const b of document.querySelectorAll('[data-fora]')) b.addEventListener('click', () => avisar(`“${b.dataset.fora}” fica fora deste protótipo.`));
  $('baixar').addEventListener('click', () => {
    const { tipo, dia, metrica } = estado;
    Imagem.baixar(metrica, { titulo: nomeDaEscolha(), contorno: tipo === 'marcos' ? null : Mapa.cantos(periodo(tipo, dia)) }, avisar);
  });
  $('periodo-anterior').addEventListener('click', () => andar(-1));
  $('periodo-seguinte').addEventListener('click', () => andar(1));
  $('anterior').addEventListener('click', () => abrirDia(estado.dia - 1));
  $('seguinte').addEventListener('click', () => abrirDia(estado.dia + 1));
  $('fechar').addEventListener('click', () => $('folha').close());
  $('folha').addEventListener('click', e => { if (e.target === $('folha')) $('folha').close(); });
  $('folha').addEventListener('close', aoFecharFolha);

  Mapa.montar({
    dia: abrirDia,
    semana: dia => escolher({ tipo: 'semana', dia }),
    mes: i => escolher({ tipo: 'mes', dia: Math.min(hoje, Math.max(desde, meses[i].de)) }),
    marco: abrirMarco,
  });
  acomodar();
  desenhar();
  compacto.addEventListener('change', acomodar);
})();
