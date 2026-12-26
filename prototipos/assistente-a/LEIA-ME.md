# Protótipo A: um botão e um chat por cima do vídeo

Código descartável. Abra `index.html` direto do arquivo, ou veja `na-extensao.mp4` (o mesmo dentro da extensão).

O vídeo toca com um botão pequeno no canto. Ele pausa o vídeo e abre o chat, com a Frase da tela, os pedidos prontos e um campo de texto. Fechar devolve a tela limpa e o vídeo segue. Nada abre nem pergunta sozinho.

- **Toque:** botão, depois o pedido. Tocar numa palavra da Frase explica só a palavra.
- **Teclado:** `Alt+A` abre e fecha, `Enter` faz o primeiro pedido, `Esc` fecha. Na Frase, as setas andam entre as palavras.

## O que é de verdade

- O vídeo, a pausa, a leitura da legenda na tela, o chat, o placar das perguntas, “Rever” e a volta ao vídeo.
- Os pedidos `POST /assistente`, `/contexto` e `/palavras`, quando a página vem de um servidor. Se ele falha, entram as respostas gravadas.
- “Guarda essa Frase”: na página, fica guardada no navegador; na extensão, entra na lista de Frases do PerpetualMiner.

## O que é gravado

- As respostas (`respostas.js`), com “respostas de exemplo” em letra pequena no chat. O texto livre é reconhecido por palavras-chave, e o que não está previsto recebe um aviso.
- O retorno de “Contar o que vi”: uma regra simples procura cinco ideias da história.
- As perguntas de entendimento: nenhuma das três rotas as entrega, então continuam gravadas mesmo com a IA ligada.
- O vídeo e a legenda, inventados para este teste (`ferramentas/gerar-video.mjs`).

## Refazer

Com `PLAYWRIGHT` apontando para o pacote `playwright` de `e2e/node_modules`:

```bash
node ferramentas/conferir.mjs
node ferramentas/gravar-na-extensao.mjs <pasta de trabalho, que é apagada>
node ferramentas/servidor-de-exemplo.mjs 8099
```
