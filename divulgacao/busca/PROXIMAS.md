# As próximas 15 páginas

Em ordem de valor. **A ordem é palpite**: não temos o volume de buscas de nenhum termo.

**O que é medido:** quantas sugestões o Google completa para o termo, de 0 a 10, na consulta pública de 25/12/2026. Isso mostra que as pessoas digitam algo parecido. Não mostra quantas são. 10 é o máximo que ele devolve.

**O que é palpite:** a coluna “Por que nesta posição”.

| # | Página | Idioma | Medido: termo e sugestões | Por que nesta posição (palpite) | O que prova que o app faz |
|---|---|---|---|---|---|
| 1 | Anki para inglês: um baralho com as frases que você encontra | pt | “anki inglês”: 10 | É o maior público do app | `engine/estilos.json` |
| 2 | Anki com ChatGPT: criar cartões com o plano que você já paga | pt | “anki chatgpt”: 10 | Quem procura já aceita IA e pode já ter o plano | `lib/voz/catalogo-configuracoes.js` |
| 3 | Russian Anki cards with audio, from your own sentences | en | “russian anki”: 10, uma delas “russian anki deck with audio” | Busca muito próxima do que o app faz; perde valor porque a tela é em português | `engine/prompts/ru_intermediario.txt` |
| 4 | Como colocar áudio nos cartões do Anki | pt | “como colocar áudio no anki”: 9 | Dor clara; a página precisa ensinar também o jeito manual | `complemento/configuracao.py` |
| 5 | Phrasal verbs no Anki sem decorar lista | pt | “anki phrasal verbs”: 9 | O exemplo do próprio motor é “gave up” | `engine/estilos.json` |
| 6 | Sentence mining: o que é e como começar em inglês | pt | “sentence mining”: 10, quase todas em inglês | Explica a ideia do app; o público brasileiro do termo pode ser pequeno | `glossary.md` |
| 7 | Como estudar russo sozinho com frases curtas | pt | “aprender russo com”: 10; “como aprender russo sozinho”: 4 | Muita gente, mas ainda longe de querer o Anki | `engine/prompts/ru_iniciante.txt` |
| 8 | Frases em inglês para o Anki: como escolher as suas | pt | “frases em inglês para anki”: 4 | Quem busca quer lista pronta; a página oferece outro caminho | `lib/voz/catalogo-envio.js` |
| 9 | Do PDF ao Anki: guardar frases enquanto lê | pt | “anki pdf”: 10, quase todas sobre converter o arquivo inteiro | O app só pega a frase selecionada; testar antes no leitor de PDF do Chrome | `background.js` |
| 10 | Aprender inglês com a Netflix e levar as falas ao Anki | pt | “aprender inglês com netflix”: 2; “anki netflix”: 10, quase todas de um anime | O uso é forte, a busca é fraca | `lib/legenda-da-pagina.js` |
| 11 | Imagem nos cartões do Anki sem procurar uma por uma | pt | “anki imagem”: 5, parte sobre outro recurso | Dor real, mas misturada com outras buscas | `engine/image_real_first.py` |
| 12 | Anki cards from a paper book | en | “anki from book”: 6, quase todas de outro assunto | Leva a página do livro a mais gente; [pergunta parecida sobre e-book](https://languagelearning.stackexchange.com/questions/4985/automatically-create-a-list-of-new-vocabulary-from-an-ebook), com 936 visualizações | `bookreader/leitura-do-gemini.js` |
| 13 | Aprender inglês lendo livros: o que anotar e o que deixar passar | pt | “aprender inglês lendo livros”: 4 | Público largo, mais longe da instalação | `bookreader/bookreader.js` |
| 14 | Ditado no Anki: treinar o ouvido com frases | pt | não medido | O app já tem essa frente, e poucos a conhecem | `complemento/tipo_de_nota.py` |
| 15 | Só cartões com uma palavra nova: como filtrar | pt | não medido | É o que mais diferencia o app, mas ninguém digita assim | `lib/mineracao-automatica.js` |

## Páginas que não devemos fazer agora

- **Kindle e Anki** (“anki kindle”: 10 sugestões). O app não se conecta ao Kindle nem importa os destaques dele.
- **Alfabeto russo no Anki** (1 sugestão). O app não ensina letras.
- **A mesma página para espanhol, francês ou japonês.** O app só atende inglês e russo.

## Como trocar palpite por medida

Depois que as páginas estiverem no ar, o Google Search Console mostra, de graça, por quais buscas cada uma apareceu e quantos cliques teve. Com isso a ordem desta lista deixa de ser palpite.
