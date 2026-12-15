# #1140 — onde o quadro sai preto e o som sai mudo (notas de pesquisa)

Medidor de bancada: uma extensão MV3 **fora do produto** (`extensao/`), que numa aba com vídeo tenta capturar o quadro e o som pelos três caminhos
e diz o que saiu preto/mudo. **Não contorna proteção de cópia**: onde sai preto/mudo, a resposta é "não serve ali".

| Caminho | O que é | Precisa de |
|---|---|---|
| `canvas` | `drawImage(<video>)` num canvas, lido por `getImageData` | nada (só estar na página) |
| `captureVisibleTab` | foto da aba da frente (o caminho do `lib/relato-captura.js`), recortada no retângulo do vídeo | `activeTab`/`<all_urls>`; a aba tem de estar na frente |
| `tabCapture` | `chrome.tabCapture` + `getUserMedia`, quadros e som da aba | **gesto do usuário** (clique no ícone) → `activeTab`; permissão `tabCapture` nova |

## Resultado medido no PC do dono (Windows 10.0.26300, GPU NVIDIA, Chrome 159 e Edge 159, perfis novos e descartáveis)

Autorizado pelo chief (D90) só para isto. Rodou numa sessão do dono por tarefa agendada de uso único, com perfil novo, volume baixado a 8 % e restaurado a 100 %, sem login nem conta. Tudo apagado no fim (`resultados/*-pc-windows-*.json` na branch `prototype/t1140` guardam os números).
O clique de ícone foi real (CDP `Extensions.triggerAction`), não o atalho de teclado. O Chrome do PC só oferece **Widevine L3** (`SW_SECURE_CRYPTO`; `HW_SECURE_ALL` não); o Edge oferece **PlayReady até o nível 3000** e Widevine L3.

| Onde | canvas | `captureVisibleTab` | `tabCapture` quadro | `tabCapture` som |
|---|---|---|---|---|
| Chrome · `<video>` comum | ok | ok | ok | ok |
| Chrome · MSE sem DRM | ok | ok | ok | ok |
| Chrome · **YouTube** (vídeo público, 1280x720, CC ligado) | ok | ok | ok | ok |
| Chrome · **ARTE** (1920x1080, sem DRM, sem conta) | ok | ok | ok | ok |
| Chrome · EME Widevine L3, licença de teste | **PRETO** | ok | ok | ok |
| Edge · EME Widevine L3, licença de teste | **PRETO** | ok | ok | ok |
| Edge · **EME PlayReady** (conteúdo de teste da Microsoft, pela demo DRM da Bitmovin) | **PRETO** | **PRETO** | **PRETO** | **MUDO** |
| Chrome · EME Clear Key | inconclusivo: o vídeo da página para em 6,7 s no Windows (causa não investigada); o Clear Key já foi medido na VPS |

- **PlayReady no Edge é o único caso em que as três vias dão preto e o som some.** O vídeo tocava (o tempo avançava, sem pausa nem mudo, 1280x720) e o **medidor do próprio Windows** marcou pico 0,37 com ele tocando e 0 com ele pausado: o som sai no alto-falante, mas o `tabCapture` recebeu zero. A foto da aba mostra a tela do player toda preta (`resultados/playready-edge-pc-video-preto.png`). Limite: o classificador de preto não separa, sozinho, "protegido" de "cena escura"; o que sustenta a conclusão é a foto do player preto, o tempo avançando e o som audível no SO (pico 0,37) com zero na captura. Os contadores `webkitAudioDecodedByteCount`/`webkitVideoDecodedByteCount` do `<video>` ficaram em 0 durante a reprodução (esperado quando a decodificação é protegida), então não servem de prova nem a favor nem contra.
- **Widevine L3 (Chrome e Edge) repete a VPS**: só o canvas fica preto; foto da aba e `tabCapture` mostram a imagem, e o som passa. Isso é o que Netflix, Prime e Max devem fazer no Chrome (inferência, ver abaixo).
- **Legenda**: a legenda do YouTube é DOM (o texto estava na página). Nas páginas de teste, a legenda amarela escrita no DOM aparece na foto da aba e no recorte do `tabCapture`.
- **Aba escondida e limite** repetem a VPS: `captureVisibleTab` devolve a aba da frente; `tabCapture` mantém quadro e som da aba escondida (no PlayReady, continua zerado); 2 capturas/s.
- **Lição de ambiente**: com a janela coberta o Windows marca a aba como `hidden` e o YouTube nem começa a tocar. Precisou de `--disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows --disable-renderer-backgrounding` (só no navegador de teste, não no produto).

