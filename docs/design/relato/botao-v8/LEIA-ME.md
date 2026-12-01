# Protótipo descartável: onde fica o Reportar (#958, v8)

Protótipo para o dono decidir onde fica o botão de reportar bug e qual é o atalho. É descartável: fica só na branch `prototype/relato-botao-v8`, nunca vai para a main e não muda nenhum arquivo da extensão.

## Como abrir

Abra `index.html` direto no navegador (`file://`), sem servidor. A barra de baixo troca a proposta, a tela e o atalho. A URL guarda a escolha: `index.html?tela=anki-erro&p=a&atalho=r`.

## As três propostas

| | Onde aparece | Toques até a caixinha abrir |
|---|---|---|
| **A · No erro** | Dentro de cada mensagem de erro (o aviso do vídeo, os avisos vermelhos, a linha de falha, o baralho que falhou). Sem erro na tela, só o atalho. No popup, uma segunda linha no rodapé. | 1 clique com erro na tela; 1 toque no atalho sem erro |
| **B · Lugar fixo** | Um lugar por tela, sempre o mesmo: botão pequeno acima do botão de minerar (aparece com o mouse perto), pé da lateral do Painel, cabeçalho do popup, topo de Minerar de uma foto, pé da lista de passos da Boas-vindas. | 1 clique (no vídeo, o mouse precisa chegar ao botão de minerar antes); 1 toque no atalho |
| **C · Sem botão** | Nenhum botão novo. O atalho e o item no menu do botão direito. As telas só ensinam o atalho onde já ensinam os outros. | 1 toque no atalho; 2 cliques pelo menu |

Nas três, o atalho vale em qualquer tela e ganha uma linha em Configurações > Atalhos.

## No meio da mineração

Três telas mostram o que o dono pediu: reportar rápido quando a mineração dá problema.

| Situação | A · No erro | B · Lugar fixo | C · Sem botão |
|---|---|---|---|
| **A mineração falha e avisa** (`tela=video-falha`) | 1 clique: Reportar dentro do aviso | 1 clique: botão pequeno acima do aviso | 1 toque no atalho; 2 cliques pelo menu |
| **Minerar não reage, falha sem aviso** (`tela=video-mudo`) | 1 toque no atalho; ou 1 clique no aviso "A mineração não respondeu", que o overlay passa a mostrar em 2,5 s | 1 clique: o mouse já está no botão de minerar e o botão pequeno está logo acima | 1 toque no atalho; 2 cliques pelo menu |
| **Site sem suporte, o botão de minerar nem aparece** (`tela=sem-suporte`) | 1 toque no atalho; ou Alt+S e 1 clique no aviso que já existe hoje; ou 2 cliques: ícone da extensão e Reportar no rodapé do popup | 1 toque no atalho; ou 2 cliques: ícone da extensão e Reportar bug no cabeçalho do popup | 1 toque no atalho; 2 cliques pelo menu |

Na tela `sem-suporte`, o ícone da extensão no desenho da barra do Chrome abre o popup.

## O que é de verdade e o que é dublê

- **De verdade:** o DOM de cada tela (gravado dos testes visuais), o CSS e as fontes (lidos das pastas da extensão) e o overlay da tela de vídeo (roda `overlay/overlay.js` sem mudança).
- **Dublê:** a caixinha (o desenho dela é outra pergunta do mapa #954), o envio do relato, o menu do botão direito (é do Chrome, aqui é um desenho) e o site de vídeo.

## Arquivos

- `index.html`: a moldura com a barra de troca.
- `prototipo.js` e `prototipo.css`: tudo o que as propostas acrescentam às telas.
- `prototipo-video.js`: o que as propostas põem no overlay do vídeo, e o que acontece ao minerar (`?falha=1`, `?mudo=1`, `?semoverlay=1`).
- `telas/`: uma página por tela. `video.html` é escrita à mão; as outras saem de `montar.py`.
- `montar.py`: gera `telas/*.html` a partir de `captura/bruto/`. Uso: `python montar.py`.
- `captura/`: como o DOM das telas foi gravado (ver `captura/LEIA-ME.md`).
