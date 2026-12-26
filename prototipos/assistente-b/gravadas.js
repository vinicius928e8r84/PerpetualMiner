'use strict';
{
  const DURACAO = 27;
  const FALAS = [
    { de: .6, ate: 4, fala: 'The old lighthouse had been dark for years.',
      frase: 'Fazia anos que o farol velho não acendia. “Had been dark” mostra que isso já vinha de muito antes.',
      palavras: { the: 'O: o farol de que a história fala.', old: 'Velho, antigo.', lighthouse: 'Farol: a torre com luz que guia os barcos.', had: '“Had been dark”: estava apagado já fazia tempo.', been: '“Had been dark”: estava apagado já fazia tempo.', dark: 'Apagado, sem luz. Aqui não é a cor.', for: '“For years”: por anos, durante anos.', years: 'Anos. “For years”: fazia anos.' } },
    { de: 4.3, ate: 8, fala: 'Every night, Nora rowed out to it anyway.',
      frase: 'Mesmo com o farol apagado, Nora ia de barco a remo até lá todas as noites. “Anyway” é esse “mesmo assim”.',
      palavras: { every: 'Toda, cada. “Every night”: toda noite.', night: 'Noite. “Every night”: toda noite.', nora: 'O nome da moça do barco.', rowed: 'Remou. “Rowed out”: foi remando para longe da praia.', out: '“Rowed out”: foi remando, mar adentro.', to: 'Até: até o farol.', it: 'Ele: o farol.', anyway: 'Mesmo assim: ela ia, apesar de o farol estar apagado.' } },
    { de: 8.3, ate: 12, fala: '“I\'m about to give up,” she told the sea.',
      frase: 'Nora está quase desistindo e desabafa com o mar. “About to” é estar a ponto de fazer algo.',
      palavras: { "i'm": 'Eu estou.', about: '“About to”: a ponto de. Aqui não é “sobre”.', to: '“About to give up”: a ponto de desistir.', give: '“Give up”: desistir. Aqui não é “dar”.', up: '“Give up”: desistir.', she: 'Ela: a Nora.', told: 'Disse, contou. É o passado de “tell”.', the: 'O: o mar.', sea: 'Mar. Ela fala com ele porque está sozinha.' } },
    { de: 12.3, ate: 16, fala: 'Then a faint glow crept across the water.',
      frase: 'Então uma luz bem fraca foi avançando devagar sobre a água: o farol voltou a acender.',
      palavras: { then: 'Então, naquele momento.', a: 'Uma: uma luz.', faint: 'Fraca, que quase não se vê.', glow: 'Brilho suave, luz.', crept: 'Foi avançando devagar, de mansinho. É o passado de “creep”.', across: 'Sobre, de um lado ao outro.', the: 'A: a água.', water: 'Água: aqui, o mar.' } },
    { de: 16.3, ate: 20, fala: 'Someone up there was waving her in.',
      frase: 'Alguém no alto do farol fazia sinal com a mão para Nora se aproximar.',
      palavras: { someone: 'Alguém. Ainda não se sabe quem.', up: '“Up there”: lá em cima, no farol.', there: '“Up there”: lá em cima, no farol.', was: '“Was waving”: estava acenando.', waving: 'Acenando. “Waving her in”: fazendo sinal para ela chegar.', her: 'Ela: a Nora.', in: '“Waving her in”: chamando para perto, para dentro.' } },
    { de: 20.3, ate: 25, fala: 'It turned out the keeper had never left.',
      frase: 'No fim, descobre-se que o homem que cuidava do farol nunca tinha ido embora.',
      palavras: { it: 'Não aponta para nada: faz parte de “it turned out”.', turned: '“It turned out”: no fim, descobriu-se que.', out: '“It turned out”: no fim, descobriu-se que.', the: 'O: o faroleiro.', keeper: 'Faroleiro: quem cuida do farol.', had: '“Had never left”: nunca tinha ido embora.', never: 'Nunca.', left: 'Ido embora. É o passado de “leave”; aqui não é “esquerda”.' } },
  ];
  const PALAVRAS = [['lighthouse', 'farol', 'a tower with a light for boats', 0], ['rowed', 'remou', 'moved a boat with oars', 1], ['anyway', 'mesmo assim', 'even so', 1], ['give up', 'desistir', 'stop trying', 2], ['faint', 'fraca, quase invisível', 'very weak', 3], ['glow', 'brilho suave', 'soft light', 3], ['crept', 'avançou de mansinho', 'moved slowly and quietly', 3], ['waving', 'acenando', 'moving a hand to say come', 4], ['keeper', 'faroleiro', 'person who cares for the place', 5]]
    .map(([palavra, pt, en, i]) => ({ palavra, pt, en, de: FALAS[i].de, ate: FALAS[i].ate, fala: FALAS[i].fala }));
  const CONTEXTO = 'Nora mora perto do mar. O farol dali está apagado há anos, mas ela continua remando até ele.';
  const PERGUNTAS = [
    { depois: 8, pergunta: 'O que Nora fazia toda noite?', opcoes: ['Acendia o farol', 'Remava até o farol', 'Nadava no mar'], certa: 1, fala: FALAS[1].fala },
    { depois: 16, pergunta: 'O que mudou quando ela ia desistir?', opcoes: ['Uma luz apareceu', 'O barco virou', 'Amanheceu'], certa: 0, fala: FALAS[3].fala },
    { depois: 25, pergunta: 'Quem estava no farol?', opcoes: ['Ninguém', 'A mãe de Nora', 'O faroleiro'], certa: 2, fala: FALAS[5].fala },
  ];
  const PONTOS = [
    { depois: 8, sinal: /\brem(a|o|ou|ava|ando)\b|barco|row|boat/i, texto: 'Nora remava até o farol toda noite' },
    { depois: 16, sinal: /luz|brilh|acend|light|glow/i, texto: 'uma luz apareceu quando ela ia desistir' },
    { depois: 25, sinal: /faroleiro|nunca (saiu|foi|tinha)|keeper|never left/i, texto: 'o faroleiro nunca tinha ido embora' },
  ];

  const limpa = t => t.toLowerCase().replaceAll('’', "'");
  function assistente({ texto = '', tempo = 0, fala_de }) {
    const fala = FALAS.find(f => f.de === fala_de) || FALAS.findLast(f => f.de <= tempo + .3);
    const contou = texto.match(/^Entendi assim: “([\s\S]*)”/);
    if (contou) {
      const vistos = PONTOS.filter(p => p.depois <= tempo + .3);
      const disse = vistos.filter(p => p.sinal.test(contou[1])).map(p => p.texto), faltou = vistos.filter(p => !p.sinal.test(contou[1])).map(p => p.texto);
      return { ok: true, acao: null, resposta: [disse.length && `Você contou que ${disse.join(' e que ')}.`, faltou.length && `Faltou dizer que ${faltou.join(' e que ')}.`].filter(Boolean).join(' ') || 'O vídeo ainda contou pouco. Veja mais um pedaço.' };
    }
    const quer = texto.match(/^Quero (\d) perguntas?/);
    if (quer) return { ok: true, acao: { nome: 'perguntas', quantas: +quer[1] }, resposta: '' };
    const palavra = texto.match(/^O que é “([^”]+)” aqui/);
    const resposta = palavra ? fala?.palavras[limpa(palavra[1])] : fala?.frase;
    return resposta ? { ok: true, acao: null, resposta } : { ok: false, motivo: 'Não há resposta de exemplo para isto.' };
  }
  const ROTAS = { '/assistente': assistente, '/contexto': () => ({ ok: true, contexto: CONTEXTO }), '/palavras': () => ({ ok: true, palavras: PALAVRAS }) };
  const Gravadas = { DURACAO, FALAS, PERGUNTAS, responder: (rota, corpo) => ({ ...ROTAS[rota](corpo), exemplo: true }) };
  if (typeof module === 'object') module.exports = Gravadas;
  else globalThis.Gravadas = Gravadas;
}
