/* O mapa: quadradinhos, semanas, meses e marcos, e o que está escolhido nele. */
const Mapa = (() => {
  'use strict';

  const {
    MESES, SEMANA, $, el, compacto, mesDe, numeroNoMes, naSemana, dataPorExtenso, dataTitulo, contar,
    hoje, primeiro, ultimo, desde, colunaDe, abre, niveis, somar, resumo, meses, totalDoAno, marcos, marcoDoDia, ordinal, periodo, titulo,
  } = Ano;

  const grade = $('grade');
  const quadradinhos = new Map();
  const semanas = []; // os botões de semana: a fileira do computador e a coluna do celular
  const nomesDosMeses = [];
  const losangos = [];
  const COLUNAS = colunaDe(ultimo) + 1;
  let contorno;
  let parada = hoje; // dia que recebe o foco do teclado
  let mesAberto = null;


  /* ---------- Montar ---------- */

  function montar(ao) {
    grade.style.setProperty('--semanas', COLUNAS);
    grade.append(...SEMANA.map((s, l) => el('span', { class: 'semana', style: `--l:${l}`, 'aria-hidden': 'true' }, s.slice(0, 3))));
    meses.forEach((mes, i) => montarMes(mes, i, ao));
    for (let c = 0; c < COLUNAS; c++) {
      const segunda = periodo('semana', primeiro).de + 7 * c;
      grade.append(botaoDaSemana(segunda, 's-coluna', `--c:${c}`, '', ao));
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'contorno');
    svg.setAttribute('viewBox', `0 0 ${COLUNAS} 7`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    contorno = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    svg.append(contorno);
    grade.append(svg);
    marcos.forEach((marco, i) => montarMarco(marco, i, ao));

    grade.addEventListener('click', e => {
      const d = e.target.closest('button.d');
      if (d) ao.dia(Number(d.dataset.n));
    });
    grade.addEventListener('keydown', andarNosDias);
    for (const lugar of [grade, $('trilho'), $('meses')]) lugar.addEventListener('keydown', andarNaFila);
    ligarDica();
  }

  function montarMes(mes, i, ao) {
    const fechado = mes.de > hoje || mes.ate < desde;
    const mini = el('button', { type: 'button', class: 'mini', 'data-fila': 'mini' }, el('b', {}, mes.nome.slice(0, 3)));
    const dias = el('div', { class: 'mes-dias' });
    const nome = el('button', {
      type: 'button', class: 'mes-curto', 'data-fila': 'nome', style: `grid-column:${mes.colunas[0] + 2}/${mes.colunas[1] + 2}`,
    }, mes.nome.slice(0, 3));
    if (marcos.some(m => m.dia !== null && mesDe(m.dia) === i)) mini.firstChild.append(el('i', { class: 'losango' }));

    dias.append(nome);
    for (let n = mes.de; n <= mes.ate; n++) {
      if (n === mes.de || naSemana(n) === 0) {
        const fim = Math.min(periodo('semana', n).ate, mes.ate);
        const rotulo = fim === n ? String(numeroNoMes(n)) : `${numeroNoMes(n)}–${numeroNoMes(fim)}`;
        dias.append(botaoDaSemana(n, 's-linha', '', rotulo, ao));
      }
      montarDia(n, mes, dias, mini);
    }

    for (const botao of [mini, nome]) {
      botao.disabled = fechado;
      botao.addEventListener('click', () => ao.mes(i));
    }
    $('meses').append(mini);
    grade.append(dias);
    nomesDosMeses.push([mini, nome]);
    mes.elemento = dias;
  }

  function montarDia(n, mes, dias, mini) {
    const { m, a } = niveis(n);
    const dados = abre(n) ? { 'data-m': m, 'data-a': a } : {};
    const classe = `${n === mes.de ? ' primeiro' : ''}${n === hoje ? ' hoje' : ''}${abre(n) ? '' : ' fora'}`;
    const d = el(abre(n) ? 'button' : 'span', { class: 'd' + classe, style: `--c:${colunaDe(n)};--l:${naSemana(n)}`, 'data-n': n, ...dados },
      el('span', { class: 'num' }, numeroNoMes(n)));
    if (abre(n)) {
      const marco = marcoDoDia(n);
      d.type = 'button';
      d.tabIndex = -1;
      d.setAttribute('aria-label', `${n === hoje ? 'hoje, ' : ''}${dataPorExtenso(n)}: ${resumo(n)}${marco ? `, marco: ${marco.numero} ${marco.nome}` : ''}`);
      if (marco) d.dataset.marco = '';
    }
    quadradinhos.set(n, d);
    dias.append(d);
    mini.append(el('i', { class: classe.trim(), style: n === mes.de ? `grid-column-start:${naSemana(n) + 1}` : null, ...dados }));
  }

  function botaoDaSemana(n, classe, style, rotulo, ao) {
    const { de, ate } = periodo('semana', n);
    const botao = el('button', { type: 'button', class: `s ${classe}`, style, 'data-fila': classe, 'data-de': de }, el('span', {}, rotulo));
    botao.disabled = de > hoje || ate < desde;
    botao.addEventListener('click', () => ao.semana(Math.min(hoje, Math.max(desde, n))));
    semanas.push(botao);
    return botao;
  }

  function montarMarco(marco, i, ao) {
    const coluna = colunaDe(marco.dia ?? ultimo);
    const nome = `${marco.numero} ${marco.nome}`;
    const quando = marco.dia === null ? `faltam ${marco.quando - hoje} dias` : dataPorExtenso(marco.dia);
    const botao = el('button', {
      type: 'button', class: 'marco', 'data-fila': 'marco', style: `--onde:${(coluna + .5) / COLUNAS}`,
      'data-futuro': marco.dia === null ? '' : null, 'aria-label': `Marco: ${nome}, ${quando}`, 'data-dica': `${nome}|${quando}`,
    }, el('i', { class: 'losango' }));
    botao.addEventListener('click', () => ao.marco(i));
    losangos.push(botao);
    $('trilho').append(botao);
  }


  /* ---------- Escolher ---------- */

  /* O contorno de um período, em cantos [coluna, linha]. */
  function cantos({ de, ate }) {
    const a = Math.max(de, primeiro), b = Math.min(ate, ultimo);
    const [ca, la, cb, lb] = [colunaDe(a), naSemana(a), colunaDe(b), naSemana(b)];
    if (ca === cb) return [[ca, la], [ca + 1, la], [ca + 1, lb + 1], [ca, lb + 1]];
    return [[ca, la], [ca + 1, la], [ca + 1, 0], [cb + 1, 0], [cb + 1, lb + 1], [cb, lb + 1], [cb, 7], [ca, 7]];
  }

  function mostrar({ tipo, dia, marco }) {
    const p = tipo === 'marcos' ? null : periodo(tipo, dia);
    const doMarco = tipo === 'marcos' ? marcos[marco].dia : null;
    const aceso = tipo === 'dia' ? dia : doMarco;

    contorno.setAttribute('d', p && tipo !== 'dia' ? `M${cantos(p).map(c => c.join(' ')).join('L')}Z` : '');
    for (const [n, d] of quadradinhos) {
      if (n === aceso) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
      d.classList.toggle('na-semana', tipo === 'semana' && n >= p.de && n <= p.ate);
    }
    for (const s of semanas) s.setAttribute('aria-pressed', tipo === 'semana' && Number(s.dataset.de) === p.de);
    nomesDosMeses.forEach((botoes, i) => {
      for (const b of botoes) b.setAttribute('aria-pressed', tipo === 'mes' && mesDe(dia) === i);
    });
    losangos.forEach((l, i) => l.setAttribute('aria-pressed', tipo === 'marcos' ? i === marco : tipo === 'dia' && marcos[i].dia === dia));

    abrirMes(mesDe(doMarco ?? dia));
    marcarParada(doMarco ?? dia);
    prepararFilas(doMarco ?? dia, marco);
  }

  /* No celular só um mês aparece em quadradinhos grandes. */
  function abrirMes(i) {
    mesAberto = i;
    meses.forEach((mes, k) => mes.elemento.classList.toggle('aberto', k === i));
    nomesDosMeses.forEach(([mini], k) => mini.classList.toggle('aberto', k === i));
  }

  function escreverTotais(metrica) {
    const total = t => metrica === 'mineracao'
      ? contar(t.frases, 'Frase minerada', 'Frases mineradas')
      : contar(t.revisados, 'Cartão revisado', 'Cartões revisados');
    $('ano-total').textContent = `${total(totalDoAno)} desde ${ordinal(desde)} de ${MESES[mesDe(desde)]}`;
    $('mes').textContent = meses[mesAberto].nome;
    $('mes-total').textContent = total(meses[mesAberto].total);
    meses.forEach((mes, i) => { for (const b of nomesDosMeses[i]) b.setAttribute('aria-label', `${mes.nome}: ${total(mes.total)}`); });
    for (const s of semanas) {
      const { de, ate } = periodo('semana', Number(s.dataset.de));
      s.setAttribute('aria-label', `Semana de ${titulo('semana', de)}: ${total(somar(de, ate))}`);
    }
  }


  /* ---------- Teclado: cada fila tem uma parada do Tab, e as setas andam dentro dela ---------- */

  function marcarParada(n) {
    quadradinhos.get(parada).tabIndex = -1;
    quadradinhos.get(n).tabIndex = 0;
    parada = n;
  }

  function prepararFilas(dia, marco) {
    const { de } = periodo('semana', dia);
    for (const s of semanas) s.tabIndex = Number(s.dataset.de) === de ? 0 : -1;
    nomesDosMeses.forEach((botoes, i) => { for (const b of botoes) b.tabIndex = mesDe(dia) === i ? 0 : -1; });
    losangos.forEach((l, i) => { l.tabIndex = i === marco ? 0 : -1; });
  }

  const irPara = n => quadradinhos.get(n).focus();

  function andarNosDias(e) {
    if (!e.target.matches('.d')) return;
    const passos = compacto.matches
      ? { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
      : { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };
    if (!(e.key in passos)) return;
    e.preventDefault();
    const n = Number(e.target.dataset.n) + passos[e.key];
    if (!abre(n)) return;
    if (mesDe(n) !== mesAberto) abrirMes(mesDe(n));
    marcarParada(n);
    irPara(n);
  }

  function andarNaFila(e) {
    const fila = e.target.dataset.fila;
    const passo = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!fila || !passo) return;
    e.preventDefault();
    const botoes = [...e.currentTarget.querySelectorAll(`[data-fila="${fila}"]:enabled`)].filter(b => b.offsetParent);
    const proximo = botoes[botoes.indexOf(e.target) + passo];
    if (!proximo) return;
    e.target.tabIndex = -1;
    proximo.tabIndex = 0;
    proximo.focus();
  }


  /* ---------- Dica ao passar o mouse ---------- */

  function ligarDica() {
    const dica = $('dica');
    const textoDe = (alvo) => {
      if (alvo.dataset.dica) return alvo.dataset.dica.split('|');
      if (alvo.matches('.d')) return [dataTitulo(Number(alvo.dataset.n)), resumo(Number(alvo.dataset.n))];
      return alvo.getAttribute('aria-label').split(/: (?=\d)/);
    };
    function mostrarDica(alvo) {
      dica.hidden = !alvo || compacto.matches;
      if (dica.hidden) return;
      const [forte, fraco] = textoDe(alvo);
      dica.children[0].textContent = forte;
      dica.children[1].textContent = fraco;
      const r = alvo.getBoundingClientRect();
      const x = r.left + r.width / 2 - dica.offsetWidth / 2;
      dica.style.left = `${Math.max(8, Math.min(x, document.documentElement.clientWidth - dica.offsetWidth - 8))}px`;
      dica.style.top = `${r.top > dica.offsetHeight + 16 ? r.top - dica.offsetHeight - 7 : r.bottom + 7}px`;
    }
    const COM_DICA = 'button:is(.d, .marco, .s-coluna, .mes-curto):enabled';
    const mapa = document.querySelector('.mapa');
    mapa.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') mostrarDica(e.target.closest(COM_DICA)); });
    mapa.addEventListener('pointerleave', () => mostrarDica(null));
    mapa.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) mostrarDica(e.target.closest(COM_DICA)); });
    mapa.addEventListener('focusout', () => mostrarDica(null));
    addEventListener('scroll', () => mostrarDica(null), { passive: true });
  }

  return { montar, mostrar, escreverTotais, cantos, irPara };
})();