### Sites que NÃO foram medidos, e por quê
| Site | Situação |
|---|---|
| **Netflix, Prime Video, Max** | exigem conta paga. **Não medido com conta; inferido pelo DRM equivalente**: no Chrome (Widevine L3) esperar canvas preto, foto da aba e `tabCapture` com imagem e som; no Edge (PlayReady) esperar o comportamento da linha PlayReady (preto nas três vias e som zerado no `tabCapture`). É inferência de que o mecanismo é o mesmo, não prova do site. |
| **Kinopoisk** | a página abre, mas o catálogo é por assinatura e há aviso de VPN/região; nenhum título grátis abriu sem conta. |
| Tubi | bloqueia a Europa (página GDPR). |
| Pluto TV (BR) | pede "Criar Conta" para assistir. |
| Filmes do YouTube | todos os que achei eram "Comprar/Alugar". |
| Widevine **L1** (hardware) | o Chrome do PC não oferece (`HW_SECURE_ALL` recusado). |
| macOS, Edge com Widevine L1 | não há máquina. |

## Resultado medido na VPS (Linux x86-64, Chrome 159 de marca, com o CDM Widevine; clique de ícone real via CDP `Extensions.triggerAction`)

Arquivos em `resultados/*-vps-*.json`. "Sem DRM" e "Clear Key/Widevine" usam o mesmo player (Shaka) e o mesmo ativo público do Google.

| Página (VPS) | canvas | `captureVisibleTab` | `tabCapture` quadro | `tabCapture` som |
|---|---|---|---|---|
| `<video>` comum (webm) | ok | ok | ok | ok |
| MSE sem DRM (como o YouTube toca) | ok | ok | ok | ok |
| EME Clear Key (DRM só de software) | **PRETO** | ok | ok | ok, mas esparso (pico 0,21 em 2 % das janelas; outra medição deu 83 %) |
| EME Widevine, licença de teste do Google | **PRETO** | ok | ok | ok |

- **Legenda dentro do quadro**: a legenda escrita no DOM da página aparece nas duas fotos. Legenda de `<track>`/nativa do player **não foi medida**.
- **Aba escondida**: `captureVisibleTab` devolve a aba que está na frente; `tabCapture` continua pegando quadro e som da aba escondida. Clear Key escondido: inconclusivo (o vídeo da página parou).
- **Limite de capturas/segundo**: `captureVisibleTab` aceita **2 por segundo** (`MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND`). Uma a cada 1 s sempre passou.
- **Gesto**: sem o clique no ícone, `tabCapture` falha com *"Extension has not been invoked for the current page (see activeTab permission)"* (`resultados/controle-sem-gesto-*.json`). O `<all_urls>` do produto não substitui o gesto.
- **Canvas preto em EME**: dá preto **mesmo com DRM só de software** (Clear Key) e `createImageBitmap(video)` lança `InvalidStateError`; a foto da aba e o `tabCapture` mostram a imagem.
- YouTube pela VPS não dá (bot check/consentimento, embed 153): `resultados/youtube-vps-bloqueado.png`. Foi medido pelo PC (acima).

## Correções do medidor feitas durante o trabalho (versão 0.0.8 da extensão)
- Até a v0.0.3 o quadro do `tabCapture` era medido na **aba inteira** (menu, botões) e não só no vídeo, o que dava "ok" a um vídeo preto. Agora corta o retângulo do vídeo (com 6 % de folga por lado) e guarda uma miniatura na hora da medição. As tabelas acima já usam o medidor corrigido (a VPS foi refeita).
- "Preto" nas fotos da tela aceita uns poucos pixels claros; no canvas continua estrito (cena escura de verdade não vira "preto").
- "Mudo" agora só quando o pico do `tabCapture` é zero; som baixo ou esparso aparece como "ok (som esparso ...)".
- O service worker de extensão carregada por CDP fica em cache no perfil: trocar `fundo.js` exige perfil novo (`ferramentas-windows/medir-*.sh` apagam o perfil a cada rodada).

## Como repetir na VPS
`node servidor.mjs 8137 <pasta da mídia> <shaka-player/dist>` (a mídia `controle.webm`: `ffmpeg -f lavfi -i testsrc2=size=640x360:rate=25 -f lavfi -i sine=frequency=440 -t 20 -c:v libvpx -c:a libopus controle.webm`),
depois `PM_CHROME=<chrome> xvfb-run -a node rodar.mjs --url http://127.0.0.1:8137/controle.html --rotulo controle --gesto` (ver `rodar-tudo.sh.exemplo`).
O Chrome de marca ignora `--load-extension`; `rodar.mjs` carrega a extensão por CDP.

## Onde está o código
Branch `prototype/t1140` (6 commits, **não subiu**: o pre-push barrou o protótipo por `sem-binario-novo`/`sem-depuracao-nova`; sem `--no-verify`). Cópia: bundle `reservas-privadas/prototype-t1140-1512.bundle` na VPS (inclui `resultados/`, `ferramentas-windows/` e o `LEIA-ME.md` completo). A extensão (v0.0.8) e o roteiro de conta paga estão em `reservas-privadas/t1140-medidor.zip`.
