# Protótipo descartável: onde fica o Reportar (#958, v8)

Protótipo para o dono decidir onde fica o botão de reportar bug e qual é o atalho. É descartável: fica só na branch `prototype/relato-botao-v8`, nunca vai para a main e não muda nenhum arquivo da extensão.

## Como abrir

Abra `index.html` direto no navegador (`file://`), sem servidor. A barra de baixo troca o desenho do lugar fixo, a tela e o gesto no botão de minerar. A URL guarda a escolha: `index.html?tela=frases&v=2&gesto=longo`.

## Rodada 2: uma proposta só, a mistura

Na rodada 1 havia três propostas (A no erro, B lugar fixo, C sem botão; estão no histórico da branch). O dono pediu a mistura de A com B, com o atalho Alt+R:

| Onde | O que aparece | Toques até a caixinha abrir |
|---|---|---|
| **Todo aviso de erro** | Reportar dentro da própria mensagem: o aviso do vídeo, os avisos vermelhos, a linha de falha, o baralho que falhou. | 1 clique |
| **Vídeo, lugar fixo** | Junto do botão de minerar. Não aparece em repouso: só com o mouse no botão de minerar, ou sozinho enquanto o aviso de Frase minerada está na tela. | 1 clique |
| **Popup, lugar fixo** | No cabeçalho, à direita. | 2 cliques (o ícone da extensão e Reportar) |
| **Painel, Boas-vindas e foto, lugar fixo** | Depende do desenho (`?v=`). | 1 clique |
| **Qualquer tela** | Alt+R, com uma linha em Configurações > Atalhos. | 1 toque |

## Os três desenhos do lugar fixo (`?v=1|2|3`)

| | No vídeo | No Painel, na Boas-vindas e na foto |
|---|---|---|
| **1** | Etiqueta: ícone e Reportar, acima do botão de minerar. | Item: mais um item no pé da lateral (na foto, botão discreto no topo). |
| **2** | Ícone: só o inseto; o nome e a tecla saem dele com o mouse. | Botão: botão de contorno no pé da lateral (e no topo da foto). |
| **3** | Gaveta: a pílula do botão de minerar abre para o lado. | Canto: o mesmo botão flutuante no canto de toda página. |

O popup é igual nos três.

## O erro disfarçado de acerto

Minerou a frase errada, ou minerou e não chegou: não há erro na tela. O que cobre isso:

- no vídeo, o lugar fixo aparece sozinho enquanto o aviso de Frase minerada está na tela (`tela=video`);
- em Frases, cada frase ganha a ação de reportar entre as ações dela (`tela=frases`, mouse na frase);
- o lugar fixo e o Alt+R, que não dependem de erro.

## Os gestos no botão de minerar (`?gesto=`)

Só para o dono experimentar; o padrão é sem gesto.

- `longo`: segurar 3 s reporta (um anel se fecha em volta do botão). `longo-curto`: o mesmo com 1,5 s. Soltar antes minera como hoje.
- `duplo`: duplo clique reporta. Para o primeiro clique não minerar, o clique simples espera 0,3 s.

## No meio da mineração

| Situação | O que a pessoa faz |
|---|---|
| **A mineração falha e avisa** (`tela=video-falha`) | 1 clique: Reportar dentro do aviso. |
| **Minerar não reage** (`tela=video-mudo`) | 1 clique: o mouse já está no botão de minerar e o lugar fixo está à mostra. Parado, em 2,5 s o overlay avisa que a mineração não respondeu, com Reportar dentro (comportamento novo). |
| **Site sem suporte** (`tela=sem-suporte`) | 1 toque no atalho; ou Alt+S e 1 clique no aviso que já existe hoje; ou 2 cliques: ícone da extensão e Reportar no cabeçalho do popup. |

## O que é de verdade e o que é dublê

- **De verdade:** o DOM de cada tela (gravado dos testes visuais), o CSS e as fontes (lidos das pastas da extensão) e o overlay da tela de vídeo (roda `overlay/overlay.js` sem mudança).
- **Dublê:** a caixinha (o desenho dela é outra pergunta do mapa #954), o envio do relato e o site de vídeo.

## Arquivos

- `index.html`: a moldura com a barra de troca.
- `prototipo.js` e `prototipo.css`: tudo o que a mistura acrescenta às telas.
- `prototipo-video.js`: o que ela põe no overlay do vídeo (o lugar fixo, os gestos) e o que acontece ao minerar (`?falha=1`, `?mudo=1`, `?semoverlay=1`).
- `telas/`: uma página por tela. `video.html` é escrita à mão; as outras saem de `montar.py`.
- `montar.py`: gera `telas/*.html` a partir de `captura/bruto/`. Uso: `python montar.py`.
- `captura/`: como o DOM das telas foi gravado (ver `captura/LEIA-ME.md`).
