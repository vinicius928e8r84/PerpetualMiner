# Formato do código: montar o Cartão por código (#1147)

Protótipo descartável (branch `prototype/formato-codigo-1147`, sem PR), sobre o harness do benchmark do texto (`prototipos/benchmark-texto`) e as 60 Frases da #1036 (conjunto v2). Texto: gpt-6-luna com a instrução enxuta, como decidido na #1045.

## A pergunta

Montar por código o que é cópia e formato (cabeçalho, Front, rótulos, alinhamento numerado, linha Literal) e pedir ao modelo só a saída curta (IPA, Pronunciation, Natural, Gist e os pedaços) baixa o custo sem perder campo e com menos recusas? E a instrução em russo acima do mínimo do cache (1.024 tokens) baixa o russo?

## Veredito

**A montagem por código não passa como foi feita.** Baixa o custo, mas pouco, perde campo (o Literal) e não reduz recusas.

- Custo cobrado das 60 Frases: US$ 0,0074 sem montagem; US$ 0,0083 com a instrução v1 da montagem (+13%); US$ 0,0057 com a v2 em inglês (-22%). Dá cerca de US$ 0,00003 a menos por Cartão.
- A v1 **custou mais** em inglês (US$ 0,0058 contra US$ 0,0043) porque a instrução encolheu para 895 tokens, abaixo do mínimo do cache (1.024): o inglês sem montagem lê 94% da entrada do cache; a v1 não lê nada. A v2 tem 1.080 tokens e volta a ler o cache (94%).
- Campo perdido: na v1, 13 dos 36 Cartões em inglês trouxeram Natural ou Pronunciation só do Termo (a conferência por código pegou; o juiz forte confirmou). A v2 corrigiu isso (0 campo trocado). **O Literal continua pior com a montagem**: ele sai da junção dos pedaços em português e o modelo traduz os pedaços de forma natural, então o Literal repete o Natural (Astra v1 em inglês: sem montagem melhor em 15 Cartões, com montagem em 1; Fable v2: 7 contra 0 em 9 pares).
- Recusas na 1ª tentativa: 3 sem montagem, 3 com a v1, 5 com a v2 (e 1 Cartão em inglês ficou sem resultado depois da repetição). Não baixa recusa.
- Ganho real da montagem: o Front sai cópia exata da Frase. No russo, o modelo trocou ё por е no Front de 7 dos 24 Cartões sem montagem (o juiz conta como erro de idioma); com montagem, 0.

## Cache no russo

Instrução em russo acima do mínimo (1.224 tokens sem montagem, 1.251 com), 24 Cartões, frio (começo da instrução muda a cada pedido) e quente (uma chamada de aquecimento antes):

- Sem montagem: frio US$ 0,00022 por Cartão, quente US$ 0,00008 (-63%). Contra a instrução enxuta de 599 tokens (sem cache possível), US$ 0,00013: o quente fica 37% abaixo, o frio 73% acima (a escrita no cache custa US$ 0,125 por milhão, mais que os US$ 0,10 da entrada).
- Com montagem: frio US$ 0,00021, quente US$ 0,00006 (-71%); enxuta US$ 0,00010, quente 41% abaixo.
- No quente, 98% da entrada veio do cache nos dois braços.

Resposta: sim, baixa o russo, desde que a instrução se repita antes de o cache expirar (lote em sequência). Isolado, um Cartão em frio sai mais caro que o da instrução enxuta.

## Como foi medido

- Cobrança real: `usage.cost` do OpenRouter, somada em `state/crew/pm-p1147/gasto.txt` (total US$ 0,033 de US$ 2). Os juízes de assinatura não cobram.
- Montagem: `montagem.py` (monta o texto do Cartão; recusa se o pedaço não está na Frase, pula palavra, alvo ausente), instruções em `instrucoes/`.
- Conferência por código (`conferencia.py`): campo presente, pronúncia válida (alfabeto latino, sem IPA, sílaba forte marcada no inglês, cobre a Frase), campo trocado (Front diferente da Frase, Natural curto demais, Alignment fora do Front ou do Literal, texto em outro idioma). O motor (`engine/generate_cards.py`) valida o Cartão montado com as mesmas regras do Cartão escrito inteiro.
- Juiz forte campo a campo (`julgar.py`, rubrica em `instrucoes/juiz_campo_a_campo.txt`): Astra (`openai-codex/gpt-6.3-astra`) em todos os 60 pares e em 7 dos 9 pares da v2; Fable 5.2 em 1 de cada 4 pares (15 da v1, 9 da v2). Cada par é perguntado 2 vezes com os lados trocados e às cegas; um campo só conta se as duas respostas concordam, senão é "instável". Erro grave só conta se aparece nas duas perguntas. Fable e Astra deram o mesmo voto em 74 de 99 campos e foram firmes em lados opostos em 1 campo. Cota semanal Claude: 79% antes, 82% depois (limite 88%).
- Sem voto do dono (decisão de 15/12).

