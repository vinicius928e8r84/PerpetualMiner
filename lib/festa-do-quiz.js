'use strict';

(function (raiz) {
  const PASSO_DOS_PONTOS = 10;
  const TETO_DOS_PONTOS = 50;
  const ESCALA = Object.freeze([523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]);
  const CONFETES_DO_ACERTO = Object.freeze({ primeiro: 10, passo: 4, teto: 26 });
  const CONFETES_DA_REVELACAO = 48;
  const CALOR_MAXIMO = 3;
  const MARCA_DA_TRILHA = Object.freeze({ ATUAL: 'atual', FALTA: 'falta' });
  const SEQUENCIA_DA_CONQUISTA = 3;
  const CONQUISTA = Object.freeze({ PERFEITA: 'perfeita', EMBALO: 'embalo', OUVIDO: 'ouvido' });
  const niveis = () => Object.values(raiz.QuizDeNivel.NIVEIS);

  function doAcerto(sequencia) {
    if (!Number.isInteger(sequencia) || sequencia < 1) throw new Error(`Sequência fora do acerto: ${sequencia}`);
    const { primeiro, passo, teto } = CONFETES_DO_ACERTO;
    return {
      pontos: Math.min(sequencia * PASSO_DOS_PONTOS, TETO_DOS_PONTOS),
      nota: ESCALA[Math.min(sequencia, ESCALA.length) - 1],
      confetes: Math.min(primeiro + (sequencia - 1) * passo, teto),
      pulo: 1 + Math.min(sequencia - 1, 4) * 0.05,
    };
  }

  function portas(nivel) {
    const todos = niveis();
    const ate = todos.indexOf(nivel);
    if (ate < 0) throw new Error(`Nível desconhecido: ${nivel}`);
    return todos.map((n, i) => ({ nivel: n, cheia: i <= ate }));
  }

  function pedacos(n) {
    const ouro = Math.PI * (3 - Math.sqrt(5));
    return Array.from({ length: n }, (_, i) => {
      const angulo = i * ouro;
      const alcance = 5 + ((i * 7) % 5) * 2.2;
      return { dx: +(Math.cos(angulo) * alcance).toFixed(2), dy: +(-Math.abs(Math.sin(angulo)) * alcance - 3).toFixed(2), giro: (i * 67) % 360 };
    });
  }

  const calor = sequencia => Math.min(Math.max(sequencia, 0), CALOR_MAXIMO);

  function trilha(desfechos, total, atual) {
    return Array.from({ length: total }, (_, i) => desfechos[i] || (i === atual ? MARCA_DA_TRILHA.ATUAL : MARCA_DA_TRILHA.FALTA));
  }

  const acertouTodas = ({ acertos, perguntas }) => perguntas > 0 && acertos === perguntas;

  function conquistas({ acertos, perguntas, melhorSequencia, escuta }) {
    return [
      acertouTodas({ acertos, perguntas }) && CONQUISTA.PERFEITA,
      melhorSequencia >= SEQUENCIA_DA_CONQUISTA && CONQUISTA.EMBALO,
      acertouTodas(escuta) && CONQUISTA.OUVIDO,
    ].filter(Boolean);
  }

  raiz.FestaDoQuiz = Object.freeze({
    doAcerto, portas, pedacos, calor, trilha, conquistas,
    ESCALA, TETO_DOS_PONTOS, CONFETES_DA_REVELACAO, CALOR_MAXIMO, MARCA_DA_TRILHA, CONQUISTA, SEQUENCIA_DA_CONQUISTA,
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
