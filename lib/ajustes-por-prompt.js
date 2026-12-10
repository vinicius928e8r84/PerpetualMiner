'use strict';

(function (raiz) {
  const { AjustesDeEnvio } = raiz;
  const { IDIOMAS_DO_ENVIO, IMAGENS, NIVEIS, SOTAQUES } = AjustesDeEnvio;

  const MAIOR_RESPOSTA = 20000;
  const MAIOR_BARALHO = 200;
  const CONTROLE = /[\u0000-\u001f\u007f]/;
  const IMAGENS_DA_RESPOSTA = Object.freeze({ foto_real: IMAGENS.FOTO_REAL, gerada_por_ia: IMAGENS.GERADA_POR_IA });

  const tem = (objeto, chave) => Object.prototype.hasOwnProperty.call(objeto, chave);
  const umaDas = opcoes => valor => (typeof valor === 'string' && tem(opcoes, valor) ? opcoes[valor] : undefined);
  const comoOpcoes = lista => Object.fromEntries(lista.map(valor => [valor, valor]));
  const sotaquesDe = lang => comoOpcoes(SOTAQUES[lang].map(([tld]) => tld));

  const cabeNoAnki = nome => nome.length <= MAIOR_BARALHO && !CONTROLE.test(nome);
  const todoNivelTemNome = nome => nome.split('::').every(parte => parte.trim());

  function baralhoAceito(valor) {
    if (typeof valor !== 'string') return undefined;
    const nome = valor.trim();
    return cabeNoAnki(nome) && todoNivelTemNome(nome) ? nome : undefined;
  }

  const CAMPOS = Object.freeze({
    baralho: { campo: 'deckName', aceitar: () => baralhoAceito },
    nivel: { campo: 'nivel', aceitar: () => umaDas(comoOpcoes(NIVEIS)) },
    imagens: { campo: 'imageSource', aceitar: () => umaDas(IMAGENS_DA_RESPOSTA) },
    sotaque_da_palavra: { campo: 'ttsWordTld', aceitar: lang => umaDas(sotaquesDe(lang)) },
    sotaque_da_frase: { campo: 'ttsPhraseTld', aceitar: lang => umaDas(sotaquesDe(lang)) },
  });

  const ehObjeto = valor => Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);

  function objetoDoTrecho(trecho) {
    try {
      const lido = JSON.parse(trecho);
      return ehObjeto(lido) ? lido : null;
    } catch {
      return null;
    }
  }

  function trechosDaResposta(texto) {
    const blocos = [...texto.matchAll(/```[a-zA-Z]*\s*\n([\s\S]*?)```/g)].map(bloco => bloco[1]);
    const inicio = texto.indexOf('{');
    const fim = texto.lastIndexOf('}');
    return inicio >= 0 && fim > inicio ? [...blocos, texto.slice(inicio, fim + 1)] : blocos;
  }

  function configuracaoDaResposta(texto) {
    if (typeof texto !== 'string' || texto.length > MAIOR_RESPOSTA) return null;
    for (const trecho of trechosDaResposta(texto)) {
      const objeto = objetoDoTrecho(trecho);
      if (objeto) return objeto;
    }
    return null;
  }

  function frenteContinua(atual, campo, valor) {
    return campo !== 'nivel' || AjustesDeEnvio.frenteDisponivel(atual.frente, valor);
  }

  function pedidoDoIdioma(lang, cru, atual) {
    const pedido = {};
    let deFora = 0;
    for (const chave of Object.keys(cru)) {
      const regra = tem(CAMPOS, chave) ? CAMPOS[chave] : null;
      const valor = regra ? regra.aceitar(lang)(cru[chave]) : undefined;
      if (valor === undefined || !frenteContinua(atual, regra.campo, valor)) deFora++;
      else pedido[regra.campo] = valor;
    }
    return { pedido, deFora };
  }

  function mudancasDoPedido(lang, pedido, atual) {
    return Object.entries(pedido)
      .filter(([campo, para]) => atual[campo] !== para)
      .map(([campo, para]) => ({ lang, campo, de: atual[campo], para }));
  }

  function lerIdioma(chave, cru, atuais) {
    const lang = IDIOMAS_DO_ENVIO.includes(chave) ? chave : null;
    if (!lang || !ehObjeto(cru)) return { mudancas: [], deFora: 1 };
    const { pedido, deFora } = pedidoDoIdioma(lang, cru, atuais[lang]);
    return { mudancas: mudancasDoPedido(lang, pedido, atuais[lang]), deFora };
  }

  function lerConfiguracao(configuracao, atuais) {
    const lidos = Object.keys(configuracao).map(chave => lerIdioma(chave, configuracao[chave], atuais));
    return {
      mudancas: lidos.flatMap(lido => lido.mudancas),
      deFora: lidos.reduce((soma, lido) => soma + lido.deFora, 0),
    };
  }

  function conferir(texto, atuais) {
    const configuracao = configuracaoDaResposta(texto);
    if (!configuracao) return { ok: false, motivo: 'sem_configuracao', deFora: 0 };
    const { mudancas, deFora } = lerConfiguracao(configuracao, atuais);
    if (!mudancas.length) return { ok: false, motivo: 'nada_muda', deFora };
    const versoes = Object.fromEntries(mudancas.map(({ lang }) => [lang, atuais[lang].versao]));
    return { ok: true, mudancas, deFora, versoes };
  }

  const idiomasDas = mudancas => [...new Set(mudancas.map(({ lang }) => lang))];
  const camposDe = (mudancas, lang) => Object.fromEntries(mudancas.filter(m => m.lang === lang).map(({ campo, para }) => [campo, para]));
  const invertidas = mudancas => mudancas.map(({ lang, campo, de, para }) => ({ lang, campo, de: para, para: de }));

  function desfazerDoQueFoi(mudancas, versoes) {
    if (!Object.keys(versoes).length) return null;
    return { mudancas: invertidas(mudancas.filter(({ lang }) => lang in versoes)), versoes };
  }

  async function aplicar({ mudancas, versoes }) {
    const lidos = await AjustesDeEnvio.ler();
    const idiomas = idiomasDas(mudancas);
    const mudado = idiomas.find(lang => lidos[lang].versao !== versoes[lang]);
    if (mudado) return { ok: false, motivo: 'desatualizada', lang: mudado, desfazer: null };
    const novas = {};
    for (const lang of idiomas) {
      const resultado = await AjustesDeEnvio.salvar(lang, { ...lidos[lang], ...camposDe(mudancas, lang) }, versoes[lang]);
      if (!resultado.ok) return { ok: false, motivo: 'desatualizada', lang, desfazer: desfazerDoQueFoi(mudancas, novas) };
      novas[lang] = resultado.ajustes[lang].versao;
    }
    return { ok: true, desfazer: desfazerDoQueFoi(mudancas, novas) };
  }

  const opcoesDoSotaque = lang => SOTAQUES[lang].map(([tld, voz]) => `${tld} (${raiz.textoDaVoz(voz)})`).join(', ');

  function textoDoPrompt() {
    const exemplo = JSON.stringify({ en: { baralho: AjustesDeEnvio.baralhoPadrao('en'), nivel: NIVEIS[0] } }, null, 2);
    return [
      'Quero configurar o PerpetualMiner, uma extensão do Chrome que minera frases de legendas e páginas e as envia ao Anki como cartões.',
      'Pergunte o que precisar, uma pergunta por vez: qual idioma eu estudo (inglês, russo ou os dois), o meu nível em cada um e como quero os baralhos.',
      'Quando souber, responda com um único bloco de código JSON, só com o que deve mudar, como neste exemplo:',
      '',
      '```json',
      exemplo,
      '```',
      '',
      'As chaves do primeiro nível são os idiomas: "en" (inglês) e "ru" (russo). Deixe de fora o idioma que eu não estudo. Dentro de cada idioma:',
      '- "baralho": o nome do baralho do Anki que recebe os cartões; "::" separa um sub-baralho, como "Inglês::Netflix".',
      `- "nivel": ${NIVEIS.map(nivel => `"${nivel}"`).join(', ')}. iniciante: não entendo nada ou só algumas palavras; intermediario: com legenda entendo 30% ou mais; avancado: entendo o idioma explicado no próprio idioma.`,
      '- "imagens": "foto_real" (uma foto do Openverse; sem foto boa, gera uma por IA, com custo) ou "gerada_por_ia" (toda imagem gerada por IA, com custo).',
      `- "sotaque_da_palavra" e "sotaque_da_frase": o sotaque do áudio. No "en": ${opcoesDoSotaque('en')}. No "ru": ${opcoesDoSotaque('ru')}.`,
      'Use só essas chaves e esses valores, escritos exatamente assim.',
    ].join('\n');
  }

  raiz.AjustesPorPrompt = Object.freeze({ conferir, aplicar, textoDoPrompt });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