## Limites

- Uma instrução por braço (a v2 foi uma segunda tentativa só em inglês). Não é a melhor instrução possível.
- Astra esgotou a janela de 5 horas da assinatura na v2: 2 dos 9 pares (en-29, en-33) ficaram só com o Fable.
- O experimento de cache usa uma chamada por Cartão (sem repetição), então a recusa da montagem em ru-17 (frio) ficou sem Cartão.
- Muitos campos "instáveis" (Pronunciation e Literal): o juiz forte não concorda consigo mesmo quando os lados trocam.

## Reproduzir

**Os scripts (`*.py`) não estão nesta branch.** O pré-push barrou por saúde do código (limites de complexidade; é protótipo descartável) e só docs, instruções e dados subiram. Os scripts estão no commit 81c8cfe0, guardado em `~/reservas-privadas/formato-codigo-1512.bundle` (na vps): `git fetch ~/reservas-privadas/formato-codigo-1512.bundle prototype/formato-codigo-1147`.

```
python gerar_instrucoes_longas.py        # instruções em russo acima do mínimo
python rodar.py --ligar --parte principal|cache-ru|montada-v2
python julgar.py --juiz gpt-6.3-astra [--versao v2] [--a-cada 4]
python reconferir.py && python resumo.py
```

Dados em `dados/` (`chamadas.jsonl` guarda cada resposta paga; sem chave). Precisa do venv com `tiktoken` e das chaves em `~/.config/benchmarks-pm.env`.

# Tabelas

## Custo, tokens e recusas (60 Frases)

| braço | Cartões | pedidos | tokens entrada | …do cache | tokens saída | cobrado | por Cartão | sem cache (tabela) | recusas na 1ª | sem Cartão no fim | campo ausente | pronúncia inválida | campo trocado |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| sem montagem, en | 36 | 39 | 41,683 | 39,368 | 7,183 | $0.0043 | $0.00012 | $0.0078 | 3 | 0 | 0 | 1 | 1 |
| sem montagem, ru | 24 | 24 | 14,953 | 0 | 3,190 | $0.0031 | $0.00013 | $0.0031 | 0 | 0 | 0 | 1 | 0 |
| sem montagem, total | 60 | 63 | 56,636 | 39,368 | 10,373 | $0.0074 | $0.00012 | $0.0109 | 3 | 0 | 0 | 2 | 1 |
| com montagem, en | 36 | 39 | 36,213 | 0 | 4,370 | $0.0058 | $0.00016 | $0.0058 | 3 | 0 | 0 | 4 | 13 |
| com montagem, ru | 24 | 24 | 13,729 | 0 | 2,182 | $0.0025 | $0.00010 | $0.0025 | 0 | 0 | 0 | 0 | 0 |
| com montagem, total | 60 | 63 | 49,942 | 0 | 6,552 | $0.0083 | $0.00014 | $0.0083 | 3 | 0 | 0 | 4 | 13 |

## Cache no russo (24 Cartões, instrução acima de 1.024 tokens)

| braço | instrução | Cartões | tokens entrada | …lidos do cache | …escritos no cache | tokens saída | cobrado | por Cartão | com problema (código) |
|---|---|---|---|---|---|---|---|---|---|
| inteira | longa_fria | 24 | 30,025 | 0 | 29,953 | 3,174 | $0.0053 | $0.00022 | 2 |
| inteira | longa_quente | 24 | 29,929 | 29,424 | 433 | 3,159 | $0.0019 | $0.00008 | 2 |
| montada | longa_fria | 24 | 30,673 | 0 | 30,601 | 2,284 | $0.0050 | $0.00021 | 1 |
| montada | longa_quente | 24 | 30,577 | 30,072 | 433 | 2,180 | $0.0015 | $0.00006 | 0 |

## Juiz forte, instrução v1 da montagem

### Astra, inglês

