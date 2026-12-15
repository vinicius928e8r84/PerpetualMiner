// PROTÓTIPO DESCARTÁVEL (#1051). TUDO AQUI É SIMULADO: a resposta da IA é o Cartão fixo abaixo,
// a Frase é de teste e os tempos são inventados. Nada chama IA, rede, Anki ou chrome.*.
(function (raiz) {
  'use strict';

  const CARTAO = {
    termo: 'lighthouse',
    ipa: '/ˈlaɪt.haʊs/',
    significado: 'farol',
    explicacao: {
      dificil: 'Torre com uma luz, perto do mar.',
      bom: 'Torre alta com uma luz forte, que guia os navios à noite.',
      facil: 'A tall tower with a bright light that guides ships at night.',
    },
    frase: ['We could see the ', 'lighthouse', ' from the beach.'],
    traducao: 'Dava para ver o farol da praia.',
  };

  const NIVEL_DA_RESPOSTA = { facil: 'Avançado', bom: 'Intermediário', dificil: 'Iniciante' };
  const ROTULO_DA_RESPOSTA = { facil: 'Fácil', bom: 'Boa', dificil: 'Difícil' };

  // As quatro respostas do Anki, com os prazos de fábrica dele para um cartão novo (passos de 1 e 10 minutos; fácil: 4 dias).
  const REVISAO = {
    errei: { rotulo: 'Errei', prazo: '< 1 min', tecla: '1' },
    dificil: { rotulo: 'Difícil', prazo: '< 6 min', volta: 'em menos de 6 minutos', tecla: '2' },
    bom: { rotulo: 'Bom', prazo: '< 10 min', volta: 'em menos de 10 minutos', tecla: '3' },
    facil: { rotulo: 'Fácil', prazo: '4 dias', volta: 'em 4 dias', tecla: '4' },
  };
  const NOTA_QUE_TRAZ_DE_VOLTA = 'errei';
  const ONDE_A_RESPOSTA_FICA = {
    antes: 'Guardei a resposta junto com o cartão: quando o Anki estiver ligado, ela entra lá como a primeira revisão dele.',
    depois: 'A resposta já está no Anki, como a primeira revisão dele.',
  };
  const REACAO_AO_NIVEL = {
    facil: 'Então subo para o Nível <b>Avançado</b>. Já passei a explicação deste cartão para inglês, e os próximos vêm assim.',
    bom: 'Então fico no Nível <b>Intermediário</b>. Os próximos vêm como este.',
    dificil: 'Então desço para o Nível <b>Iniciante</b>. Já encurtei a explicação deste cartão, e os próximos vêm assim.',
  };

  // Espera inventada: ninguém mediu ainda quanto o Cartão de verdade demora.
  const MONTAGEM = { frase: 0.3, termo: 2, explicacao: 4, foto: 7, voz: 9, pronto: 10 };
  const RITMO_RAPIDO = 0.3;
  const ANDAMENTO = {
    monta: {
      comeco: 'Lendo a frase…',
      falas: [
        [MONTAGEM.termo, 'Achei a palavra nova…'],
        [MONTAGEM.explicacao, 'Explicando…'],
        [MONTAGEM.foto, 'Achando uma foto…'],
        [MONTAGEM.voz, 'Gravando a voz…'],
      ],
      fim: 'Seu primeiro cartão está pronto',
    },
    pronto: { comeco: 'Fazendo o seu cartão…', falas: [], fim: 'Seu primeiro cartão está pronto' },
    noanki: { comeco: 'Fazendo o seu cartão…', falas: [], fim: 'Seu primeiro cartão já está no Anki' },
  };

  const CAMINHO = {
    antes: ['loja', 'ia', 'video', 'cartao', 'anki', 'depois'],
    depois: ['loja', 'ia', 'anki', 'video', 'cartao', 'depois'],
  };
  const PASSOS = { loja: 'Loja', ia: 'Início', video: 'Vídeo', cartao: 'Cartão', anki: 'Anki', depois: 'Depois' };

  // As três variantes: cada uma junta uma opção de cada pergunta em aberto, e cada opção aparece numa delas.
  // Os nomes ficam neutros (A, B, C) para a barra não entregar a resposta antes do teste dos 3 segundos.
  const VARIANTES = {
    A: { anki: 'antes', lugar: 'aba', uau: 'monta' },
    B: { anki: 'antes', lugar: 'painel', uau: 'pronto' },
    C: { anki: 'depois', lugar: 'dois', uau: 'noanki' },
  };
  const PERGUNTAS = {
    anki: 'O primeiro Cartão vem antes ou depois do Anki?',
    lugar: 'Onde a IA fala?',
    uau: 'Como o primeiro Cartão aparece?',
  };

  const OPCOES = {
    anki: {
      antes: 'Antes. O Cartão é feito no nosso serviço e aparece no navegador. Sem o Anki só sai 1 Cartão, então a IA liga o Anki logo depois dele.',
      depois: 'Depois. A IA liga o Anki antes de tudo, e o minuto só começa a contar com o Anki e a Conexão com o Anki prontos.',
    },
    lugar: {
      aba: 'Na aba que abre ao instalar (onde hoje abre a Boas-vindas). Aqui ela é um palco: uma fala por vez, sem histórico de conversa.',
      painel: 'No Painel, numa coluna de conversa ao lado das Frases. A aba que abre ao instalar já é o Painel.',
      dois: 'Nos dois: a conversa começa na aba da instalação e continua no Painel, depois do primeiro Cartão.',
    },
    uau: {
      monta: 'Montado à vista: com o vídeo pausado, a frente do Cartão é montada na frente da pessoa (a frase, o Termo marcado, a voz) e o verso fica pronto por trás, até ela virar.',
      pronto: 'Pronto de uma vez: uma linha de espera, e o Cartão aparece inteiro, pela frente.',
      noanki: 'Já no Anki: o Anki vem para a frente do navegador com o Cartão dentro, e a primeira revisão acontece lá. Só existe com o Anki ligado antes.',
    },
  };

  const JA_DECIDIDO = [
    'A IA começa sozinha e conversa por botões: a pessoa não digita nada.',
    'Ela supõe o Idioma (pela legenda), a tradução (pelo navegador) e o Baralho (criado ao mandar ao Anki).',
    'O atalho de fábrica, Alt + S, aparece na tela.',
    'Nenhuma pergunta antes do primeiro Cartão. O Nível começa em Intermediário e é a única pergunta de ajuste, depois do Cartão.',
    'O aceite dos dados é 1 toque, junto do primeiro gesto.',
    'A Boas-vindas de 9 passos saiu. Sem o Anki só sai 1 Cartão. O relógio do primeiro minuto nunca aparece para a pessoa.',
  ];
  const O_QUE_E_SIMULADO = 'Tudo aqui é simulado: a resposta da IA é um Cartão fixo, a frase é de teste, a espera é inventada (10 segundos; o menu encurta para 3), a foto e o vídeo são desenhos, e as janelas do Chrome, do Mac e do Anki também.';

  const NOTA_DO_LUGAR = {
    ia: {
      aba: 'Pergunta 2: a IA fala na aba que abre ao instalar. A página é um palco, com uma fala por vez e a trilha da frase até o Anki sempre à vista.',
      painel: 'Pergunta 2: a IA fala numa coluna do Painel, e a pessoa já vê o resto do Painel em volta.',
      dois: 'Pergunta 2: a IA fala na aba da instalação, e a conversa continua no Painel depois do primeiro Cartão.',
    },
    cartao: {
      aba: 'Pergunta 2: ao apertar o atalho, o vídeo pausa e a aba da IA vem para a frente. É o preço de a IA não falar em cima do vídeo.',
      painel: 'Pergunta 2: ao apertar o atalho, o vídeo pausa e o Painel vem para a frente. É o preço de a IA não falar em cima do vídeo.',
      dois: 'Pergunta 2: ao apertar o atalho, o vídeo pausa e quem vem para a frente é o Anki, com um aviso do PerpetualMiner. A conversa só volta no Painel.',
    },
    depois: {
      aba: 'Pergunta 2: nesta opção a conversa mora só na aba da instalação. O Painel continua como é hoje, sem a IA.',
      painel: 'Pergunta 2: a conversa fica no Painel, ao lado das Frases, e é lá que a pessoa a acha de novo.',
      dois: 'Pergunta 2: a conversa que começou na aba da instalação continua aqui, no Painel.',
    },
  };
  const NOTA_DO_ANKI = {
    ia: {
      antes: 'Pergunta 1: nenhum passo e nenhuma pergunta antes do primeiro Cartão.',
      depois: 'Pergunta 1: o Anki vem antes de tudo, e o minuto ainda não começou.',
    },
    anki: {
      antes: 'Pergunta 1: o Anki é ligado depois do primeiro Cartão, fora do minuto. Sem ele não sai um segundo Cartão.',
      depois: 'Pergunta 1: o Anki é ligado antes do primeiro Cartão, e esse tempo não entra no minuto.',
    },
  };
  const NOTA_DO_UAU = {
    monta: 'Pergunta 3: o que se monta à vista é a frente. O verso fica pronto por trás (as etiquetas “No verso”), senão a pessoa veria a resposta antes de tentar. A espera é simulada (o menu do protótipo encurta).',
    pronto: 'Pergunta 3: a pessoa espera olhando uma linha, e o Cartão chega inteiro, pela frente. A espera é simulada.',
    noanki: 'Pergunta 3: o Anki é outro programa, e aqui ele é um desenho que vem para a frente do navegador: a revisão acontece nesse desenho, e a conversa continua depois, no Painel. No celular o Cartão só chega depois de o Anki sincronizar, o que este protótipo não conferiu.',
  };
  const NOTAS_DA_REVISAO = [
    'Retorno do dono: o Cartão funciona de verdade. Tem frente, virar, verso e as quatro respostas do Anki, com os prazos de fábrica dele. “Errei” traz o cartão de volta na hora, como no Anki. Teclas: Espaço vira, 1 a 4 respondem.',
    'Valendo: a resposta seria gravada no Anki como a primeira revisão do Cartão. Isso é novo: hoje a Conexão com o Anki não grava revisão nenhuma.',
    'A pergunta do Nível (já decidida no #1050) vem depois da resposta e passou a falar da explicação, para não repetir as palavras dos botões do Anki. Não tirei o Nível da própria resposta: errar uma palavra nova não diz que a explicação está difícil.',
  ];
  const NOTAS_DO_ANKI_SOZINHO = [
    'Retorno do dono: o PerpetualMiner liga o Anki sozinho, mesmo para quem não tem o Anki. O que sobra para a pessoa e o que foi conferido estão no quadro, mais abaixo nestas notas, para Mac e Windows.',
    'O arquivo “Ligar o Anki” ainda não existe: é a proposta deste protótipo (o ADR 0008 já previa um instalador). As janelas do sistema são desenhos.',
  ];
  const NOTAS = {
    loja: () => ['Igual nas três variantes.'],
    ia: (e) => [NOTA_DO_ANKI.ia[e.anki], NOTA_DO_LUGAR.ia[e.lugar], 'Já decidido: a IA fala primeiro, e o aceite dos dados é 1 toque junto do primeiro gesto.'],
    video: () => ['Igual nas três variantes. Já decidido: o atalho de fábrica aparece na tela. Toque no balão ou aperte Alt + S.'],
    cartao: (e) => [...NOTAS_DA_REVISAO, NOTA_DO_UAU[e.uau], NOTA_DO_LUGAR.cartao[e.lugar]],
    anki: (e) => [NOTA_DO_ANKI.anki[e.anki], ...NOTAS_DO_ANKI_SOZINHO],
    depois: (e) => [NOTA_DO_LUGAR.depois[e.lugar], 'Já decidido: a Boas-vindas de 9 passos saiu; a Conta só é pedida ao querer sync, e as telas continuam em Configurações.'],
  };

  raiz.PrimeiroMinuto = {
    Simulado: {
      CARTAO, NIVEL_DA_RESPOSTA, ROTULO_DA_RESPOSTA, REACAO_AO_NIVEL, REVISAO, NOTA_QUE_TRAZ_DE_VOLTA, ONDE_A_RESPOSTA_FICA,
      MONTAGEM, RITMO_RAPIDO, ANDAMENTO, CAMINHO, PASSOS, VARIANTES, PERGUNTAS, OPCOES, JA_DECIDIDO, O_QUE_E_SIMULADO, NOTAS,
    },
  };
})(globalThis);
