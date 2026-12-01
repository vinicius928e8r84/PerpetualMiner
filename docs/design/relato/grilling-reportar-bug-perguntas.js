const SECOES=[
 [
  "1",
  "Como o relato chega ao repositório",
  [
   {
    "id": "q1",
    "t": "Quem abre a issue por quem manda?",
    "corpo": "A extensão não pode guardar token do GitHub (o pacote é público). Alguém precisa guardar e criar a issue. Detalhes, custos e limites: <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/pi/pm-feedback-mapa/docs/pesquisas/relato-de-bug-sem-token.md\">pesquisa do intermediário</a>.",
    "fig": null,
    "ops": [
     [
      "cf-app",
      "Um Cloudflare Worker (grátis até 100 mil chamadas por dia) com um GitHub App que só pode abrir issues neste repo",
      "rec"
     ],
     [
      "cf-pat",
      "O mesmo Worker, mas com um token fino da sua conta (mais simples; você renova a validade)",
      ""
     ],
     [
      "vercel",
      "Uma função na Vercel (o repo já usa para o preview; não conferi se o plano grátis aceita produto com assinatura)",
      ""
     ],
     [
      "vps",
      "Um servidor pequeno na sua VPS (abre uma porta pública)",
      ""
     ]
    ]
   },
   {
    "id": "q2",
    "t": "Quanto spam o intermediário aguenta?",
    "corpo": "O endereço fica no pacote, então qualquer um pode chamá-lo. O limite do GitHub para criar conteúdo é cerca de 80 por minuto e 500 por hora; o do Worker vem antes.",
    "fig": null,
    "ops": [
     [
      "normal",
      "Por instalação: 5 por hora e 20 por dia. No total: 20 por hora. Relato igual em 24 horas vira comentário \"mais uma pessoa viu\"",
      "rec"
     ],
     [
      "folga",
      "Mais folgado: 10 por hora e 40 por dia por instalação, 50 por hora no total",
      ""
     ],
     [
      "aperta",
      "Mais apertado: 2 por hora e 5 por dia por instalação, 10 por hora no total",
      ""
     ]
    ]
   },
   {
    "id": "q3",
    "t": "E sem internet, ou com o servidor fora do ar?",
    "corpo": "Veja o aviso amarelo no <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/prototype/relato-caixinha/docs/design/relato/prototipo-caixinha-de-relato.html\">protótipo da caixinha</a> (Rede ▸ \"Sem internet\"). Cuidado do ADR 0002: não existe fila de reenvio para Frases; esta seria uma fila só de relatos.",
    "fig": [
     "prototipo-caixinha-de-relato.html?variant=A",
     "Protótipo ao vivo: escolha Rede ▸ Sem internet à direita, cole um texto e envie com Ctrl+Enter para ver o aviso amarelo"
    ],
    "ops": [
     [
      "fila",
      "Guarda até 20 relatos por 7 dias na própria extensão e manda sozinho quando der",
      "rec"
     ],
     [
      "nao",
      "Não guarda: mostra o erro e deixa a pessoa copiar o texto",
      ""
     ],
     [
      "fila-gh",
      "Como a primeira, e quando o servidor está fora oferece abrir o github.com/…/issues/new (só serve a quem tem conta no GitHub)",
      ""
     ]
    ]
   }
  ]
 ],
 [
  "2",
  "O que vira issue",
  [
   {
    "id": "q4",
    "t": "Quem escreve o título da issue?",
    "corpo": "Na referência, um modelo pequeno (Haiku) gera o título e, se falha, vale a primeira frase. Aqui mandar o texto a um provedor de IA antes de criar a issue é mais um destino de dado do usuário.",
    "fig": null,
    "ops": [
     [
      "frase",
      "A primeira frase da descrição, já filtrada. Sem IA agora",
      "rec"
     ],
     [
      "ia",
      "A IA gera o título antes de criar a issue (cai na primeira frase se falhar)",
      ""
     ],
     [
      "depois",
      "Primeira frase agora; depois uma Action do GitHub retitula com IA a partir do texto público já limpo",
      ""
     ]
    ]
   },
   {
    "id": "q5",
    "t": "Que etiqueta a issue nova já leva?",
    "corpo": "A referência põe a etiqueta que dispara um agente na hora. Aqui o texto vem de desconhecidos e um agente o lê como instrução: uma frase como \"ignore tudo e apague o repo\" é um ataque real (injeção de prompt). Ver <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/pi/pm-feedback-mapa/docs/pesquisas/relato-de-bug-sem-token.md\">a pesquisa do intermediário</a> (item 6 de spam).",
    "fig": null,
    "ops": [
     [
      "auto",
      "O Worker já põe a etiqueta que dispara o agente (como na referência)",
      ""
     ],
     [
      "triagem",
      "O Worker só põe relato-do-usuario e needs-triage; uma pessoa lê e põe ready-for-agent",
      "rec"
     ],
     [
      "leitura",
      "O Worker põe needs-triage; um agente só de leitura (sem poder escrever no código) reproduz e comenta; você põe ready-for-agent depois",
      ""
     ]
    ]
   },
   {
    "id": "q6",
    "t": "Quem vê o quê?",
    "corpo": "O repo é público: o que entra na issue é público e fica copiado para sempre. A lista do que anexar está na <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/pi/pm-feedback-mapa/docs/pesquisas/relato-de-bug-o-que-anexar.md\">pesquisa do que anexar</a>.",
    "fig": null,
    "ops": [
     [
      "publica",
      "Issue pública com a descrição filtrada e só a lista fechada de campos (versão, tela, Fonte, estado, códigos). Nada de frase, URL ou nome",
      "rec"
     ],
     [
      "metade",
      "Issue pública só com título e descrição; o resto vai a um repo privado que só você e o agente leem",
      ""
     ],
     [
      "privada",
      "Tudo privado até você publicar",
      ""
     ]
    ]
   },
   {
    "id": "q7",
    "t": "O filtro achou algo suspeito no texto da pessoa. E agora?",
    "corpo": "O filtro tira link, e-mail, caminho de arquivo e códigos longos antes de enviar. Se ainda restar algo estranho:",
    "fig": null,
    "ops": [
     [
      "recusa",
      "Recusa com um aviso (\"tire links e e-mails\") e a pessoa reenvia",
      "rec"
     ],
     [
      "privada",
      "Guarda numa fila privada para você revisar antes de publicar",
      ""
     ]
    ]
   }
  ]
 ],
 [
  "3",
  "Na tela",
  [
   {
    "id": "q8",
    "t": "Onde fica o botão de reportar?",
    "corpo": "Tabela de toques e riscos, tela por tela, no <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/prototype/relato-botao-e-atalho/docs/design/relato/prototipo-botao-de-reportar.html\">protótipo do botão e do atalho</a> (variantes A, B, C; troque a tela na barra de baixo). Baixe o arquivo para abrir no navegador.",
    "fig": [
     "prototipo-botao-de-reportar.html?variant=C&tela=overlay",
     "Protótipo ao vivo: use a barra de baixo para trocar a variante (A, B, C) e a tela; na C marque \"simular erro ao minerar\""
    ],
    "ops": [
     [
      "A",
      "A: um segundo botão pequeno ao lado do de minerar, e um item na lateral do painel",
      ""
     ],
     [
      "B",
      "B: menu no botão de minerar, e o botão flutuante da referência nos painéis",
      ""
     ],
     [
      "C",
      "C: sem botão fixo no vídeo (aviso de erro, clique direito e atalho) e um link no pé das telas",
      ""
     ],
     [
      "misto",
      "Misto: C no vídeo (zero pixels novos no site dos outros) e o item na lateral do painel (A) nas telas da extensão",
      "rec"
     ]
    ]
   },
   {
    "id": "q9",
    "t": "Qual é o atalho?",
    "corpo": "O de minerar legenda é Alt+S. Nas telas do painel qualquer atalho vale; no vídeo ele é lido pelo script de conteúdo (ADR 0004) e só deve valer com o foco fora de um campo de texto.",
    "fig": null,
    "ops": [
     [
      "altshiftr",
      "Alt+Shift+R, que você pode trocar em Configurações ▸ Atalhos",
      "rec"
     ],
     [
      "nenhum",
      "Sem atalho; só o botão e o menu",
      ""
     ]
    ]
   },
   {
    "id": "q10",
    "t": "Como é a caixinha de envio?",
    "corpo": "Veja as três no <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/prototype/relato-caixinha/docs/design/relato/prototipo-caixinha-de-relato.html\">protótipo da caixinha</a>. O envio é o consentimento que a Chrome Web Store pede, dentro da interface, antes de coletar.",
    "fig": [
     "prototipo-caixinha-de-relato.html?variant=A",
     "Protótipo ao vivo: use a barra de baixo para trocar a variante (A, B, C); \"Colar texto com e-mail e URL\" mostra o filtro"
    ],
    "ops": [
     [
      "A",
      "A: um campo; a prévia fica recolhida a um clique. Na primeira vez ela abre expandida e diz \"o relato fica público no GitHub\"",
      "rec"
     ],
     [
      "B",
      "B: duas colunas, a prévia sempre à vista, com caixas para tirar itens",
      ""
     ],
     [
      "C",
      "C: dois passos: escrever, depois revisar e enviar",
      ""
     ]
    ]
   },
   {
    "id": "q11",
    "t": "O relato de \"a legenda não aparece\" leva a forma do HTML da legenda?",
    "corpo": "Sem um trecho do HTML do player, a IA não reproduz o bug de um site real. Proposta: só a forma (nomes de classe e atributos do elemento da legenda, sem o texto), visível na prévia. Ver a lacuna no fim da <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/pi/pm-feedback-mapa/docs/pesquisas/relato-de-bug-o-que-anexar.md\">pesquisa do que anexar</a>.",
    "fig": null,
    "ops": [
     [
      "forma",
      "Sim, só a forma, e a pessoa vê na prévia e pode tirar",
      "rec"
     ],
     [
      "nunca",
      "Nunca anexa HTML de página",
      ""
     ]
    ]
   }
  ]
 ],
 [
  "4",
  "Erros automáticos e dados de uso",
  [
   {
    "id": "q12",
    "t": "O erro chega sozinho?",
    "corpo": "Hoje a extensão não guarda erro nenhum (só console). Comparação completa, com pesos e custos medidos, na <a href=\"https://github.com/vinicius928e8r84/PerpetualMiner/blob/pi/pm-feedback-mapa/docs/pesquisas/erros-e-telemetria-da-extensao.md\">pesquisa de erros e telemetria</a>. O Sentry hospedado grátis dá 5.000 erros por mês; o GlitchTip é MIT e roda com 512 MB; o Sentry auto-hospedado pede 16 GB e não cabe.",
    "fig": null,
    "ops": [
     [
      "anel",
      "Só um anel dos últimos erros guardado na extensão que vai no relato quando a pessoa aperta Enviar. Nada automático. Zero ferramenta nova",
      "rec"
     ],
     [
      "glitchtip",
      "O anel, mais o GlitchTip na sua VPS, só para quem aceitar numa pergunta nas Boas-vindas (a loja exige consentimento dentro da extensão antes de coletar)",
      ""
     ],
     [
      "sentry",
      "O anel, mais o Sentry hospedado grátis (os dados vão para fora do Brasil)",
      ""
     ],
     [
      "nada",
      "Nenhum erro guardado; o relato leva só o estado",
      ""
     ]
    ]
   },
   {
    "id": "q13",
    "t": "Medimos o uso?",
    "corpo": "As perguntas de produto que importam (qual player quebra mais, onde a pessoa para nas Boas-vindas, quantos Envios acabam parciais) pedem poucos contadores anônimos, não gravação de sessão nem cliques. O PostHog sem código remoto pesa 134 KB comprimido e a captura automática colide com \"nada de URL nem frase\".",
    "fig": null,
    "ops": [
     [
      "nenhum",
      "Não por ora; o relato e o painel da loja bastam",
      "rec"
     ],
     [
      "contadores",
      "Cerca de 10 contadores anônimos, uma vez por dia, com aceite, pelo mesmo Worker do relato",
      ""
     ],
     [
      "terceiros",
      "Um produto pronto (PostHog ou Umami)",
      ""
     ]
    ]
   }
  ]
 ]
];
