# Protótipo C: tudo no fim do vídeo

Código descartável. Nada aparece durante o vídeo. Quando ele acaba, surge um botão, “Ver o resumo”. O resumo traz as palavras que apareceram; as perguntas só vêm se a pessoa pedir, e ela escolhe quantas.

**Abrir:** `index.html`, direto do arquivo. Teclado: Espaço toca o vídeo, Enter abre o resumo, os números escolhem, Esc fecha.

**Na extensão real:** `extensao/na-extensao.mp4` é a gravação. Para refazer: `node extensao/montar.js <pasta nova>` copia a extensão deste repositório e acrescenta o protótipo; `node extensao/gravar.js <essa pasta> <saída>` a carrega no Chrome. A cópia só aparece sobre o vídeo de exemplo, porque as respostas gravadas são dele.

## De verdade

- A leitura da legenda na tela: só entram palavras e perguntas de falas que apareceram enquanto a pessoa via. Na extensão, quem lê é o leitor de legendas que ela já usa.
- O botão no fim, o resumo, a escolha de quantas, a correção e o placar.
- Os pedidos `POST /assistente`, `/contexto`, `/palavras` e `/quiz-longo` (que traz as perguntas), com o formato do `servidor.py`, quando há servidor.
- Na gravação, a Frase minerada durante o vídeo.

## Gravado

- Os textos do resumo, as traduções e as perguntas (`respostas.js`). A tela diz “respostas de exemplo”.
- `servidor_de_exemplo.py` devolve essas mesmas respostas; não há IA.
- O vídeo e a legenda são inventados (`gerar-video.sh`).
- O círculo do mouse na gravação foi acrescentado para dar para ver os cliques.

## Conferir

`node conferir.js <saída> [endereço]` percorre tudo com toque, mouse e teclado, mede quanto do vídeo fica coberto e falha se algo aparecer durante o vídeo ou se o console tiver erro. Precisa do Playwright de `e2e/` (`npm ci`), ou da variável `PLAYWRIGHT`.
