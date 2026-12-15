'use strict';

(function (raiz) {
  const { elemento } = raiz.Veio;
  const { textoDaVoz } = raiz;
  const VOZ_DO_NIVEL = { iniciante: 'BRG-42.iniciante', intermediario: 'BRG-42.intermediario', avancado: 'BRG-42.avancado' };

  const semMovimento = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  function tempoDoToken(nome) {
    const valor = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
    return valor.endsWith('ms') ? parseFloat(valor) : parseFloat(valor) * 1000;
  }

  function saltar(no) {
    delete no.dataset.subiu;
    void no.offsetWidth;
    no.dataset.subiu = '';
  }

  function confete(dentro, n, { atraso = 0, classe = '' } = {}) {
    if (semMovimento()) return;
    const caixa = elemento('div', `quiz__confete ${classe}`.trim());
    caixa.setAttribute('aria-hidden', 'true');
    for (const { dx, dy, giro } of raiz.FestaDoQuiz.pedacos(n)) {
      const pedaco = elemento('span', 'quiz__pedaco');
      pedaco.style.setProperty('--dx', dx);
      pedaco.style.setProperty('--dy', dy);
      pedaco.style.setProperty('--giro', giro);
      pedaco.style.setProperty('--atraso', `${atraso}ms`);
      pedaco.addEventListener('animationend', () => { pedaco.remove(); if (!caixa.childElementCount) caixa.remove(); });
      caixa.append(pedaco);
    }
    dentro.append(caixa);
  }

  function acertou({ certa, sequencia }) {
    const ganho = raiz.FestaDoQuiz.doAcerto(sequencia);
    certa.style.setProperty('--pulo', ganho.pulo);
    certa.dataset.pulo = '';
    confete(certa, ganho.confetes);
    if (!semMovimento()) {
      const pontos = elemento('span', 'quiz__ganho', textoDaVoz('ONB-21.ganhou', { n: ganho.pontos }));
      pontos.setAttribute('aria-hidden', 'true');
      pontos.addEventListener('animationend', () => pontos.remove());
      certa.append(pontos);
    }
    return ganho;
  }

  function portas(nivel) {
    const lista = elemento('div', 'quiz__portas');
    lista.setAttribute('aria-hidden', 'true');
    raiz.FestaDoQuiz.portas(nivel).forEach(({ nivel: n, cheia }, ordem) => {
      const porta = elemento('div', 'quiz__porta');
      porta.style.setProperty('--ordem', ordem);
      if (cheia) porta.dataset.cheia = '';
      if (n === nivel) porta.dataset.alvo = '';
      porta.append(elemento('span', 'quiz__porta-enchimento'), elemento('span', 'quiz__porta-nome', textoDaVoz(VOZ_DO_NIVEL[n])));
      lista.append(porta);
    });
    return lista;
  }

  function revelacao({ nivel, som, quiz, numeros }) {
    const { CONFETES_DA_REVELACAO, CONQUISTA } = raiz.FestaDoQuiz;
    const cheias = raiz.FestaDoQuiz.portas(nivel).filter(p => p.cheia).length;
    const revelado = elemento('div', 'quiz__revelado');
    revelado.style.setProperty('--cheias', cheias);
    const ate = ((cheias - 1) * tempoDoToken('--veio-mov-entre-portas') + tempoDoToken('--veio-mov-porta')) / 1000;
    som.rufar(8 + cheias * 6, ate);
    som.acorde(ate);
    confete(quiz, CONFETES_DA_REVELACAO, { atraso: ate * 1000, classe: 'quiz__confete--revelacao' });
    if (raiz.FestaDoQuiz.conquistas(numeros).includes(CONQUISTA.PERFEITA)) {
      som.brilho(ate);
      confete(quiz, CONFETES_DA_REVELACAO, { atraso: ate * 1000 + tempoDoToken('--veio-mov-porta'), classe: 'quiz__confete--revelacao quiz__confete--perfeita' });
    }
    return { portas: portas(nivel), revelado };
  }

  function conquistas(numeros) {
    const ganhas = raiz.FestaDoQuiz.conquistas(numeros);
    if (!ganhas.length) return [];
    const lista = elemento('ul', 'quiz__conquistas');
    lista.setAttribute('aria-label', textoDaVoz('ONB-22.conquistas'));
    ganhas.forEach((conquista, ordem) => {
      const item = elemento('li', 'quiz__conquista', textoDaVoz(`ONB-22.${conquista}`, { n: numeros.melhorSequencia }));
      item.dataset.conquista = conquista;
      item.style.setProperty('--ordem', ordem);
      lista.append(item);
    });
    return [lista];
  }

  function numero({ voz, valor, conta }, ordem) {
    const dito = elemento('dd', 'quiz__valor', conta === undefined ? valor : elemento('span', 'veio-so-leitor', valor));
    if (conta !== undefined) {
      dito.dataset.conta = '';
      dito.style.setProperty('--quiz-n', conta);
    }
    const no = elemento('div', 'quiz__numero', elemento('dt', 'quiz__rotulo', textoDaVoz(voz)), dito);
    no.style.setProperty('--ordem', ordem);
    return no;
  }

  function resumo(numeros) {
    const { acertos, perguntas, melhorSequencia, escuta, pontos } = numeros;
    const lista = elemento('dl', 'quiz__numeros', ...[
      { voz: 'ONB-22.certas', valor: textoDaVoz('ONB-22.deTotal', { n: acertos, total: perguntas }) },
      { voz: 'ONB-22.melhorSequencia', valor: String(melhorSequencia) },
      { voz: 'ONB-22.escuta', valor: textoDaVoz('ONB-22.deTotal', { n: escuta.acertos, total: escuta.perguntas }) },
      { voz: 'ONB-22.pontos', valor: String(pontos), conta: pontos },
    ].map(numero));
    return [...conquistas(numeros), lista];
  }

  raiz.FestaNaTela = Object.freeze({ acertou, revelacao, resumo, saltar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
