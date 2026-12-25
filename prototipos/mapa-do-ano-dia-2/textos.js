'use strict';

(raiz => {
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEMANA = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
  const PERTO_DE_HOJE = { 0: ' · hoje', 1: ' · ontem' };
  const PERIODO_DE_HOJE = { semana: 'esta semana · ', mes: 'este mês · ', ano: '' };

  function criarTextos(contas) {
    const { mesDe, diaDaSemana, distancia, hoje } = contas;
    const numero = n => n.toLocaleString('pt-BR');
    const contar = (n, um, varios) => `${numero(n)} ${n === 1 ? um : varios}`;
    const maiuscula = texto => texto[0].toUpperCase() + texto.slice(1);
    const nomeDoMes = dia => MESES[mesDe(dia)];
    const mesCurto = dia => nomeDoMes(dia).slice(0, 3);
    const diaDoMes = dia => (dia.endsWith('-01') ? '1º' : String(Number(dia.slice(8))));
    const porExtenso = dia => `${diaDoMes(dia)} de ${nomeDoMes(dia)}`;
    const curto = dia => `${diaDoMes(dia)} de ${mesCurto(dia)}.`;
    const nomeDaSemana = dia => SEMANA[diaDaSemana(dia)];

    function intervalo({ de, ate }) {
      if (de === ate) return porExtenso(de);
      if (mesDe(de) === mesDe(ate)) return `${diaDoMes(de)} a ${porExtenso(ate)}`;
      return `${curto(de)} a ${curto(ate)}`;
    }

    const nomeDoMarco = marco => `${numero(marco.alvo)} ${marco.nome}`;

    const TITULOS = {
      dia: porExtenso,
      semana: dia => intervalo(contas.periodo('semana', dia)),
      mes: dia => maiuscula(nomeDoMes(dia)),
      ano: dia => dia.slice(0, 4),
    };

    function diasComRegistro(tipo, dia) {
      const { de, ate } = contas.periodo(tipo, dia);
      const fim = ate > hoje ? hoje : ate;
      const decorridos = distancia(de, fim) + 1;
      const { diasComRegistro: comRegistro } = contas.resumo({ de, ate: fim });
      return `${ate >= hoje ? PERIODO_DE_HOJE[tipo] : ''}${comRegistro} de ${contar(decorridos, 'dia', 'dias')} com registro`;
    }

    const apoioDoDia = dia => nomeDaSemana(dia) + (PERTO_DE_HOJE[distancia(dia, hoje)] || '');
    const apoioDoMarco = marco => (marco.futuro
      ? `${marco.faltam === 1 ? 'falta' : 'faltam'} ${contar(marco.faltam, 'dia', 'dias')} · ${porExtenso(marco.dia)} de ${marco.dia.slice(0, 4)}`
      : `${porExtenso(marco.dia)}, ${nomeDaSemana(marco.dia)}`);

    function resumoDoDia(dia) {
      const { frases, revisados } = contas.registro(dia);
      const partes = [];
      if (frases.length) partes.push(contar(frases.length, 'Frase minerada', 'Frases mineradas'));
      if (revisados) partes.push(contar(revisados, 'Cartão revisado', 'Cartões revisados'));
      return `${porExtenso(dia)}: ${partes.join(', ') || 'nada registrado'}`;
    }

    return {
      numero, contar, maiuscula, nomeDoMes, mesCurto, diaDoMes, porExtenso, curto, nomeDaSemana, intervalo, nomeDoMarco, resumoDoDia, apoioDoMarco,
      titulo: (tipo, dia) => TITULOS[tipo](dia),
      apoio: (tipo, dia) => (tipo === 'dia' ? apoioDoDia(dia) : diasComRegistro(tipo, dia)),
    };
  }

  function el(tag, classe, ...filhos) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    e.append(...filhos.map(filho => (typeof filho === 'number' ? String(filho) : filho)));
    return e;
  }

  Object.assign(raiz, { criarTextos, el });
})(globalThis);
