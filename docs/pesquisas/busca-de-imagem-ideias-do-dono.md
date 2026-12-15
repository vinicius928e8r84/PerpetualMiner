# Ideias do dono, avaliadas no escopo da busca de imagem

Complemento de `busca-de-imagem.md` (#1043, mapa #1035). Duas partes: as quatro ideias de custo, e a ideia de usar o quadro e o áudio da própria cena minerada. Cada uma traz ganho, risco, custo e veredito. O que foi medido aqui está marcado "medido"; o resto é conta sobre números de outras tarefas ou leitura de documentação.

## As quatro ideias de custo

| Ideia | Vale? | Ganho na imagem | Risco | Custo de medir |
|---|---|---|---|---|
| 1. Código antes do modelo | **Sim, em parte** | Miniatura, filtro de arquivo e de licença, e a rota por classe saem de código. O juiz não dá para trocar por código. | Baixo | Zero: já medido |
| 2. Roteamento por dificuldade | **Sim** | Concreto nunca gera imagem; só abstrato e expressão sem foto boa sobem para a geração. Evita US$ 0,062 por Cartão concreto. | Classe errada manda o Cartão para a rota errada | Dentro da rodada paga proposta (~US$ 4) |
| 3. Lote e cache de prompt | **Não para a imagem** | Nada: a busca é grátis, e as fotos do juiz mudam a cada Cartão | O lote demora até 24 h | Não medir |
| 4. Modelo local ou aberto | **Não agora** | Um embedding aberto escolhe tão bem quanto o juiz pago, mas o juiz barato já custa US$ 0,0014 | Não roda dentro do Anki; pede servidor | Zero: já medido |

### 1. Código antes do modelo

O que já é código na imagem: a busca, o corte das consultas, os limites, a gravação. O que a medição diz sobre passar mais coisa para o código:

- **Escolher a foto sem juiz não dá** (medido). A 1ª foto da busca é boa em 11 de 50 Cartões; o juiz de hoje acha em 17. No motor de verdade a 1ª foto é boa em 2 de 20.
- **Escrever a consulta sem modelo só serve a concreto em inglês** (medido). Só o Termo: 14 de 17 concretos, mas 3 de 17 abstratos, 1 de 16 expressões, e 4 de 20 em russo.
- **O que cabe em código e vale:**
  - mandar a miniatura ao juiz: corta 44% do custo dele (#1043);
  - descartar arquivo que não é foto (SVG, TIFF) e, se o dono quiser, licença não comercial;
  - 4 fotos por consulta em vez de 8, para caberem 6 consultas;
  - decidir a rota (buscar ou gerar) por um campo de classe, não por uma chamada a mais.
- **As consultas novas não pedem chamada nova.** São um pedido diferente dentro da pergunta que já escreve o Cartão: ~100 tokens a mais de instrução (que entram no cache) e ~10 de resposta, ou ~US$ 0,0002 por Cartão.

### 2. Roteamento por dificuldade

A dificuldade da imagem é a classe, e ela é fácil de saber: a IA grátis acertou a classe nos 50 Cartões (medido).

| Classe | Teto da busca nova | Rota proposta |
|---|---:|---|
| concreto | 17 de 17 | busca e juiz barato; nunca gera |
| abstrato | 11 de 17 | busca com as 6 consultas; gera só sem foto com nota 75 |
| expressão | 8 de 16 | o mesmo, sem a consulta ao pé da letra |

- **Ganho:** a geração (US$ 0,062 com a imagem de hoje) só acontece onde a busca falhou. No conjunto de teste isso é 28% a 55% dos Cartões, em vez dos 66% de "gerar sempre que não for concreto".
- **Juiz mais forte só para os difíceis:** não medi. O teto diz que há o que ganhar: nos abstratos e nas expressões, a busca do benchmark tem foto boa em 13 de 33 Cartões; o juiz de hoje acha 6 e o barato 8 (de 50 Cartões, 17 e 19 no total).
- **Risco:** o gpt-4o pode classificar pior do que o modelo grátis que usei; não testei, porque seria pago. E a mistura de classes no uso real não é conhecida.

### 3. Lote e cache de prompt

- **Lote:** não serve ao Cartão de hoje, que sai em menos de 2 minutos; a resposta do lote pode levar 24 h. Só faria sentido para encher de madrugada um cache de fotos por palavra, e esse cache entre pessoas ainda não existe.
- **Cache de prompt:** no texto já vale (87% da entrada vem do cache, #1036). No juiz não há o que guardar: a pergunta é curta e as fotos mudam a cada Cartão.

### 4. Modelo local ou aberto

- **Medido:** o SigLIP 2 base (pesos abertos, 510 MB) escolhendo sozinho a 1ª foto acerta 19 de 50, contra 17 do juiz de hoje e 19 do juiz barato. Na CPU deste servidor levou 1,25 s por foto: 30 s para as 24 fotos de um Cartão.
- **Por que não agora:**
  - o motor roda dentro do Anki só com a biblioteca padrão (ADR 0050); não carrega torch nem um modelo de 510 MB;
  - fora do Anki, seria um servidor do app, com custo fixo. Como exemplo: um servidor de US$ 5 por mês só empata com o juiz barato (US$ 0,0014 por Cartão) acima de ~3.500 Cartões por mês;
  - um modelo de visão aberto como juiz: o rotulador grátis que usei levou 27 s por pergunta (mediana) na fila grátis; não serve para o Cartão ao vivo.
- **Quando voltar:** se o juiz barato for reprovado, ou para o modo sem IA paga (`free_only`), em que hoje a foto é a 1ª da busca.

## O quadro da cena como imagem do Cartão

**Veredito: vale um protótipo, mas não como candidata do juiz.** O ganho possível é grande onde a busca falha, e é o dono quem tem de dizer se a cena serve.

### O que foi medido

44 falas de um filme livre (Tears of Steel, CC BY, com a legenda em inglês dele). Para cada fala, a IA grátis escolheu o Termo que um aluno mineraria; o quadro do meio da fala foi tirado do vídeo; o rotulador deu nota com a mesma pergunta das fotos. Os quadros: <http://contabo-vps.tailcc6c46.ts.net:8091/busca-imagem/cena.jpg>.

| | Quadro da cena (44 falas) | Busca de foto (50 Cartões, para comparar) |
|---|---:|---:|
| Imagem boa (nota 75 ou mais, sem erro grave) | **1 de 44** | 17 de 50 com o juiz de hoje; teto 36 |
| Com erro grave para o rotulador | 24 de 44 | 44% a 52% das fotos |
| Quadro escuro (brilho abaixo de 40 em 255) | 0 de 44 | |

- **Pela régua do juiz, a cena quase nunca ganha.** Cerca de 3 em cada 4 quadros são um rosto falando. O juiz pergunta "esta imagem ensina a palavra?", e um rosto não ensina "fault" nem "passions".
- **O valor da cena é outro:** lembrar onde a pessoa ouviu a Frase. Isso o juiz não mede. Os apps de mineração em vídeo (asbplayer, mpvacious) usam só o quadro, sem busca.
- **Consequência:** pôr o quadro entre as 24 fotos do juiz é uma função que quase nunca dispara. Os usos que fazem sentido são dois: a cena no lugar da imagem gerada, quando não há foto boa; ou a cena como segunda imagem, de contexto.
- São falas e Termos diferentes dos 50 Cartões: a comparação com a busca é só de ordem de grandeza.

### Ganho

- **Custo:** zero por imagem. Onde a busca não acha foto boa (28% a 55% dos Cartões do conjunto), a alternativa é gerar a US$ 0,062. Se o dono aceitar a cena nesses casos, o Cartão fica em ~US$ 0,006.
- **Contexto:** é a imagem do momento em que a pessoa aprendeu a Frase.
- Só existe para Frase minerada em vídeo. Frase de página, de livro ou digitada continua na busca.

### O que dá para reaproveitar

- `lib/relato-captura.js` já captura a aba pelo service worker (`captureVisibleTab`), comprime em JPEG e não entrega a imagem à página.
- A permissão `<all_urls>` já está no manifest (ADR 0064): **nenhuma permissão nova**.
- `lib/legenda-da-pagina.js` já acha o retângulo do vídeo: o recorte sai de código.
- `unlimitedStorage` já está no manifest, para guardar o quadro com a Frase.

### O que falta

- **Capturar na hora da Frase.** Hoje a captura só acontece no clique do relato. Se a pessoa minera uma fala que já passou, o quadro já foi embora. O Chrome limita a captura a 2 por segundo, então dá para guardar o quadro de cada fala enquanto o vídeo toca, mas isso é trabalho contínuo no navegador.
- **Limpar o quadro:** recortar o vídeo, e esconder os controles do player, a legenda do site e a sobreposição da extensão. Legenda dentro do quadro é texto escrito na imagem.
- **Levar o quadro até o Anki:** o Envio (`POST /jobs`) teria de carregar a imagem de cada Frase.
- **Só nesta máquina:** pela ADR 0002 só as Frases sobem para a Nuvem. Cartão feito em outro computador ficaria sem a cena.

### Risco

- **Vídeo protegido (DRM): não testei, e as fontes divergem.** O repo não documenta onde a captura falha. A documentação do asbplayer marca "Screenshots ✓" para navegadores Chromium e lista Netflix, Disney+ e HBO Max entre os sites, sem ressalva de DRM para o quadro (ele separa DRM só para o áudio). Já a tarefa do custo com imagem (#1036) supôs tela preta nesses sites, também sem testar. Só um Chrome de verdade, com conta, responde; este servidor não tem.
- **Tela preta dá para detectar por código:** nos 44 quadros de verdade o mais escuro teve brilho 41 de 255; um quadro bloqueado sai perto de 0. Cena escura de verdade pode cair no mesmo corte.
- **Cena fraca:** medido acima. É o risco principal.
- **Direitos:** o quadro é um pedaço de obra protegida. No baralho pessoal é estudo; vira problema se o baralho for compartilhado, ou se o quadro subir para a Nuvem ou para um cache comum. Vale uma regra: o quadro nunca sai da máquina.

### Como medir, e quanto custa

1. **A captura funciona? Custo: zero, ~30 minutos do dono.** 5 cenas em cada site (YouTube, Netflix, Prime Video, Max, Disney+) no Chrome dele, com um botão de teste que captura, recorta e mede o brilho. Sai uma tabela "site × capturou".
2. **A cena serve? Custo: zero de API, ~10 minutos do dono.** Uma página de voto como a desta pesquisa: para 20 Frases de um vídeo que o dono viu, a cena contra a melhor foto da busca (e contra a imagem gerada, onde existir). O juiz de IA não serve para esta pergunta.
3. Protótipo para os dois: ~1 dia de trabalho de agente, sem gasto de API.

## O áudio da cena no lugar da voz gerada

**Veredito: não pelo custo; talvez pela qualidade, depois do quadro.** O áudio do Cartão hoje já sai de graça (a voz do Google, `complemento/voz.py`). O que se ganharia é a voz real: entonação, velocidade e sotaque da cena.

### O que foi medido

Os mesmos 44 trechos do filme livre. Para cada um, o ffmpeg cortou o áudio do início ao fim da legenda do filme, com folga de 0, 0,25 e 0,5 s, e um reconhecedor de fala aberto (Whisper base, na CPU, custo zero) escreveu o que ouviu. A conta: o Termo aparece no que foi ouvido?

| Folga em cada ponta | Termo ouvido | Frase inteira ouvida | Palavras da Frase ouvidas (média) |
|---|---:|---:|---:|
| 0 s | 30 de 44 | 11 | 69% |
| **0,25 s** | **33 de 44 (75%)** | 16 | 75% |
| 0,5 s | 32 de 44 | 17 | 76% |

- **Pelo tempo da legenda já dá um corte bom, com 0,25 s de folga:** a fala começa e acaba sem comer a primeira ou a última palavra na maioria dos trechos. Sem folga, o corte come palavras (30 contra 33).
- **A conta é rígida e subestima:** das 11 falhas com 0,25 s, uma é só grafia ("rockstar" ouvido como "rock star") e outra é uma palavra que o reconhecedor trocou por outra parecida ("world's"). Sobram ~9 em que há de verdade música, efeito ou grito por cima: "Memory overwrite in progress!" virou "Memory overriding progress"; "We're out of time!" não foi entendido.
- **Este filme tem muita música e efeito de ação.** Série e vídeo de conversa devem sair melhor; não medi.
- **Não mede** a gravação no navegador, nem vídeo protegido, nem legenda automática que chega fora do tempo.
- Trechos e transcrições: `prototipos/busca-imagem/audio_da_cena.json`.

### Como seria feito

- **Gravar o som da aba** com `chrome.tabCapture` e um documento offscreen. É o que o asbplayer faz, e a documentação dele diz que no Chromium funciona com e sem DRM.
- **A gravação é em tempo real:** para ter o áudio de uma fala que já passou, a extensão volta o vídeo, toca a fala de novo e grava (2 a 4 s por Frase).
- **Precisa do início e do fim da fala.** Hoje a Frase não guarda esse tempo; `lib/legenda-da-pagina.js` consegue lê-lo onde o player usa faixas de texto, e observar quando o texto aparece e some nos outros.
- O caminho mais simples (ler o som direto do elemento de vídeo, pela página) não funciona em vídeo protegido.

### Risco

- **Permissão nova:** `tabCapture` (e `offscreen`) entram no manifest e na revisão da loja. O aviso ao usuário é o mesmo que a extensão já mostra ("ler e alterar seus dados em todos os sites"). A captura só pode começar depois de a pessoa acionar a extensão (clique no ícone ou atalho), e enquanto grava o som da aba some, a menos que a extensão o devolva.
- **Qualidade:** música e efeitos por cima da fala, falas sobrepostas, e legenda fora do tempo da fala. O asbplayer lista áudio "arranhado" quando a CPU está ocupada e conflito com outras extensões de áudio.
- **Direitos:** os mesmos do quadro. O trecho nunca deve sair da máquina.
- **Só para vídeo,** e só nesta máquina (ADR 0002).

### Como medir, e quanto custa

- **Zero de API.** Um protótipo que grava 20 falas no YouTube e 5 em cada site protegido, no Chrome do dono; o dono ouve 10 e diz se prefere à voz gerada. O reconhecedor de fala aberto usado aqui confere sozinho se o Termo se ouve (75% dos trechos, no filme medido).
- ~1 a 2 dias de trabalho de agente, mais ~20 minutos do dono. É mais caro de construir do que o quadro, e o ganho em dinheiro é zero: por isso vem depois.
