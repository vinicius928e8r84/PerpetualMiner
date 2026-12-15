# Reuso de imagens por sentido entre pessoas (banco compartilhado)

Pesquisa da #1139, parte do mapa #1035. Custo: US$ 0 (só dados públicos, nenhuma API paga, nenhum dado do dono, nenhuma máquina do dono). Os scripts estão na branch `prototype/reuso-de-imagens` (`prototipos/reuso-de-imagens/`, com o `LEIA-ME.md` para refazer).

## Resposta curta

1. **O banco por Termo e sentido chega perto de 95–99%, mas só com volume.** Com o banco começando vazio, a taxa de acerto no período todo e, entre parênteses, nos últimos 30% do período (o regime estável):

   | Cartões no banco | Pessoas × 120 Cartões | Inglês | Russo |
   |---|---|---|---|
   | 12 mil | 100 | 34% (42%) | 47% (61%) |
   | 120 mil | 1.000 | 68% (79%) | 77% (86%) |
   | 1,2 milhão | 10.000 | 92% (97%) | 93% (96,5%) |
   | 12 milhões | 100.000 | 99% (99,9%) | 99% (99,8%) |

   Com 120 mil Cartões ele ainda está em 68–77% (79–86% no regime estável); a média passa de 90% perto de 1 milhão de Cartões, e o regime estável passa de 95% a partir daí. Os 99% só aparecem na casa de 10 milhões de Cartões, e esse último número é o mais otimista da pesquisa (ver "O que esta simulação não prova").
2. **A classe da palavra quase não importa; o que importa é a cauda.** Concreto, abstrato e expressão ficam dentro de uns 3 pontos uns dos outros ([tabela 1](reuso-de-imagens/reuso-por-idioma-e-classe.md)). Em russo, a classe pior é a das palavras que nem estão no dicionário (nomes, gírias, erros, formas não reconhecidas): 70% com 1,2 milhão de Cartões.
3. **Separar por sentido é obrigatório, e custa pouco.** Com a chave só no Termo, **67% (inglês) e 33% (russo) dos acertos mostrariam a imagem de outro sentido.** Pôr a classe gramatical na chave quase não corrige (59% e 32%). Separar por sentido faz sumir 25% do reuso com 1.000 pessoas em inglês, 5,5% com 10.000 e 0,7% com 100.000.
4. **O banco aquecido só ajuda no começo.** Encher de antemão o Iniciante (5.332 entradas em inglês, 1.851 em russo) sobe o acerto de 24% para 42% com 100 pessoas, mas com 10.000 pessoas a diferença é de 0,4 ponto: quem chega primeiro paga a entrada de qualquer jeito.
5. **O custo fixo é pequeno com a imagem barata e pesa com a de hoje:** encher o Iniciante custa **US$ 28 (inglês) e US$ 10 (russo) com a imagem barata, e US$ 307 e US$ 106 com a imagem de hoje, se tudo for gerado** (um terço disso se 2 em cada 3 entradas saírem de foto). Dividido por 1,2 milhão de Cartões dá US$ 0,000023 (inglês) e US$ 0,000008 (russo) por Cartão com a imagem barata, dentro da meta (US$ 0,000062); com a imagem de hoje dá US$ 0,00026 e US$ 0,000089, que **estoura a meta** por si só em inglês.
6. **O banco sozinho não fecha 1.000x.** Para o Cartão custar 1/1000 dos US$ 0,062 de hoje, o banco precisa atender **99,6% a 99,94% com a imagem de hoje e 97,4% a 99,4% com a barata** (depende de quanto das faltas gera imagem), e isso supondo o texto do plano Fable (`qwen3.7-flash`, que **não passou na régua**). Com o `gpt-6-luna` enxuta, o texto sozinho já custa US$ 0,000112 e o teto do Cartão é **510x**, com banco perfeito. Com 97% a 99% de acerto o banco leva o Cartão a 90x–200x com a imagem de hoje e a 350x–440x com a barata (texto `gpt-6-luna`, uma falta em três gerando); o 1.000x depende do texto.

## O que foi simulado

Pessoas sintéticas, em ordem de tempo, minerando Termos de legendas públicas, contra um banco que guarda a imagem por **(Idioma, Termo, sentido)**. Cada Cartão é um acerto (o banco já tem a imagem daquele sentido: sem juiz e sem imagem) ou uma falta (alguém paga juiz e, às vezes, imagem, e a entrada fica no banco). Foram simulados três bancos ao mesmo tempo, sobre os mesmos Cartões: chave só no Termo, Termo + classe gramatical, Termo + sentido; cada um começando vazio (**frio**) e pré-preenchido (**aquecido**).

