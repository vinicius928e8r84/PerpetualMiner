# Peças de divulgação

Você escreve a ficha de uma função do PerpetualMiner. O comando devolve um post para o X, um roteiro de Short e uma página curta. Nada é publicado e nenhuma IA é chamada.

```bash
node divulgacao/pecas/gerar.js
```

Depois abra [`prontas/index.html`](prontas/index.html) no navegador: as peças aparecem lado a lado, cada uma com o lugar dela e um botão. O do post abre o X com o texto escrito, o do roteiro copia, e o da página copia o “sim” para ela ir ao ar.

| Comando | O que faz |
|---|---|
| `node divulgacao/pecas/gerar.js` | Refaz as peças de todas as fichas e o índice |
| `node divulgacao/pecas/gerar.js divulgacao/pecas/fichas/legenda.json` | Refaz só as três peças dessa ficha e o índice |
| `node divulgacao/pecas/gerar.js --pagina-unica pecas.html` | Grava o índice com as páginas dentro, num arquivo só, para mandar a alguém |
| `node divulgacao/pecas/gerar.js --conferir` | Não grava. Avisa se uma promessa perdeu a prova ou se uma peça está velha |

## Fazer a peça de outra função

1. Copie uma ficha de `fichas/` e dê ao arquivo o mesmo nome do `slug`.
2. Escreva os campos da tabela abaixo.
3. Rode o comando. Se algo for recusado, ele diz o quê e não grava nada.
4. Leia as três peças em voz alta. Se soar repetido, mude a ficha, e não a peça pronta.

| Campo | O que vai nele | Onde aparece |
|---|---|---|
| `dor` | O que a pessoa sofre hoje. `gancho` tem até cinco palavras. Não cita o produto | `gancho` e `fala` no Short, `curta` no post, `texto` na página |
| `solucao` | O que a função faz | `titulo` na página, `texto` no post |
| `passos` | O que a pessoa faz. O `texto` completa o `curto`, sem o repetir | `curto` no post e na página, `tela` e `fala` no Short |
| `resultado` | Como fica depois | Nas três |
| `precisa` e `cuidado` | O que a pessoa precisa ter e onde a função falha | Na página. `precisa.curto` vai na última cena do Short |
| `convite` | A frase do pedido final | No Short e na página |
| `post` | O formato do post: `historia`, `passos` ou `antes-e-depois` | No post |
| `visual` | O desenho da página: `legenda`, `cartao` ou `livro` | Na página |
| `ordem` | O lugar no índice | No índice |
| `provas` | O arquivo do código e um trecho dele, copiado igual | O índice lista os arquivos |

## O que é recusado

- Uma promessa sem `prova`, ou com uma prova cujo trecho não está mais no arquivo. Documento não vale como prova, só código.
- Um número que não está no trecho da prova.
- Uma dor ou um convite que fala do produto, porque isso é promessa e pede prova.
- Palavra de exagero, como “garantido”, “fluente” ou “grátis”.
- Post com mais de 280 letras, na [contagem do X](https://docs.x.com/fundamentals/counting-characters): um link conta 23 e um emoji conta 2.
- Short com mais de 40 segundos, ou gancho com mais de 2. A conta usa 2,5 palavras por segundo, que é uma estimativa: ao gravar, vale o relógio.
- Página com mais de 20.000 bytes.

A conferência vê se o trecho existe no código. Se ele prova mesmo a frase, quem decide é você, ao ler.

O link da loja e a assinatura das peças ficam em `produto.json`. O Short manda procurar pelo nome na loja, porque [link em descrição de Short não é clicável](https://support.google.com/youtube/answer/13748639?hl=pt-BR).

As páginas não estão no ar. O site só publica o que está em `scripts/site/arvore-da-landing.txt`, e elas não estão lá.
