globalThis.Respostas = (() => {
  const { FALAS } = globalThis;

  const EXPLICACOES = [
    ['A Nina cuida do farol antigo sozinha. “Keeps” aqui não é guardar: é tomar conta do lugar.', 'Nina takes care of the old lighthouse. Nobody helps her.'],
    ['Nesta noite a neblina está chegando mais rápido do que de costume. “Rolls in” é ir chegando e cobrindo tudo.', 'Tonight the fog comes very fast. It is not normal.'],
    ['Um barquinho está indo na direção das pedras sem ninguém controlar. É daí que vem o perigo.', 'A small boat moves to the rocks. Nobody controls it.'],
    ['A luz do farol pisca, falha e depois se apaga de vez. “Goes out” aqui é apagar, não sair.', 'The light turns on and off. Then there is no light.'],
    ['Ela pega depressa uma lanterna e sobe a escada correndo, para fazer luz lá do alto.', 'She takes a small light and runs up fast.'],
    ['Ela grita para o barco: “Aguentem firme! Sigam a minha luz!”. “Hold on” aqui é resistir, não segurar algo.', 'She says: do not give up, come to my light.'],
    ['O barco vira no último momento e consegue chegar à praia. “Makes it” é conseguir chegar.', 'The boat turns before the rocks. It arrives safely.'],
    ['A Nina sorri: todos estão salvos, e a lâmpada antiga já pode descansar.', 'Nina is happy. The old lamp does not need to work now.'],
  ];

  const PALAVRAS_DAS_FALAS = [
    { nina: 'Nina, o nome dela', keeps: 'cuida de, toma conta', the: 'o, a', old: 'antigo', lighthouse: 'farol', by: '“by herself” é sozinha', herself: '“by herself” é sozinha' },
    { tonight: 'hoje à noite', the: 'a', fog: 'neblina', rolls: '“rolls in” é ir chegando e cobrindo tudo', in: '“rolls in” é ir chegando e cobrindo tudo', faster: 'mais rápido', than: 'do que', usual: '“than usual” é do que de costume' },
    { a: 'um', small: 'pequeno', boat: 'barco', is: 'está', drifting: 'indo sem controle, levado pela água', toward: 'na direção de', the: 'as', rocks: 'pedras' },
    { the: 'a', lamp: 'lâmpada do farol', flickers: 'pisca, falhando', and: 'e', then: 'depois', it: 'ela, a lâmpada', goes: '“goes out” é se apagar', out: '“goes out” é se apagar' },
    { she: 'ela', grabs: 'pega depressa', a: 'uma', lantern: 'lanterna, lampião', and: 'e', runs: '“runs up” é subir correndo', up: '“runs up” é subir correndo', the: 'a', stairs: 'escada' },
    { hold: '“hold on” é aguentar firme', on: '“hold on” é aguentar firme', follow: 'sigam', my: 'minha', light: 'luz' },
    { the: 'o', boat: 'barco', turns: 'vira, muda de direção', just: '“just in time” é bem na hora', in: '“just in time” é bem na hora', time: '“just in time” é bem na hora', and: 'e', makes: '“makes it” é conseguir chegar', it: '“makes it” é conseguir chegar', to: 'até', shore: 'praia, terra firme' },
    { nina: 'Nina, o nome dela', smiles: 'sorri', the: 'a', old: 'antiga', lamp: 'lâmpada', can: 'pode', rest: 'descansar', now: 'agora' },
  ];

  const DIFICEIS = [
    [0, 'lighthouse', 'farol', 'a tower with a light'], [1, 'fog', 'neblina', 'a cloud near the ground'],
    [2, 'drifting', 'indo sem controle', 'moving with no control'], [2, 'toward', 'na direção de', 'in the direction of'],
    [3, 'flickers', 'pisca, falhando', 'turns on and off fast'], [4, 'grabs', 'pega depressa', 'takes fast'],
    [4, 'lantern', 'lanterna', 'a light you carry'], [6, 'shore', 'praia, terra firme', 'land next to the sea'],
  ];

  const PERGUNTAS = [
    [0, 'Quem cuida do farol?', ['A Nina, sozinha', 'A Nina e o irmão', 'Um marinheiro'], 0],
    [2, 'Qual é o perigo?', ['O farol pegar fogo', 'O barco bater nas pedras', 'A Nina cair no mar'], 1],
    [3, 'O que acontece com a lâmpada do farol?', ['Fica mais forte', 'Cai no mar', 'Pisca e se apaga'], 2],
    [4, 'O que a Nina faz quando fica escuro?', ['Sobe com uma lanterna', 'Entra no barco', 'Vai dormir'], 0],
    [6, 'Como termina para o barco?', ['Bate nas pedras', 'Chega à praia', 'Some na neblina'], 1],
  ];

  const IDEIAS = [
    [0, /farol|lighthouse/, 'há um farol antigo', 'a Nina cuida de um farol antigo'],
    [2, /barco|boat|navio/, 'há um barco em perigo', 'um barco vai na direção das pedras'],
    [3, /apag|escur|lampada|went out|goes out|lamp\b/, 'a lâmpada falhou', 'a lâmpada do farol se apaga'],
    [4, /lanterna|lantern|subiu|sobe|runs? up/, 'a Nina subiu com uma lanterna', 'a Nina sobe com uma lanterna'],
    [6, /salv|praia|chegou|consegu|safe|shore/, 'o barco se salvou', 'o barco chega à praia'],
  ];

  const simples = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replaceAll('’', "'");
  const texto = resposta => ({ ok: true, acao: null, resposta });
  const acao = dados => ({ ok: true, acao: dados, resposta: '' });
  const quantasNoPedido = pedido => Number(pedido.match(/\d+/)?.[0]) || ({ uma: 1, duas: 2, tres: 3, cinco: 5 })[pedido.match(/\b(uma|duas|tres|cinco)\b/)?.[0]] || 3;

  const emLista = itens => (itens.length > 1 ? `${itens.slice(0, -1).join(', ')} e que ${itens.at(-1)}` : itens[0]);

  function resumo(contado, vistas) {
    const doVisto = IDEIAS.filter(([fala]) => fala < vistas);
    const [tem, falta] = [true, false].map(quer => doVisto.filter(([, marca]) => marca.test(contado) === quer));
    const partes = [];
    if (tem.length) partes.push(`Você entendeu que ${emLista(tem.map(i => i[2]))}.`);
    if (falta.length) partes.push(`${tem.length ? 'Faltou dizer que' : 'Ainda falta o principal:'} ${emLista(falta.slice(0, 2).map(i => i[3]))}.`);
    else if (tem.length) partes.push('Não faltou nada importante até aqui.');
    return texto(partes.join(' ') || 'O vídeo ainda não contou nada. Veja mais um pouco.');
  }

  const PEDIDOS = [
    [/pergunt|quiz|teste|testar/, ({ pedido }) => acao({ nome: 'perguntas', quantas: Math.min(5, quantasNoPedido(pedido)) })],
    [/palavras? (dificeis|dificil|importantes|chave)|vocabulario/, () => acao({ nome: 'preparar' })],
    [/guarda|salva|cartao|anki/, ({ fala }) => (fala < 0 ? texto('Ainda não apareceu nenhuma fala para guardar.') : acao({ nome: 'guardar_frase', de: FALAS[fala][0], ate: FALAS[fala][1], frase: FALAS[fala][2] }))],
    [/contar|minhas palavras|resumir/, () => acao({ nome: 'contar' })],
    [/do que se trata|sobre o que|historia|contexto/, () => acao({ nome: 'contexto', lingua: null })],
    [/em ingles/, () => acao({ nome: 'ajustar', lingua: 'en' })],
    [/em portugues/, () => acao({ nome: 'ajustar', lingua: 'pt' })],
    [/de novo|volta|repet/, ({ fala }) => (fala < 0 ? texto('Ainda não apareceu nenhuma fala.') : acao({ nome: 'cena', de: FALAS[fala][0], ate: FALAS[fala][1], frase: FALAS[fala][2] }))],
    [/expli|entendi|quer dizer|significa|disse|traduz/, ({ fala, lingua }) => texto(fala < 0 ? 'Ainda não apareceu nenhuma fala.' : EXPLICACOES[fala][lingua])],
  ];

  const daPalavra = (palavra, fala) => PALAVRAS_DAS_FALAS[fala]?.[palavra] || PALAVRAS_DAS_FALAS.map(f => f[palavra]).find(Boolean);

  function assistente(corpo) {
    const pedido = simples(corpo.texto), tempo = Number(corpo.tempo) || 0;
    const vistas = FALAS.filter(([de]) => de <= tempo + 0.3).length;
    const daTela = FALAS.findIndex(([de]) => de === corpo.fala_de);
    const fala = daTela >= 0 ? daTela : vistas - 1;
    const contado = pedido.match(/^contei com as minhas palavras: (.*)/);
    if (contado) return resumo(contado[1], vistas);
    const palavra = pedido.match(/[“"]([^”"]+)[”"]/)?.[1];
    const sentido = palavra && daPalavra(palavra, fala);
    if (sentido) return texto(sentido);
    const achado = PEDIDOS.find(([marca]) => marca.test(pedido));
    return achado ? achado[1]({ pedido, fala, lingua: corpo.explicar === 'en' ? 1 : 0 }) : texto('Para isso não há resposta de exemplo. A IA de verdade ainda não está ligada aqui.');
  }

  const contexto = ({ explicar }) => ({ ok: true, contexto: explicar === 'en' ? 'Nina lives in an old lighthouse. One night the fog comes, and a small boat is near the rocks.' : 'A Nina cuida sozinha de um farol antigo. Numa noite de neblina, um barquinho se aproxima das pedras.' });
  const palavras = () => ({ ok: true, palavras: DIFICEIS.map(([fala, palavra, pt, en]) => ({ palavra, pt, en, de: FALAS[fala][0], ate: FALAS[fala][1], fala: FALAS[fala][2] })) });
  const perguntas = PERGUNTAS.map(([fala, pergunta, opcoes, certa]) => ({ de: FALAS[fala][0], ate: FALAS[fala][1], fala: FALAS[fala][2], pergunta, opcoes, certa }));

  const ROTAS = { '/assistente': assistente, '/contexto': contexto, '/palavras': palavras };
  return { perguntas, responder: (rota, corpo) => ({ ...ROTAS[rota](corpo), exemplo: true }) };
})();