- **Palavras que a pessoa minera:** legendas de filmes e séries (OpenSubtitles 2018 pelo OPUS), os primeiros 150 MB comprimidos de cada Idioma: 3,5 milhões de frases em inglês e 3,3 milhões em russo, em 8.000 trechos de 600 linhas ("episódios"). Cada pessoa assiste a 5 trechos (a popularidade dos trechos segue uma lei de potência, expoente 0,8), minera 2 Cartões por dia, 120 Cartões no total, e entra espalhada por 60 dias. Ela só minera o que não conhece: o corte é por posição na lista de frequência (FrequencyWords, a mesma lista do Iniciante do produto): Iniciante conhece até as 100–500 mais comuns, Intermediário 1.000–3.000, Avançado 3.000–8.000; mistura 40% / 40% / 20%. O Iniciante só minera palavras da lista do Iniciante (as 1.500 primeiras do produto). Intermediário e Avançado mineram uma expressão (locução, verbo frasal, provérbio) em 10% das frases que têm uma.
- **Sentidos:** a lista de sentidos de cada Termo vem do Wiktionary (extraído pelo kaikki.org), sem as formas flexionadas, sentidos obsoletos e raros. **A frequência de cada sentido** vem do SemCor (texto em inglês com o sentido marcado à mão pelo WordNet, 224.716 usos): o sentido mais comum de uma palavra com 2 sentidos leva 77% dos usos; com 5, 53%; com 12, 29%. Essa forma foi medida em inglês e aplicada também ao russo.
- **Classe:** concreto ou abstrato pelo campo semântico do primeiro sentido no WordNet (em russo, pela glosa em inglês do Wiktionary); expressão é a classe de tudo o que tem mais de uma palavra. Conferi no conjunto da #1036: 37 de 40 acertos (erros: `bruise`, `to knead`, `чинить`).
- **Cauda:** as palavras que não estão nem nas 50 mil da lista nem no dicionário (nomes próprios, gíria, erros, formas que o lematizador russo não reconheceu) e aparecem 3 vezes ou mais. Contam como sentido único. Cada tabela sai **com** e **sem** a cauda, porque ela pesa muito no russo.
- **O que é "acerto":** o Cartão foi servido pelo banco sem pagar juiz nem imagem. A taxa é por Cartão.

Cada tabela vem de uma semente só, mas três sementes diferentes com 10.000 pessoas dão a mesma taxa até a primeira casa decimal (o acaso quase não mexe com esse volume); o que mexe é a hipótese, e para isso há a [tabela de sensibilidade](reuso-de-imagens/teste-da-1036-e-sensibilidade.md).

## Onde estão as tabelas

- [Reuso por Idioma e classe](reuso-de-imagens/reuso-por-idioma-e-classe.md), frio e aquecido, e conforme o volume ([tabela 1](reuso-de-imagens/reuso-por-idioma-e-classe.md)).
- [Colisão de sentido](reuso-de-imagens/colisao-de-sentido.md): quanto reuso some ao separar por sentido.
- [Custo fixo e quanto o banco precisa atender](reuso-de-imagens/custo-fixo-e-meta.md): encher o Iniciante, dividido por quantos Cartões, e o H mínimo para 1.000x, 500x, 300x e 100x com a imagem de hoje e com a barata.
- [O conjunto de teste da #1036 e a sensibilidade](reuso-de-imagens/teste-da-1036-e-sensibilidade.md).

## O que esta simulação não prova

- **Legenda de filme é uma das Fontes, não todas.** O produto também mina de páginas web, PDF e livros (glossário, Fonte). A legenda é fala, de vocabulário comum e finito; a página e o livro têm mais palavras raras e nomes. O banco de 12 milhões de Cartões chega a 99% em parte porque as legendas que usei têm um vocabulário finito (147 mil entradas em inglês ao fim). **O reuso de verdade para web e livro pode ser menor que o simulado.** Só uso real mede.
- **Pessoas sintéticas.** Escolher a palavra a minerar ao acaso entre as que a pessoa não conhece, sem preferência por temas, sem repetir a leitura da mesma página, é uma simplificação. Pessoas reais lendo as mesmas páginas e as mesmas listas de vocabulário reusam mais; pessoas lendo coisas únicas, menos.
- **A distribuição dos sentidos no russo** é a do inglês (SemCor). **Os sentidos do Wiktionary** são mais finos que os que pedem uma imagem diferente, o que faz a colisão em inglês parecer maior do que é; não medi quantos sentidos um juiz considera iguais.
- **A cauda** em russo inclui formas que o lematizador não reconheceu; o 70% do russo é um piso.
- **O custo do Cartão** usa preços e peças medidos pelos planos Fable e Astra e pelas #1043, #1044 e #1045, não medidos de novo aqui. Nenhuma API paga foi chamada.
- **Quanto da falta gera imagem (g)** é o 1/3 do plano Fable, não medido: depende da pesquisa da busca de foto (item "quando gerar em vez de buscar", da #1043), que ainda não publicou o resultado quando esta pesquisa foi feita. A tabela mostra g = 1/3, 10% e 5%.
- **Volume real:** não sei quantas pessoas e Cartões por pessoa o produto terá. Nenhuma conta aqui depende dos números do dono.

## Se o reuso real só se mede com uso real

A simulação fecha 95% no regime estável com 1 milhão de Cartões por Idioma. Para saber se uma pessoa de verdade reusaria tanto, o único dado que serve é **a lista de (Idioma, Termo, sentido) de cada Cartão do Histórico e dos Envios do dono**, sem a Frase. O que sairia da máquina: só o Idioma, o Termo e o dia, nunca a Frase nem o Contexto. O ADR 0002 diz que só Frases sobem à Nuvem, então mandar esses campos seria um dado a mais: é decisão do dono, e esta pesquisa **não usou nenhum dado dele**. (Medir de fato nem precisa subir nada: um script na máquina dele conta quantos Termos e sentidos se repetem e entrega só os totais.)

## Fontes

Todas públicas: FrequencyWords (Hermit Dave, OpenSubtitles 2018, CC BY-SA 4.0); legendas OPUS OpenSubtitles v2018 (monolíngue); Wiktionary extraído pelo kaikki.org (CC BY-SA 4.0 / GFDL); WordNet 3.0 e SemCor (pelo NLTK); o conjunto de teste da #1036 (`research/custo-medido`). Os planos de custo: `research/plano-1000x-fable` e `research/plano-1000x-astra`; os preços do texto: a #1045.
