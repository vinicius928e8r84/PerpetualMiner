# #1140 — onde o quadro sai preto e o som sai mudo (notas de pesquisa)

Medidor de bancada: uma extensão MV3 **fora do produto** (`extensao/`), que numa aba com vídeo tenta capturar o quadro e o som pelos três caminhos
e diz o que saiu preto/mudo. **Não contorna proteção de cópia**: onde sai preto/mudo, a resposta é "não serve ali".

| Caminho | O que é | Precisa de |
|---|---|---|
| `canvas` | `drawImage(<video>)` num canvas, lido por `getImageData` | nada (só estar na página) |
| `captureVisibleTab` | foto da aba da frente (o caminho do `lib/relato-captura.js`), recortada no retângulo do vídeo | `activeTab`/`<all_urls>`; a aba tem de estar na frente |
| `tabCapture` | `chrome.tabCapture` + `getUserMedia`, quadros e som da aba | **gesto do usuário** (clique no ícone) → `activeTab`; permissão `tabCapture` nova |

## Resultado medido na VPS (Linux x86-64, Chrome 159 de marca, com o CDM Widevine; clique de ícone real via CDP `Extensions.triggerAction`)

Arquivos em `resultados/*.json` (na branch `prototype/t1140`, só em bundle local: o pre-push barrou). "Sem DRM" e "Clear Key/Widevine" usam o mesmo player (Shaka) e o mesmo ativo público do Google.

| Página (VPS) | canvas | `captureVisibleTab` | `tabCapture` quadro | `tabCapture` som | aba escondida (tabCapture) |
|---|---|---|---|---|---|
| `<video>` comum (webm) | ok | ok | ok (1280x720) | ok (94–97 % das janelas com som) | ok |
| MSE sem DRM (como o YouTube toca) | ok | ok | ok | ok (100 %) | ok |
| EME Clear Key (DRM só de software) | **PRETO** | ok | ok | ok (83 %) | inconclusivo: o vídeo da página de teste estava parado (causa não investigada) |
| EME Widevine, licença de teste do Google | **PRETO** | ok | ok | ok (95 %) | ok |

- **Legenda dentro do quadro**: a legenda escrita no DOM da página aparece nas duas fotos (`captureVisibleTab` e `tabCapture`). Legenda de `<track>`/nativa do player **não foi medida** (não há `<track>` de teste); no canvas só entra o que o vídeo desenha.
- **Aba escondida**: `captureVisibleTab` devolve a aba que está na frente (não o vídeo escondido); `tabCapture` continua a pegar quadro e som da aba escondida, e o vídeo continua tocando (o Chrome só reduz a cadência dos temporizadores da página).
- **Limite de capturas/segundo**: `captureVisibleTab` aceita **2 por segundo** (rajada de 6: 2 ok, resto `MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND`; pedindo sem parar por 5 s: 10 ok = 2/s). Uma a cada 1 s sempre passou.
- **Gesto**: sem o clique no ícone, `tabCapture` falha com *"Extension has not been invoked for the current page (see activeTab permission)"* (`resultados/controle-sem-gesto-*.json`). O `<all_urls>` do produto não substitui o gesto.
- **Canvas preto em EME**: a leitura do canvas dá preto **mesmo com DRM só de software** (Clear Key) e `createImageBitmap(video)` lança `InvalidStateError`; a foto da aba e o `tabCapture` mostram a imagem. Ou seja, nesta máquina o que decide é o caminho, não "a proteção".

### O que a VPS NÃO mediu
- **Sites reais**: YouTube não deu (a VPS alemã cai no "Sign in to confirm you're not a bot" / consentimento, e o embed dá erro 153: `resultados/youtube-vps-bloqueado.png`); Netflix, Prime Video, Max e Kinopoisk exigem conta paga. Todos ficam para o **roteiro do dono** (`ROTEIRO-DO-DONO.md`), que inclui o YouTube (sem conta).
- **DRM de hardware (Widevine L1)**, Windows/macOS, Edge, o som de um Chrome com placa de áudio. A VPS só tem Chrome/Linux sem placa de som (o som lido é o da captura, não o do alto-falante).
- Os percentuais de som são a fração de janelas curtas com som (a faixa de teste tem pausas); não é medida de qualidade.

## Como repetir na VPS
`node servidor.mjs 8137 <pasta da mídia> <shaka-player/dist>` (a mídia `controle.webm`: `ffmpeg -f lavfi -i testsrc2=size=640x360:rate=25 -f lavfi -i sine=frequency=440 -t 20 -c:v libvpx -c:a libopus controle.webm`),
depois `PM_CHROME=<chrome> xvfb-run -a node rodar.mjs --url http://127.0.0.1:8137/controle.html --rotulo controle --gesto` (ver `rodar-tudo.sh.exemplo`).
O Chrome de marca ignora `--load-extension`; `rodar.mjs` carrega a extensão por CDP.

## Onde está o código
Branch `prototype/t1140` (3 commits, **não subiu**: o pre-push barrou o protótipo por `sem-binario-novo`/`sem-depuracao-nova`; sem `--no-verify`). Cópia: bundle `reservas-privadas/prototype-t1140-1512.bundle` na VPS. O roteiro do dono (`ROTEIRO-DO-DONO.md`) e a extensão estão em `reservas-privadas/t1140-medidor.zip`.
