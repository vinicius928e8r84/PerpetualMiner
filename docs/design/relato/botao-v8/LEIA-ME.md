# Protótipo descartável: onde fica o Reportar (#958, v8)

Protótipo para o dono decidir onde fica o botão de reportar bug e qual é o atalho. É descartável: fica só na branch `prototype/relato-botao-v8`, nunca vai para a main e não muda nenhum arquivo da extensão.

## Como abrir

Abra `index.html` direto no navegador (`file://`), sem servidor. A barra de baixo troca a tela; na tela do site sem suporte ela também troca a versão do aviso (1, 2, 3). A URL guarda a escolha: `index.html?tela=sem-suporte&v=2`.

## Rodada 4: o que o dono decidiu na rodada 3 e o que mudou

| Decisão do dono | O que o protótipo faz agora |
|---|---|
| Vídeo: A, o ícone acima do botão | Fixo. B e C saíram. |
| Páginas: C, o item com frase | Fixo no Painel, na Boas-vindas e na foto. A e B saíram. |
| Alt+R só em Configurações > Atalhos | Fixo. Nenhum outro lugar mostra a tecla. |
| A mistura fecha | Sem mudança. |
| O popup do site sem suporte aparece sozinho | Fica como está. |
| O aviso do canto no vídeo ficou horrível | Saiu. No lugar dele, três versões discretas no estilo do ícone A (abaixo). |
| Tirar "Ctrl+Enter" do Enviar da caixinha | Saiu. O atalho continua funcionando, só não aparece escrito. |
| Dois botões de enviar como bug no popup sem suporte | Fica só o do aviso. Nessa tela, o Reportar do cabeçalho não aparece. |

## A mistura (fechada)

| Onde | O que aparece | Toques até a caixinha abrir |
|---|---|---|
| **Todo aviso de erro** | Reportar dentro da própria mensagem: o aviso do vídeo, os avisos vermelhos, a linha de falha, o baralho que falhou. | 1 clique |
| **Vídeo, lugar fixo** | O ícone acima do botão de minerar, que aparece com o mouse no botão. Logo depois de minerar ele fica aberto sozinho em "Frase errada? Reportar". | 1 clique |
| **Popup, lugar fixo** | No cabeçalho, à direita. No site sem suporte, o botão do aviso ocupa esse lugar. | 2 cliques (o ícone da extensão e Reportar) |
| **Painel, Boas-vindas e foto, lugar fixo** | O item com frase no pé da lateral: "Reportar bug" e, embaixo, "Algo errado? Conte aqui." (na Boas-vindas: "Travou num passo? Conte aqui."). Na foto, um botão no topo. | 1 clique |
| **Frases** | Cada frase tem o inseto entre as ações dela, para reportar a frase errada vista depois. | 1 clique |
| **Qualquer tela** | Alt+R, que só aparece escrito em Configurações > Atalhos. | 1 toque |

## Site sem suporte no vídeo: as três versões do aviso (`tela=sem-suporte&v=1|2|3`)

Cada versão usa o mesmo círculo do ícone A, com o nome saindo dele. Clicar abre a caixinha "Enviar como bug" com o endereço do site já escrito.

| | O que aparece |
|---|---|
| **1 · Se recolhe sozinho** | O botão de minerar não aparece. No lugar dele, 1 s depois de a página abrir, o círculo abre em "Site sem suporte · Enviar como bug". Depois de 6 s ele se recolhe e fica só o círculo. |
| **2 · Ponto e mouse** | O botão de minerar não aparece. No lugar dele fica só o círculo, com um ponto âmbar. O nome sai com o mouse. |
| **3 · Botão apagado** | O botão de minerar aparece apagado, e o círculo fica acima dele, no lugar do ícone A. O círculo abre por 6 s e depois se recolhe. Clicar no botão apagado, ou Alt+S, abre o nome de novo. |

O popup aberto nesse site (`tela=popup-sem-suporte`) começa pelo aviso "Este site ainda não tem suporte", com Enviar como bug. É o único botão de relato nessa tela.

## No meio da mineração

| Situação | O que a pessoa faz |
|---|---|
| **A mineração falha e avisa** (`tela=video-falha`) | 1 clique: Reportar dentro do aviso. |
| **Minerou a frase errada** (`tela=video`) | 1 clique: o ícone fica aberto sozinho em "Frase errada? Reportar" enquanto o aviso de Frase minerada está na tela. |
| **Minerar não reage** (`tela=video-mudo`) | 1 clique no ícone, que já está à mostra com o mouse no botão. Parado, em 2,5 s o overlay avisa que a mineração não respondeu, com Reportar dentro (comportamento novo). |
| **Site sem suporte** (`tela=sem-suporte`) | 1 clique no círculo do aviso. |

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
