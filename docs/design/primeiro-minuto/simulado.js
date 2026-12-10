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
  const ROTULO_DA_RESPOSTA = { facil: 'Fácil', bom: 'Bom', dificil: 'Difícil' };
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

  // Os passos de hoje para ligar o Anki (a Boas-vindas e o Pareamento); o tempo deles não foi medido.
  const PASSOS_DO_ANKI = ['Ter o Anki', 'Pôr a Conexão no Anki', 'Reiniciar o Anki', 'Digitar aqui o código que o Anki mostra'];

  const CAMINHO = {
    antes: ['loja', 'ia', 'video', 'cartao', 'anki', 'depois'],
    depois: ['loja', 'ia', 'anki', 'video', 'cartao', 'depois'],
  };
  // Relógio inventado, só para a ordem de grandeza. Ele fica no trilho do protótipo, nunca na tela da pessoa.
  const PASSOS = {
    loja: { rotulo: { antes: 'Instalar', depois: 'Instalar' }, relogio: { antes: '0:00', depois: 'antes do minuto' } },
    ia: { rotulo: { antes: 'A IA começa', depois: 'A IA começa' }, relogio: { antes: '0:05', depois: 'antes do minuto' } },
    video: { rotulo: { antes: 'O vídeo', depois: 'O vídeo' }, relogio: { antes: '0:15', depois: '0:10' } },
    cartao: { rotulo: { antes: 'O primeiro Cartão', depois: 'O primeiro Cartão' }, relogio: { antes: '0:20 + a espera', depois: '0:15 + a espera' } },
    anki: { rotulo: { antes: 'A IA pede o Anki', depois: 'Ligar o Anki' }, relogio: { antes: 'fora do minuto', depois: 'antes do minuto' } },
    depois: { rotulo: { antes: 'Depois', depois: 'Depois' }, relogio: { antes: 'fora do minuto', depois: 'fora do minuto' } },
  };

  const OPCOES = {
    anki: {
      antes: 'O Cartão é feito no nosso serviço e aparece no navegador. Sem o Anki só sai 1 Cartão, então a IA pede o Anki logo depois dele.',
      depois: 'A IA pede o Anki antes de tudo. O minuto só começa a contar com o Anki e a Conexão com o Anki prontos.',
    },
    lugar: {
      aba: 'A conversa é a página inteira da aba que abre ao instalar (onde hoje abre a Boas-vindas).',
      painel: 'A conversa é uma coluna do Painel, ao lado das Frases.',
      dois: 'A conversa começa na aba da instalação e continua no Painel: a diferença aparece no passo “Depois”.',
    },
    uau: {
      monta: 'Com o vídeo pausado, a frase, o Termo marcado, a foto e a voz chegam um a um, e no fim aparece “legenda → Cartão → Anki”.',
      pronto: 'Uma linha de espera, e o Cartão aparece inteiro de uma vez.',
      noanki: 'O Cartão aparece já dentro do Anki, no computador e no celular. Só existe com o Anki pronto: a pergunta 1 fica em “Depois do Anki”.',
    },
  };

  const CONSERTO_DO_CONFLITO = {
    uau: { muda: { anki: 'depois' }, aviso: 'O Cartão já no Anki só existe com o Anki pronto: a pergunta 1 passou para “Depois do Anki”.' },
    anki: { muda: { uau: 'monta' }, aviso: 'Antes do Anki o Cartão não tem como aparecer no Anki: a pergunta 3 voltou para “Monta na frente”.' },
  };

  const NOTA_DO_LUGAR = {
    ia: {
      aba: 'Pergunta 2: a IA fala na aba que abre ao instalar, e a página é só a conversa.',
      painel: 'Pergunta 2: a IA fala numa coluna do Painel, e a pessoa já vê o resto do Painel em volta.',
      dois: 'Pergunta 2: a IA fala na aba da instalação; a mesma conversa aparece no Painel no passo “Depois”.',
    },
    cartao: {
      aba: 'Pergunta 2: ao apertar o atalho, o vídeo pausa e a aba da IA vem para a frente. É o preço de a IA não falar em cima do vídeo.',
      painel: 'Pergunta 2: ao apertar o atalho, o vídeo pausa e o Painel vem para a frente. É o preço de a IA não falar em cima do vídeo.',
      dois: 'Pergunta 2: ao apertar o atalho, o vídeo pausa e a aba da IA vem para a frente. É o preço de a IA não falar em cima do vídeo.',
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
      antes: 'Pergunta 1: o Anki é pedido depois do primeiro Cartão, fora do minuto. Sem ele não sai um segundo Cartão.',
      depois: 'Pergunta 1: o Anki é ligado antes do primeiro Cartão, e esse tempo não entra no minuto.',
    },
  };
  const NOTA_DO_UAU = {
    monta: 'Pergunta 3: as partes do Cartão chegam uma a uma. A espera é simulada (botão “Espera simulada”).',
    pronto: 'Pergunta 3: a pessoa espera olhando uma linha, e o Cartão chega inteiro. A espera é simulada.',
    noanki: 'Pergunta 3: o Anki é outro programa, e aqui ele é um desenho dentro da conversa. No celular o Cartão só chega depois de o Anki sincronizar, o que este protótipo não conferiu.',
  };
  const NOTAS = {
    loja: () => ['Igual em todas as opções.'],
    ia: (e) => [NOTA_DO_ANKI.ia[e.anki], NOTA_DO_LUGAR.ia[e.lugar], 'Já decidido: a IA fala primeiro, e o aceite dos dados é 1 toque junto do primeiro gesto.'],
    video: () => ['Igual em todas as opções. Já decidido: o atalho de fábrica aparece na tela. Clique no balão ou aperte Alt + S.'],
    cartao: (e) => [NOTA_DO_UAU[e.uau], NOTA_DO_LUGAR.cartao[e.lugar], 'Já decidido: a única pergunta é a do Nível, com botões, e só depois do Cartão; a resposta seguinte da IA já leva a escolha em conta.'],
    anki: (e) => [NOTA_DO_ANKI.anki[e.anki], 'Os passos são os de hoje; quanto tempo eles levam não foi medido. O botão tracejado é do protótipo.'],
    depois: (e) => [NOTA_DO_LUGAR.depois[e.lugar], 'Já decidido: a Boas-vindas de 9 passos saiu; a Conta só é pedida ao querer sync, e as telas continuam em Configurações.'],
  };

  raiz.PrimeiroMinuto = {
    Simulado: {
      CARTAO, NIVEL_DA_RESPOSTA, ROTULO_DA_RESPOSTA, REACAO_AO_NIVEL, MONTAGEM, RITMO_RAPIDO, ANDAMENTO,
      PASSOS_DO_ANKI, CAMINHO, PASSOS, OPCOES, CONSERTO_DO_CONFLITO, NOTAS,
    },
  };
})(globalThis);
