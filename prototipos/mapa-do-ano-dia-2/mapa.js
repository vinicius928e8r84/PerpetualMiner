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

    function criarFaixa(de, ate, celula) {
      const colunaDe = dia => Math.floor((distancia(de, dia) + diaDaSemana(de)) / LINHAS);
      const colunas = colunaDe(ate) + 1;
      const trilho = el('div', 'trilho');
      const meses = el('div', 'meses');
      const grade = el('div', 'grade');
      const contorno = criarContorno();
      const primeiraColuna = dia => (dia === de ? 0 : Math.ceil((distancia(de, dia) + diaDaSemana(de)) / LINHAS));

      for (const dia of contas.cadaDia({ de, ate })) {
        if (dia.endsWith('-01')) {
          const proximo = somarDias(contas.periodo('mes', dia).ate, 1);
          meses.append(botaoDoMes(dia, primeiraColuna(dia), proximo > ate ? colunas : primeiraColuna(proximo)));
        }
        if (dia < desde) continue;
        const q = celula(dia);
        q.style.gridArea = `${diaDaSemana(dia) + 1} / ${colunaDe(dia) + 1}`;
        grade.append(q);
      }
      for (const marco of contas.marcos) {
        const depoisDoAno = marco.dia > ate && ate.endsWith('12-31');
        if (depoisDoAno || (marco.dia >= de && marco.dia <= ate)) trilho.append(botaoDoMarco(marco, depoisDoAno ? colunas - 1 : colunaDe(marco.dia)));
      }
      grade.append(contorno);
      const faixa = el('div', 'faixa', trilho, meses, grade);
      faixa.style.setProperty('--colunas', colunas);
      faixas.push({
        contornarDias(dias) {
          const celulas = dias.filter(dia => dia >= de && dia <= ate).map(dia => ({ coluna: colunaDe(dia), linha: diaDaSemana(dia) }));
          contornar(contorno, celulas, { colunas, linhas: LINHAS });
        },
      });
      return { faixa, grade, colunas };
    }

    function montarLargo() {
      const { faixa } = criarFaixa(`${ano}-01-01`, `${ano}-12-31`, quadradinho);
      const dias = el('div', 'dias-da-semana', ...['seg', '', 'qua', '', 'sex', '', 'dom'].map(nome => el('span', '', nome)));
      dias.setAttribute('aria-hidden', 'true');
      largo.append(dias, faixa);
    }

    function montarSemestre(de, ate) {
      const { faixa, grade, colunas } = criarFaixa(de, ate, dia => el('span', classe(dia)));
      grade.onclick = ({ clientX, clientY }) => {
        const { left, top, width, height } = grade.getBoundingClientRect();
        const coluna = Math.floor((clientX - left) / width * colunas);
        const linha = Math.floor((clientY - top) / height * LINHAS);
        const dia = somarDias(de, coluna * LINHAS + linha - diaDaSemana(de));
        if (dia >= de && dia <= ate && abre(dia)) aoAbrirDia(dia);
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

    function marcar({ tipo, dia, marco }) {
      for (const q of document.querySelectorAll('[data-dia]')) {
        const atual = q.dataset.dia === dia;
        q.tabIndex = atual ? 0 : -1;
        if (atual && tipo === 'dia') q.setAttribute('aria-current', 'date');
        else q.removeAttribute('aria-current');
      }
      for (const botao of document.querySelectorAll('.nome-do-mes')) {
        botao.setAttribute('aria-pressed', String(tipo === 'mes' && Number(botao.dataset.mes) === mesDe(dia)));
      }
      for (const botao of document.querySelectorAll('.marco')) {
        const { chave, dia: diaDoMarco } = contas.marcos.find(m => m.chave === botao.dataset.marco);
        const escolhido = tipo === 'marco' ? chave === marco.chave : tipo === 'dia' && diaDoMarco === dia;
        botao.setAttribute('aria-pressed', String(escolhido));
      }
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
      marcar(estado);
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
    montarSemestre(`${ano}-01-01`, `${ano}-06-30`);
    montarSemestre(`${ano}-07-01`, `${ano}-12-31`);
    return { mostrar };
  }

  raiz.criarMapa = criarMapa;
})(globalThis);
