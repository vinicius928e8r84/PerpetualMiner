window.DADOS = {
 "suposicao": "Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono",
 "modo": "nenhuma API chamada: só respostas fixas, escritas à mão",
 "gasto_usd": 0.0,
 "respostas_sao_fixas": true,
 "como_contou_os_tokens": "tiktoken o200k_base (medido)",
 "cambio_brl_por_usd": 5.5,
 "tokens": {
  "instrucao": {
   "hoje": 2050,
   "enxuta": 1033
  },
  "mensagem_media": 28,
  "saida_media": {
   "hoje": 217,
   "enxuta": 160
  },
  "minimo_do_cache": 1024
 },
 "contas": [
  {
   "id": "gpt-4o",
   "nome": "gpt-4o (hoje)",
   "base": true,
   "nota": "linha de base; sai do ar em 14/01/2027; cache automático sem promessa",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.7365,
    "com_cache_100": 0.4828125
   },
   "enxuta": {
    "sem_cache_100": 0.42525,
    "com_cache_100": 0.29741625000000005
   }
  },
  {
   "id": "qwen3.7-flash",
   "nome": "qwen3.7-flash",
   "base": false,
   "nota": "o mais barato com cache",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.009055,
    "com_cache_100": 0.0041842
   },
   "enxuta": {
    "sem_cache_100": 0.005263,
    "com_cache_100": 0.002808592
   }
  },
  {
   "id": "deepseek-v4-flash-deepinfra",
   "nome": "DeepSeek-V4-Flash-0731 (DeepInfra)",
   "base": false,
   "nota": "modelo aberto em terceiro",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.016374,
    "com_cache_100": 0.007241249999999999
   },
   "enxuta": {
    "sem_cache_100": 0.009245999999999999,
    "com_cache_100": 0.004643984999999999
   }
  },
  {
   "id": "seed-2-0-mini-flex",
   "nome": "seed-2-0-mini Flex",
   "base": false,
   "nota": "chinês, online pela metade; latência do Flex não conferida",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.01473,
    "com_cache_100": 0.0086415
   },
   "enxuta": {
    "sem_cache_100": 0.008505,
    "com_cache_100": 0.005436989999999999
   }
  },
  {
   "id": "glm-4.7-flashx",
   "nome": "GLM-4.7-FlashX",
   "base": false,
   "nota": "chinês, barato, com cache",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.023226,
    "com_cache_100": 0.011049
   },
   "enxuta": {
    "sem_cache_100": 0.013827000000000002,
    "com_cache_100": 0.007690980000000001
   }
  },
  {
   "id": "gpt-6-luna",
   "nome": "gpt-6-luna",
   "base": false,
   "nota": "substituto oficial do gpt-4o; não se sabe se aceita temperature",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.03163,
    "com_cache_100": 0.01341575
   },
   "enxuta": {
    "sem_cache_100": 0.01861,
    "com_cache_100": 0.009431795
   }
  },
  {
   "id": "claude-haiku-5-5",
   "nome": "Claude Haiku 5.5",
   "base": false,
   "nota": "outro fornecedor ocidental; cache a partir de 512 tokens",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.03163,
    "com_cache_100": 0.01341575
   },
   "enxuta": {
    "sem_cache_100": 0.01861,
    "com_cache_100": 0.009431795
   }
  },
  {
   "id": "deepseek-flash",
   "nome": "deepseek-flash (V4.1), fora do pico",
   "base": false,
   "nota": "no pico (22h–01h e 03h–07h de Brasília, dias úteis) custa o dobro; o cache só pega do 2º ou 3º pedido",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.04418999999999999,
    "com_cache_100": 0.014356349999999997
   },
   "enxuta": {
    "sem_cache_100": 0.025515,
    "com_cache_100": 0.010481751000000001
   }
  },
  {
   "id": "gemma-4-26b-deepinfra",
   "nome": "Gemma 4 26B-A4B (DeepInfra)",
   "base": false,
   "nota": "segundo modelo aberto; sem cache",
   "chave_no_ambiente": false,
   "hoje": {
    "sem_cache_100": 0.021924,
    "com_cache_100": null
   },
   "enxuta": {
    "sem_cache_100": 0.012867,
    "com_cache_100": null
   }
  }
 ],
 "recusas_do_motor": {
  "fixa: formato de hoje · instrução hoje": {
   "respostas": 2,
   "recusadas": 0
  },
  "fixa: formato enxuto · instrução enxuta": {
   "respostas": 2,
   "recusadas": 0
  },
  "fixa: ERRADA DE PROPÓSITO (destaca só 'turned'), para mostrar a recusa do motor · instrução enxuta": {
   "respostas": 1,
   "recusadas": 1
  }
 },
 "frases": [
  {
   "id": "en-01",
   "tipo": "concreto",
   "linha": "lighthouse : The old lighthouse still guides the fishing boats home. [Contexto: Livro - O farol - cap. 1]",
   "mensagem": "lighthouse : The old lighthouse still guides the fishing boats home. [Contexto: Livro - O farol - cap. 1]"
  },
  {
   "id": "en-02",
   "tipo": "expressão",
   "linha": "give up : She gave up the search after an hour. [Contexto: Livro - O farol - cap. 2]",
   "mensagem": "give up : She gave up the search after an hour. [Contexto: Livro - O farol - cap. 2]"
  },
  {
   "id": "en-03",
   "tipo": "abstrato",
   "linha": "regret : I regret nothing about that summer. [Contexto: Série - Maré baixa - T1E3]",
   "mensagem": "regret : I regret nothing about that summer. [Contexto: Série - Maré baixa - T1E3]"
  },
  {
   "id": "en-04",
   "tipo": "expressão",
   "linha": "turn down : He turned down the job without reading the offer. [Contexto: Série - Maré baixa - T1E4]",
   "mensagem": "turn down : He turned down the job without reading the offer. [Contexto: Série - Maré baixa - T1E4]"
  },
  {
   "id": "en-05",
   "tipo": "concreto",
   "linha": "umbrella : Take an umbrella, the sky looks angry. [Contexto: YouTube - Canal de teste - vídeo 12]",
   "mensagem": "umbrella : Take an umbrella, the sky looks angry. [Contexto: YouTube - Canal de teste - vídeo 12]"
  },
  {
   "id": "en-06",
   "tipo": "abstrato",
   "linha": "barely : We barely made it to the station on time. [Contexto: YouTube - Canal de teste - vídeo 12]",
   "mensagem": "barely : We barely made it to the station on time. [Contexto: YouTube - Canal de teste - vídeo 12]"
  },
  {
   "id": "en-07",
   "tipo": "expressão",
   "linha": "run out of : We ran out of coffee on the second day. [Contexto: Livro - O farol - cap. 5]",
   "mensagem": "run out of : We ran out of coffee on the second day. [Contexto: Livro - O farol - cap. 5]"
  },
  {
   "id": "en-08",
   "tipo": "abstrato",
   "linha": "reliable : My neighbor is the most reliable person I know. [Contexto: Série - Maré baixa - T2E1]",
   "mensagem": "reliable : My neighbor is the most reliable person I know. [Contexto: Série - Maré baixa - T2E1]"
  }
 ],
 "respostas": [
  {
   "frase": "en-02",
   "instrucao": "hoje",
   "origem": "fixa: formato de hoje",
   "texto": "Anki Card\nSource Context: O farol - cap. 2\n\nFront: She *gave up* the search after an hour.\n\nBack: gave up – /ɡeɪv ʌp/\n\nPronunciation: xi guêiv ÂP dâ SÂRTCH éf-târ ân ÁU-âr\n\nLiteral: Ela deu acima a busca depois de uma hora.\n\nNatural: Ela desistiu da busca depois de uma hora.\n\nGist: No capítulo 2 de O farol, ela para de procurar depois de uma hora sem achar nada.\n\nImage: A tired woman lowering her flashlight on a rocky shore at dusk, turning back toward a distant lighthouse, realistic, quiet mood, no text.\nGoogle Image Search Queries:\n1. person giving up\n2. white flag\n3. tired woman sitting down\n4. empty beach at dusk\n\nAlignment:\n1 | She | Ela\n2 | gave up | deu acima\n3 | the search | a busca\n4 | after an hour | depois de uma hora",
   "tokens_de_saida": 214,
   "aceita_pelo_motor": true,
   "letra": "57fbdc512ce49ceac465d8b1be9cbcf1b55203a9689fcd9d6d99a1bcc6b8834a"
  },
  {
   "frase": "en-02",
   "instrucao": "enxuta",
   "origem": "fixa: formato enxuto",
   "texto": "Anki Card\nSource Context: O farol - cap. 2\n\nFront: She *gave up* the search after an hour.\n\nBack: gave up – /ɡeɪv ʌp/\n\nPronunciation: xi guêiv ÂP dâ SÂRTCH éf-târ ân ÁU-âr\n\nLiteral: Ela deu acima a busca depois de uma hora.\n\nNatural: Ela desistiu da busca depois de uma hora.\n\nGist: No capítulo 2 de O farol, ela para de procurar depois de uma hora sem achar nada.\n\nAlignment:\n1 | She | Ela\n2 | gave up | deu acima\n3 | the search | a busca\n4 | after an hour | depois de uma hora",
   "tokens_de_saida": 154,
   "aceita_pelo_motor": true,
   "letra": "3feda6248b86751585b571e5bc5c99df41ea55b569e2f74db1582728523f45b9"
  },
  {
   "frase": "en-04",
   "instrucao": "hoje",
   "origem": "fixa: formato de hoje",
   "texto": "Anki Card\nSource Context: Maré baixa - T1E4\n\nFront: He *turned down* the job without reading the offer.\n\nBack: turn down – /tɜːrn daʊn/\n\nPronunciation: rí târnd DÁUN dâ djób uí-DÁUT RÍ-din dí Ó-fâr\n\nLiteral: Ele virou para baixo o emprego sem ler a oferta.\n\nNatural: Ele recusou o emprego sem nem ler a proposta.\n\nGist: No episódio 4 de Maré baixa, ele diz não ao emprego antes de saber o que ofereciam.\n\nImage: A man pushing an unopened envelope back across an office desk, calm but firm expression, urban realistic style, no text.\nGoogle Image Search Queries:\n1. man refusing offer\n2. thumbs down\n3. hand pushing paper away\n4. job interview office\n\nAlignment:\n1 | He | Ele\n2 | turned down | virou para baixo\n3 | the job | o emprego\n4 | without reading | sem ler\n5 | the offer | a oferta",
   "tokens_de_saida": 220,
   "aceita_pelo_motor": true,
   "letra": "a73b9cfa436bef65afbbe134172400d2bbd48e516ed5c764681154a98e25a872"
  },
  {
   "frase": "en-04",
   "instrucao": "enxuta",
   "origem": "fixa: formato enxuto",
   "texto": "Anki Card\nSource Context: Maré baixa - T1E4\n\nFront: He *turned down* the job without reading the offer.\n\nBack: turn down – /tɜːrn daʊn/\n\nPronunciation: rí târnd DÁUN dâ djób uí-DÁUT RÍ-din dí Ó-fâr\n\nLiteral: Ele virou para baixo o emprego sem ler a oferta.\n\nNatural: Ele recusou o emprego sem nem ler a proposta.\n\nGist: No episódio 4 de Maré baixa, ele diz não ao emprego antes de saber o que ofereciam.\n\nAlignment:\n1 | He | Ele\n2 | turned down | virou para baixo\n3 | the job | o emprego\n4 | without reading | sem ler\n5 | the offer | a oferta",
   "tokens_de_saida": 165,
   "aceita_pelo_motor": true,
   "letra": "0d593200f064856e409b07e049755b29b20bc7994f0332a3964b5a69ad923b2e"
  },
  {
   "frase": "en-04",
   "instrucao": "enxuta",
   "origem": "fixa: ERRADA DE PROPÓSITO (destaca só 'turned'), para mostrar a recusa do motor",
   "texto": "Anki Card\nSource Context: Maré baixa - T1E4\n\nFront: He *turned* down the job without reading the offer.\n\nBack: turn – /tɜːrn/\n\nPronunciation: rí târnd DÁUN dâ djób\n\nLiteral: Ele virou para baixo o emprego sem ler a oferta.\n\nNatural: Ele recusou o emprego sem nem ler a proposta.\n\nGist: Ele diz não ao emprego.\n\nAlignment:\n1 | He | Ele\n2 | turned | virou",
   "tokens_de_saida": 104,
   "aceita_pelo_motor": false,
   "letra": "b2d5191e76e2e5c1680199cc4031d18e8dda911879322cf0961af4680f608b7e"
  }
 ],
 "instrucao_enxuta": "You write Anki flashcards for a BEGINNER learner of English whose native language is Brazilian\nPortuguese. Match the tone of the source given in [Contexto].\n\nInput: keyword 1 | keyword 2 | ... : full phrase [Contexto: Fonte - Título - Detalhe]\n\nWrite one complete card for EACH keyword before the colon.\n\nTARGET\n- The card is about the exact keyword string given, and nothing else. Never pick another word.\n- A keyword can be one word or a multi-word expression (usually out to, turn down). Treat it as ONE\n  unit: never reduce it to its first word or to a word inside it.\n- Front: wrap the whole target in asterisks, as one span (*exerts himself*, not exerts *himself*).\n  Highlight nothing else.\n- Back: the whole target, then a dash and the IPA of the whole target.\n  Example: Back: usually out to – /ˈjuː.ʒu.ə.li aʊt tuː/\n  No brackets, parentheses or quotation marks around the keyword.\n- Inflected target: when the keyword is in the base form (turn down) and the phrase has it inflected\n  (She turned down the offer), keep the phrase as mined and highlight the form it has (*turned down*).\n  Never rewrite the phrase to the base form, and never add a Target: line.\n\nFRONT PHRASE\n- Keyword 1: the EXACT full phrase provided. Do not change a single word.\n- Keyword 2 onwards: never repeat the original phrase. Create a new, short, natural phrase with the\n  keyword, in the scene of [Contexto], simple enough for a beginner.\n\nLANGUAGE\n- Front and the Back headword stay in English.\n- Pronunciation, Literal, Natural and Gist are in Brazilian Portuguese. Never explain in English.\n\nLINES\n- Pronunciation: a respelling of the WHOLE Front phrase with Portuguese letters and syllables a\n  Brazilian can sound out at once (\"guêiv âp\" for \"gave up\"). Stressed syllable in capitals. No IPA.\n- Literal: the Front phrase in Portuguese chunk by chunk, keeping the English word order and grammar\n  even when it sounds unnatural. Do not smooth it out.\n- Natural: how a Brazilian would actually say it. Series and movies may be colloquial; books and\n  technical sources stay precise.\n- Gist: one short sentence in Portuguese about the situation. Base it on [Contexto] when there is\n  one; otherwise infer a plausible situation without inventing lore.\n\nALIGNMENT (the colors of the card)\n- Each pair becomes one colored chunk on the Front and the matching chunk on the Literal line.\n- The English chunk is copied verbatim from the Front phrase, without asterisks.\n- The Portuguese chunk is copied verbatim from the Literal line (never from Natural).\n- The full target is always ONE pair. Cover every other chunk the learner needs: usually 2 to 6 pairs.\n- Output only the pairs, with no explanation.\n\nOUTPUT (repeat for each card, exactly these lines, nothing before or after)\n\nAnki Card\nSource Context: [Title from context - Detail]\n\nFront: [English phrase with the target between asterisks]\n\nBack: [Target] – /[IPA]/\n\nPronunciation: [respelling of the whole phrase]\n\nLiteral: [chunk-by-chunk Portuguese, English word order]\n\nNatural: [natural Brazilian Portuguese]\n\nGist: [one short Portuguese sentence]\n\nAlignment:\n1 | [English chunk] | [Literal Portuguese chunk]\n2 | [English chunk] | [Literal Portuguese chunk]\n\nExample, for the input \"gave up : She gave up the search after an hour. [Contexto: Livro - O farol -\ncap. 2]\":\n\nAnki Card\nSource Context: O farol - cap. 2\n\nFront: She *gave up* the search after an hour.\n\nBack: gave up – /ɡeɪv ʌp/\n\nPronunciation: xi guêiv ÂP dâ SÂRTCH éf-târ ân ÁU-âr\n\nLiteral: Ela deu acima a busca depois de uma hora.\n\nNatural: Ela desistiu da busca depois de uma hora.\n\nGist: No capítulo 2 de O farol, ela para de procurar depois de uma hora sem achar nada.\n\nAlignment:\n1 | She | Ela\n2 | gave up | deu acima\n3 | the search | a busca\n4 | after an hour | depois de uma hora\n\nRULES THAT ARE NEVER BROKEN\n- The explanation lines are in Brazilian Portuguese.\n- Only the target is highlighted, and all of its words, as one unit.\n- The Back headword has precise IPA.\n- The Alignment section is always there, with the Portuguese chunks copied from the Literal line.\n- No Image line and no image search queries: the photo is chosen in another step.\n"
};