**Astra**: 36 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 0 | 30 | 0 | 6 |
| back | 1 | 33 | 0 | 2 |
| pronuncia | 13 | 8 | 3 | 12 |
| literal | 15 | 9 | 1 | 11 |
| natural | 4 | 28 | 1 | 3 |
| gist | 2 | 25 | 3 | 6 |
| alinhamento | 0 | 30 | 1 | 5 |

Cartões com erro grave (nas duas perguntas): sem montagem 11, com montagem 23. Por campo: sem {'pronuncia': 6, 'gist': 4, 'literal': 2, 'alinhamento': 1, 'natural': 1}; com {'gist': 6, 'literal': 9, 'natural': 4, 'pronuncia': 11, 'back': 1}.

### Astra, russo

**Astra**: 24 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 0 | 17 | 7 | 0 |
| pronuncia | 10 | 2 | 6 | 6 |
| literal | 8 | 8 | 2 | 6 |
| natural | 1 | 19 | 1 | 3 |
| gist | 2 | 14 | 2 | 6 |
| alinhamento | 1 | 18 | 0 | 5 |

Cartões com erro grave (nas duas perguntas): sem montagem 20, com montagem 16. Por campo: sem {'pronuncia': 11, 'front': 7, 'gist': 8, 'natural': 2}; com {'gist': 8, 'pronuncia': 14, 'literal': 4}.

### Fable (1 de cada 4 pares)

**Fable**: 15 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 0 | 12 | 3 | 0 |
| back | 0 | 9 | 0 | 0 |
| pronuncia | 12 | 1 | 2 | 0 |
| literal | 8 | 5 | 0 | 2 |
| natural | 5 | 10 | 0 | 0 |
| gist | 1 | 13 | 1 | 0 |
| alinhamento | 5 | 7 | 2 | 1 |

Cartões com erro grave (nas duas perguntas): sem montagem 3, com montagem 8. Por campo: sem {'pronuncia': 3}; com {'natural': 3, 'pronuncia': 7}.

Fable e Astra: mesmo voto em 74 de 99 campos dos pares que os dois julgaram (73 firmes nos dois); lados opostos e firmes em 1.

## Juiz forte, instrução v2 da montagem (inglês), Astra

**Astra**: 7 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 1 | 5 | 0 | 1 |
| back | 1 | 6 | 0 | 0 |
| pronuncia | 2 | 3 | 0 | 2 |
| literal | 1 | 0 | 0 | 6 |
| natural | 0 | 6 | 0 | 1 |
| gist | 1 | 6 | 0 | 0 |
| alinhamento | 0 | 6 | 1 | 0 |

Cartões com erro grave (nas duas perguntas): sem montagem 1, com montagem 3. Por campo: sem {'alinhamento': 1}; com {'front': 1, 'pronuncia': 2, 'back': 1}.

## Juiz forte, instrução v2 da montagem (inglês), Fable

**Fable**: 9 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 1 | 8 | 0 | 0 |
| back | 1 | 8 | 0 | 0 |
| pronuncia | 0 | 5 | 1 | 3 |
| literal | 7 | 1 | 0 | 1 |
| natural | 0 | 8 | 0 | 1 |
| gist | 1 | 7 | 0 | 1 |
| alinhamento | 2 | 5 | 1 | 1 |

Cartões com erro grave (nas duas perguntas): sem montagem 2, com montagem 2. Por campo: sem {'pronuncia': 2}; com {'pronuncia': 1, 'back': 1}.

Fable e Astra (v2): mesmo voto em 31 de 49 campos (30 firmes nos dois); lados opostos e firmes em 0.

## Instrução v2 da montagem em inglês (36 Frases)

| braço (inglês) | Cartões | pedidos | tokens entrada | …do cache | tokens saída | cobrado | por Cartão | sem cache (tabela) | recusas na 1ª | sem Cartão no fim | campo ausente | pronúncia inválida | campo trocado |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| sem montagem | 36 | 39 | 41,683 | 39,368 | 7,183 | $0.0043 | $0.00012 | $0.0078 | 3 | 0 | 0 | 1 | 1 |
| com montagem v1 | 36 | 39 | 36,213 | 0 | 4,370 | $0.0058 | $0.00016 | $0.0058 | 3 | 0 | 0 | 4 | 13 |
| com montagem v2 | 36 | 41 | 45,885 | 43,320 | 5,058 | $0.0033 | $0.00009 | $0.0071 | 5 | 1 | 0 | 2 | 0 |
