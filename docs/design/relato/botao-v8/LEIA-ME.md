# Protótipo descartável: onde fica o Reportar (#958, v8)

Protótipo para o dono decidir onde fica o botão de reportar bug e qual é o atalho. É descartável: fica só na branch `prototype/relato-botao-v8`, nunca vai para a main e não muda nenhum arquivo da extensão.

## Como abrir

Abra `index.html` direto no navegador (`file://`), sem servidor. A barra de baixo troca a variação do lugar fixo (A, B, C) e a tela. A URL guarda a escolha: `index.html?tela=frases&v=2`.

## Rodada 3: o que o dono respondeu na rodada 2 e o que mudou

| Resposta do dono | O que o protótipo faz agora |
|---|---|
| Vídeo: o desenho 2, Ícone que abre, mas iterar mais | Três variações do ícone (`?v=1|2|3`, abaixo). A Etiqueta e a Gaveta saíram. |
| Painel: o desenho 1, Item da lateral, iterar mais | Três variações do item (abaixo). O Botão de contorno e o Canto saíram. |
| Sem gesto | Os gestos saíram (o seletor, o anel, o duplo clique). |
| No erro não aparece Alt+R | Nenhum aviso de erro e nenhum lugar fixo mostra a tecla, nem na dica do mouse. Alt+R continua funcionando e só aparece escrito em Configurações > Atalhos. |
| Site sem suporte: perceber e já sugerir enviar como bug | Aviso novo (abaixo). |

## A mistura (igual à rodada 2, sem a tecla)

| Onde | O que aparece | Toques até a caixinha abrir |
|---|---|---|
| **Todo aviso de erro** | Reportar dentro da própria mensagem: o aviso do vídeo, os avisos vermelhos, a linha de falha, o baralho que falhou. | 1 clique |
| **Vídeo, lugar fixo** | O Ícone que abre, junto do botão de minerar (variações abaixo). Logo depois de minerar ele fica aberto sozinho em "Frase errada? Reportar". | 1 clique |
| **Popup, lugar fixo** | No cabeçalho, à direita. | 2 cliques (o ícone da extensão e Reportar) |
| **Painel, Boas-vindas e foto, lugar fixo** | O Item da lateral (variações abaixo). | 1 clique |
| **Frases** | Cada frase tem o inseto entre as ações dela, para a frase errada vista depois. | 1 clique |
| **Qualquer tela** | Alt+R, escrito só em Configurações > Atalhos. | 1 toque |

## As variações (`?v=1|2|3`)

| | No vídeo (Ícone que abre) | No Painel, na Boas-vindas e na foto (Item da lateral) |
|---|---|---|
| **A** (`v=1`) | Acima do botão: um círculo pequeno, centrado sobre o botão de minerar; aparece com o mouse no botão. | Item: igual aos outros, abaixo de Configurações. |
| **B** (`v=2`) | Selo no botão: menor, preso na borda de cima do botão de minerar. | Ícone ao lado: só o inseto, na linha de Configurações (no topo da foto, só o inseto; na Boas-vindas, pequeno e apagado). |
| **C** (`v=3`) | Sempre à vista: o círculo da A fica ali apagado em repouso e acende com o mouse. | Item com frase: o item com uma linha embaixo, "Algo errado? Conte aqui." |

O popup é igual nas três.

## Site sem suporte (`tela=sem-suporte` e `tela=popup-sem-suporte`)

A página tem vídeo, mas o site não está na lista dos que a extensão lê. Um instante depois de a página abrir, o aviso do canto diz "Este site ainda não tem suporte" e oferece **Enviar como bug**; o × dispensa. A caixinha já abre com o título "Enviar como bug" e o endereço do site escrito. O popup aberto nesse site começa pelo mesmo aviso. Alt+S nesse site mostra a mesma sugestão.

## No meio da mineração

| Situação | O que a pessoa faz |
|---|---|
| **A mineração falha e avisa** (`tela=video-falha`) | 1 clique: Reportar dentro do aviso. |
| **Minerou a frase errada** (`tela=video`) | 1 clique: o ícone fica aberto sozinho em "Frase errada? Reportar" enquanto o aviso de Frase minerada está na tela. |
| **Minerar não reage** (`tela=video-mudo`) | 1 clique no ícone, que já está à mostra com o mouse no botão. Parado, em 2,5 s o overlay avisa que a mineração não respondeu, com Reportar dentro (comportamento novo). |
| **Site sem suporte** (`tela=sem-suporte`) | 1 clique em Enviar como bug, no aviso que aparece sozinho. |

## O que é de verdade e o que é dublê

- **De verdade:** o DOM de cada tela (gravado dos testes visuais), o CSS e as fontes (lidos das pastas da extensão) e o overlay da tela de vídeo (roda `overlay/overlay.js` sem mudança).
- **Dublê:** a caixinha (o desenho dela é outra pergunta do mapa #954), o envio do relato e o site de vídeo.

## Arquivos

- `index.html`: a moldura com a barra de troca.
- `prototipo.js` e `prototipo.css`: tudo o que a mistura acrescenta às telas.
- `prototipo-video.js`: o que ela põe no overlay do vídeo (o lugar fixo, a sugestão do site sem suporte) e o que acontece ao minerar (`?falha=1`, `?mudo=1`, `?semoverlay=1`).
- `telas/`: uma página por tela. `video.html` é escrita à mão; as outras saem de `montar.py`.
- `montar.py`: gera `telas/*.html` a partir de `captura/bruto/`. Uso: `python montar.py`.
- `captura/`: como o DOM das telas foi gravado (ver `captura/LEIA-ME.md`).
