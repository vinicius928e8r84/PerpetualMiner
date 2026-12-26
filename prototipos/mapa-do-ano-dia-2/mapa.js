'use strict';

(raiz => {
  const { el } = raiz;
  const SVG = 'http://www.w3.org/2000/svg';
  const LINHAS = 7;
  const LADOS = [
    { coluna: 0, linha: -1, traco: (c, l) => `M${c} ${l}h1` },
    { coluna: 0, linha: 1, traco: (c, l) => `M${c} ${l + 1}h1` },
    { coluna: -1, linha: 0, traco: (c, l) => `M${c} ${l}v1` },
    { coluna: 1, linha: 0, traco: (c, l) => `M${c + 1} ${l}v1` },
  ];
  const TECLAS = {
    largo: { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 },
    mes: { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 },
  };

  function criarContorno() {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'contorno');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.append(document.createElementNS(SVG, 'path'));
    return svg;
  }

  function contornar(svg, celulas, { colunas, linhas }) {
    const ocupadas = new Set(celulas.map(({ coluna, linha }) => `${coluna},${linha}`));
    const tracos = celulas.flatMap(({ coluna, linha }) => LADOS
      .filter(lado => !ocupadas.has(`${coluna + lado.coluna},${linha + lado.linha}`))
      .map(lado => lado.traco(coluna, linha)));
    svg.setAttribute('viewBox', `0 0 ${colunas} ${linhas}`);
    svg.firstChild.setAttribute('d', tracos.join(''));
  }

  function criarMapa(contas, textos, { aoAbrirDia, aoAbrirMes, aoTocarNoMarco }) {
    const { hoje, desde, abre, somarDias, diaDaSemana, distancia, mesDe } = contas;
    const ano = hoje.slice(0, 4);
    const primeiroDia = `${ano}-01-01`;
    const ultimoDia = `${ano}-12-31`;
    const faixas = [];
    const largo = document.getElementById('largo');
    const calendario = document.getElementById('mes');
    const contornoDoCalendario = criarContorno();

    function classe(dia) {
      if (dia > hoje) return 'q futuro';
      if (dia < desde) return 'q fora';
      const { frases, revisados } = contas.registro(dia);
      if (frases.length) return `q n${Math.min(frases.length, 4)}`;
      return revisados ? 'q rev' : 'q n0';
    }

    function quadradinho(dia) {
      if (!abre(dia)) return el('span', classe(dia));
      const botao = el('button', classe(dia));
      botao.type = 'button';
      botao.dataset.dia = dia;
      botao.tabIndex = -1;
      botao.title = textos.resumoDoDia(dia);
      botao.setAttribute('aria-label', textos.resumoDoDia(dia));
      return botao;
    }

    function botaoDoMarco(marco, coluna) {
      const botao = el('button', 'marco', el('i', marco.futuro ? 'losango vazado' : 'losango'));
      const nome = `Marco: ${textos.nomeDoMarco(marco)}, ${textos.apoioDoMarco(marco)}`;
      botao.type = 'button';
      botao.dataset.marco = marco.chave;
      botao.style.gridColumn = coluna + 1;
      botao.title = nome;
      botao.setAttribute('aria-label', nome);
      botao.onclick = () => aoTocarNoMarco(marco);
      return botao;
    }

    function botaoDoMes(dia, primeira, seguinte) {
      const botao = el('button', 'nome-do-mes', textos.mesCurto(dia));
      botao.type = 'button';
      botao.dataset.mes = mesDe(dia);
      botao.style.gridColumn = `${primeira + 1} / ${seguinte + 1}`;
      botao.setAttribute('aria-label', textos.maiuscula(textos.nomeDoMes(dia)));
      botao.onclick = () => aoAbrirMes(dia);
      return botao;
    }

    function semanasDe(de, ate) {
      const recuo = diaDaSemana(de);
      const colunaDe = dia => Math.floor((distancia(de, dia) + recuo) / LINHAS);
      return {
        de, ate, colunaDe,
        colunas: colunaDe(ate) + 1,
        primeiraColunaDoMes: dia => (dia === de ? 0 : Math.ceil((distancia(de, dia) + recuo) / LINHAS)),
        contem: dia => dia >= de && dia <= ate,
      };
    }

    function botoesDosMeses(semanas) {
      const primeiros = contas.cadaDia(semanas).filter(dia => dia.endsWith('-01'));
      const colunas = [...primeiros.map(semanas.primeiraColunaDoMes), semanas.colunas];
      return primeiros.map((dia, i) => botaoDoMes(dia, colunas[i], colunas[i + 1]));
    }

    function botoesDosMarcos(semanas) {
      const depoisDoAno = marco => marco.dia > ultimoDia && semanas.contem(ultimoDia);
      return contas.marcos
        .filter(marco => semanas.contem(marco.dia) || depoisDoAno(marco))
        .map(marco => botaoDoMarco(marco, depoisDoAno(marco) ? semanas.colunas - 1 : semanas.colunaDe(marco.dia)));
    }

    function criarFaixa(semanas, celula) {
      const { colunas, colunaDe, contem } = semanas;
      const contorno = criarContorno();
      const celulas = contas.cadaDia(semanas).filter(dia => dia >= desde).map(dia => {
        const q = celula(dia);
        q.style.gridArea = `${diaDaSemana(dia) + 1} / ${colunaDe(dia) + 1}`;
        return q;
      });
      const grade = el('div', 'grade', ...celulas, contorno);
      const faixa = el('div', 'faixa', el('div', 'trilho', ...botoesDosMarcos(semanas)), el('div', 'meses', ...botoesDosMeses(semanas)), grade);
      faixa.style.setProperty('--colunas', colunas);
      faixas.push({
        contornarDias(dias) {
          const lugares = dias.filter(contem).map(dia => ({ coluna: colunaDe(dia), linha: diaDaSemana(dia) }));
          contornar(contorno, lugares, { colunas, linhas: LINHAS });
        },
      });
      return { faixa, grade };
    }

    function montarLargo() {
      const { faixa, grade } = criarFaixa(semanasDe(primeiroDia, ultimoDia), quadradinho);
      const dias = el('div', 'dias-da-semana', ...['seg', '', 'qua', '', 'sex', '', 'dom'].map(nome => el('span', '', nome)));
      dias.setAttribute('aria-hidden', 'true');
      grade.append(dias);
      largo.append(faixa);
    }

    function montarSemestre(de, ate) {
      const semanas = semanasDe(de, ate);
      const { faixa, grade } = criarFaixa(semanas, dia => el('span', classe(dia)));
      grade.onclick = ({ clientX, clientY }) => {
        const { left, top, width, height } = grade.getBoundingClientRect();
        const coluna = Math.floor((clientX - left) / width * semanas.colunas);
        const linha = Math.floor((clientY - top) / height * LINHAS);
        const dia = somarDias(de, coluna * LINHAS + linha - diaDaSemana(de));
        if (semanas.contem(dia) && abre(dia)) aoAbrirDia(dia);
      };
      document.getElementById('semestres').append(faixa);
    }

    function mostrarMes(escolhido, dias) {
      const mes = `${escolhido.slice(0, 7)}-01`;
      const doMes = contas.cadaDia({ de: mes, ate: contas.periodo('mes', escolhido).ate });
      const recuo = diaDaSemana(mes);
      const lugar = dia => ({ coluna: diaDaSemana(dia), linha: Math.floor((distancia(mes, dia) + recuo) / LINHAS) });
      if (calendario.dataset.mes !== mes) {
        calendario.dataset.mes = mes;
        document.getElementById('mes-nome').textContent = textos.maiuscula(textos.nomeDoMes(mes));
        calendario.replaceChildren(...doMes.map(dia => {
          const q = quadradinho(dia);
          const { coluna, linha } = lugar(dia);
          q.append(String(Number(dia.slice(8))));
          q.style.gridArea = `${linha + 1} / ${coluna + 1}`;
          return q;
        }), contornoDoCalendario);
      }
      const visiveis = new Set(dias);
      contornar(contornoDoCalendario, doMes.filter(dia => visiveis.has(dia)).map(lugar), { colunas: LINHAS, linhas: lugar(doMes.at(-1)).linha + 1 });
    }

    function marcarDia({ tipo, dia }) {
      for (const q of document.querySelectorAll('[data-dia]')) {
        const atual = q.dataset.dia === dia;
        q.tabIndex = atual ? 0 : -1;
        q.setAttribute('aria-current', atual && tipo === 'dia' ? 'date' : 'false');
      }
    }

    function marcarMes({ tipo, dia }) {
      for (const botao of document.querySelectorAll('.nome-do-mes')) {
        botao.setAttribute('aria-pressed', String(tipo === 'mes' && Number(botao.dataset.mes) === mesDe(dia)));
      }
    }

    function marcoEscolhido({ tipo, dia, marco }) {
      if (tipo === 'marco') return marco;
      return tipo === 'dia' ? contas.marcos.find(outro => outro.dia === dia) : undefined;
    }

    function marcarMarco(estado) {
      const escolhido = marcoEscolhido(estado)?.chave;
      for (const botao of document.querySelectorAll('.marco')) botao.setAttribute('aria-pressed', String(botao.dataset.marco === escolhido));
    }

    function diasEscolhidos({ tipo, dia, marco }) {
      if (tipo === 'marco') return [marco.dia];
      return contas.cadaDia(contas.periodo(tipo, dia));
    }

    function mostrar(estado) {
      const dias = diasEscolhidos(estado);
      for (const faixa of faixas) faixa.contornarDias(dias);
      document.getElementById('calendario').hidden = ['ano', 'marco'].includes(estado.tipo);
      mostrarMes(estado.dia, dias);
      marcarDia(estado);
      marcarMes(estado);
      marcarMarco(estado);
    }

    for (const grade of [largo, calendario]) {
      grade.addEventListener('click', ({ target }) => {
        const q = target.closest('[data-dia]');
        if (q) aoAbrirDia(q.dataset.dia);
      });
      grade.addEventListener('keydown', evento => {
        const q = evento.target.closest('[data-dia]');
        const passo = TECLAS[grade.id][evento.key];
        if (!q || !passo) return;
        evento.preventDefault();
        const alvo = somarDias(q.dataset.dia, passo);
        if (!abre(alvo)) return;
        aoAbrirDia(alvo);
        grade.querySelector(`[data-dia="${alvo}"]`).focus({ preventScroll: true });
      });
    }

    montarLargo();
    montarSemestre(primeiroDia, `${ano}-06-30`);
    montarSemestre(`${ano}-07-01`, ultimoDia);
    return { mostrar };
  }

  raiz.criarMapa = criarMapa;
})(globalThis);
