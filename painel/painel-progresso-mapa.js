'use strict';

(function (raiz) {
  const { textoDaVoz, Veio } = raiz;
  const { criar } = Veio;

  const PASSO_DA_TECLA = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  const NIVEIS_DA_ESCALA = [0, 1, 2, 3, 4];

  const noCalendario = (dia, opcoes) => new Date(dia).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...opcoes });
  const mesDe = dia => noCalendario(dia, { month: 'long' });
  const mesCurtoDe = dia => noCalendario(dia, { month: 'short' }).replace('.', '');
  const numeroDe = dia => String(Number(dia.slice(8)));
  const comMaiuscula = texto => texto[0].toUpperCase() + texto.slice(1);

  function nomeDaSemana({ inicio, fim }) {
    const mesDoInicio = mesDe(inicio) === mesDe(fim) ? '' : ` de ${mesDe(inicio)}`;
    return `${numeroDe(inicio)}${mesDoInicio} a ${numeroDe(fim)} de ${mesDe(fim)}`;
  }

  const NOME_DO_PERIODO = {
    semana: nomeDaSemana,
    mes: ({ inicio }) => `${comMaiuscula(mesDe(inicio))} de ${inicio.slice(0, 4)}`,
    ano: ({ inicio }) => inicio.slice(0, 4),
  };

  function quadradoDoDia({ dia, nivel, futuro, foraDoAno }) {
    const quadrado = criar('i', 'progresso-dia');
    quadrado.dataset.dia = dia;
    quadrado.dataset.nivel = nivel;
    quadrado.toggleAttribute('data-futuro', futuro);
    quadrado.toggleAttribute('data-fora-do-ano', foraDoAno);
    return quadrado;
  }

  function botaoDoPeriodo(classe, periodo, nome, aoEscolher) {
    const botao = criar('button', classe);
    botao.type = 'button';
    botao.disabled = !periodo.disponivel;
    botao.tabIndex = -1;
    botao.dataset.foco = `${classe} ${periodo.inicio}`;
    botao.setAttribute('aria-pressed', String(periodo.escolhido));
    botao.setAttribute('aria-label', textoDaVoz('PRG-04.periodo', { periodo: nome, n: periodo.total }));
    botao.title = botao.getAttribute('aria-label');
    botao.addEventListener('click', () => aoEscolher(periodo.escolha));
    return botao;
  }

  function andarComAsSetas(evento) {
    const passo = PASSO_DA_TECLA[evento.key];
    if (!passo) return;
    const botoes = [...evento.currentTarget.querySelectorAll('button:enabled')];
    const vizinho = botoes[botoes.indexOf(document.activeElement) + passo];
    evento.preventDefault();
    if (!vizinho) return;
    document.activeElement.tabIndex = -1;
    vizinho.tabIndex = 0;
    vizinho.focus();
  }

  function fileira(classe, periodos, desenhar, dia) {
    const linha = criar('div', classe);
    const botoes = periodos.map(desenhar);
    const entrada = periodos.findLastIndex(({ disponivel, inicio }) => disponivel && inicio <= dia);
    if (entrada >= 0) botoes[entrada].tabIndex = 0;
    linha.append(...botoes);
    linha.addEventListener('keydown', andarComAsSetas);
    return linha;
  }

  const colunaDe = (semanas, dia) => semanas.findIndex(({ inicio, fim }) => inicio <= dia && dia <= fim) + 1;

  function mapaLargo({ semanas, meses }, dia, aoEscolher) {
    const largo = criar('div', 'progresso-largo');
    largo.style.setProperty('--progresso-semanas', semanas.length);
    const desenharOMes = (mes) => {
      const botao = botaoDoPeriodo('progresso-mes', mes, comMaiuscula(mesDe(mes.inicio)), aoEscolher);
      botao.textContent = mesCurtoDe(mes.inicio);
      botao.style.gridColumn = `${colunaDe(semanas, mes.inicio)} / span 4`;
      return botao;
    };
    const desenharASemana = (semana) => {
      const botao = botaoDoPeriodo('progresso-semana', semana, nomeDaSemana(semana), aoEscolher);
      botao.append(...semana.dias.map(quadradoDoDia));
      return botao;
    };
    largo.append(
      fileira('progresso-meses', meses, desenharOMes, dia),
      fileira('progresso-semanas', semanas, desenharASemana, dia));
    return largo;
  }

  function mapaEstreito({ semanas, meses }, dia, aoEscolher) {
    const semanaEscolhida = semanas.find(semana => semana.escolhido);
    const naSemana = doDia => semanaEscolhida && semanaEscolhida.inicio <= doDia && doDia <= semanaEscolhida.fim;
    return fileira('progresso-estreito', meses, (mes) => {
      const botao = botaoDoPeriodo('progresso-mes-inteiro', mes, comMaiuscula(mesDe(mes.inicio)), aoEscolher);
      const dias = criar('span', 'progresso-dias');
      dias.append(...mes.dias.map((doDia) => {
        const quadrado = quadradoDoDia(doDia);
        quadrado.toggleAttribute('data-na-semana', Boolean(naSemana(doDia.dia)));
        return quadrado;
      }));
      dias.firstChild.style.gridColumnStart = (new Date(mes.inicio).getUTCDay() + 6) % 7 + 1;
      botao.append(criar('span', 'progresso-mes-nome', mesCurtoDe(mes.inicio)), dias);
      return botao;
    }, dia);
  }

  function escala() {
    const linha = criar('p', 'progresso-escala');
    linha.append(textoDaVoz('PRG-04.menos'), ...NIVEIS_DA_ESCALA.map((nivel) => {
      const quadrado = criar('i', 'progresso-dia');
      quadrado.dataset.nivel = nivel;
      return quadrado;
    }), textoDaVoz('PRG-04.mais'));
    return linha;
  }

  function desenhar(lugar, { ano, dia, hoje }, aoEscolher) {
    const foco = lugar.contains(document.activeElement) ? document.activeElement.dataset.foco : null;
    const grupo = criar('div', 'progresso-grade');
    grupo.setAttribute('role', 'group');
    grupo.setAttribute('aria-label', textoDaVoz('PRG-04.rotulo', { ano: String(ano.numero) }));
    grupo.append(mapaLargo(ano, dia ?? hoje, aoEscolher), mapaEstreito(ano, dia ?? hoje, aoEscolher));
    const pe = criar('div', 'progresso-pe');
    pe.append(criar('span', null, String(ano.numero)), escala());
    lugar.replaceChildren(grupo, pe);
    if (foco) [...lugar.querySelectorAll('[data-foco]')].find(no => no.dataset.foco === foco)?.focus();
  }

  raiz.MapaDoProgresso = Object.freeze({ desenhar, nomeDoPeriodo: (tipo, periodo) => NOME_DO_PERIODO[tipo](periodo) });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
