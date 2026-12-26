# Páginas de entrada para a busca

Páginas para quem procura no Google uma dor que o PerpetualMiner resolve hoje. Nenhuma está publicada. Cada página é um HTML único, que abre do disco e não pede nada à rede.

| Página | Para quem procura |
|---|---|
| [cartoes-anki-youtube.html](paginas/cartoes-anki-youtube.html) | Cartões do Anki a partir de vídeos do YouTube |
| [anki-cards-from-youtube.html](paginas/anki-cards-from-youtube.html) | A mesma dor, em inglês, com foco em quem estuda russo |
| [anki-russo.html](paginas/anki-russo.html) | Um baralho de russo com explicação em português |
| [palavras-de-livro-no-anki.html](paginas/palavras-de-livro-no-anki.html) | Palavras de um livro de papel |

As próximas estão em [PROXIMAS.md](PROXIMAS.md).

## Fazer ou mudar uma página

1. Crie ou edite uma ficha em `fichas/`. O nome do arquivo vira o endereço da página.
2. Rode `node divulgacao/busca/gerar.mjs`.
3. Rode `node divulgacao/busca/conferir.mjs`. Ele diz o que está errado e em qual página.

Nos textos da ficha: `**negrito**`, `__sublinhado__`, `[[palavra do cartão]]`, um atalho entre crases e `[texto](endereço)`. Os blocos que uma seção aceita estão em `DESENHOS`, no arquivo `blocos.mjs`.

## O que a conferência garante

- Título de 30 a 60 letras e descrição de 110 a 155.
- Um h1, um botão, o passo a passo, o que o app não faz e ao menos três perguntas.
- As perguntas dos dados estruturados são as mesmas da tela.
- Nenhum arquivo de fora e menos de 20.000 bytes por página.
- No máximo 15% de texto repetido entre duas páginas.
- Cada promessa em `provas` ainda está no arquivo que a prova. Se o produto mudar, a conferência falha e diz qual frase rever.

Os limites de título, descrição e repetição são escolhas nossas. O Google não publica um número para eles. Ele [corta a descrição conforme a tela](https://developers.google.com/search/docs/appearance/snippet) e [pune páginas quase iguais feitas só para a busca](https://developers.google.com/search/docs/essentials/spam-policies).

## Antes de publicar

- O endereço das páginas em `site.json`, `https://perpetualminer.com/guias/`, é uma proposta e ainda não existe. Trocar ali muda todas.
- O botão leva ao guia de instalação no GitHub, porque a extensão ainda não está na loja do Chrome. Quando estiver, troque `botao.destino` em `site.json` e reveja nas fichas a nota do botão e o passo da instalação.
