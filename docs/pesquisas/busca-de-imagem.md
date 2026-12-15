# Busca de imagem: como achar foto melhor para o Cartão

Pesquisa do ticket #1043, do mapa #1035. Nada foi gasto: buscas grátis (Openverse e Wikimedia Commons, sem chave) e IA grátis (modelos `:free` do OpenRouter, com trava que para a rodada se vier custo). Nenhuma conta foi criada. Os dados estão em `prototipos/busca-imagem/`; os roteiros Python, que as regras do repositório não deixam entrar, estão em `/home/factory/reservas-privadas/busca-imagem-1512.bundle` (como abrir: `prototipos/busca-imagem/LEIA-ME.md`); as tabelas completas, em `prototipos/busca-imagem/resumo.md`. As quatro ideias de custo do dono e a ideia do quadro e do áudio da cena estão em `busca-de-imagem-ideias-do-dono.md`.

## O que a medição mostra

1. **O problema é a busca, e ela tem um teto.** Entre as até 24 fotos que o juiz recebe, só 27 dos 50 Cartões tinham alguma foto boa. O juiz de hoje achou a boa em 17.
2. **Consultas curtas "do sentido", mais variadas, sobem o teto de 27 para 36 de 50.** O ganho está em fazer mais consultas diferentes (6, com 4 fotos de cada), e não em escrever uma consulta mais esperta.
3. **O motor de verdade já faz consultas curtas, mas desperdiça metade delas.** Ele só chega a usar 3 das 4 consultas, a 1ª é a palavra ao pé da letra (para "piece of cake", bolo) e a 3ª ("pessoa fazendo/rosto") trouxe 3 fotos boas em 160.
4. **Para expressão, a busca não resolve:** mesmo com tudo junto, metade das expressões fica sem nenhuma foto boa. Aí é gerar. Nos 6 Cartões em que o dono votou nos dois, a foto buscada teve erro grave em 5 e a imagem gerada em 1.
5. **Outras fontes e embedding não mudam o quadro.** O Commons acrescentou zero Cartões. Unsplash, Pexels e Pixabay proíbem este uso. O embedding acerta tanto quanto o juiz pago, mas não roda dentro do Anki e economiza menos de um décimo de centavo de dólar por Cartão.
6. **O corte do juiz (55) deixa passar foto que o dono reprova.** Com 75, o rotulador concorda com o dono em 37 de 44 fotos; com 55, em 26.
7. **O quadro da própria cena não substitui a busca.** Em 44 falas de um filme livre, o quadro foi imagem boa em 1 (quase sempre é um rosto falando); o corte do áudio pelo tempo da legenda deixou o Termo audível em 33. Vale como imagem de contexto, não como candidata do juiz. As quatro ideias de custo do dono e essa também estão em `busca-de-imagem-ideias-do-dono.md`.

A página de voto fecha a medida: <http://contabo-vps.tailcc6c46.ts.net:8091/busca-imagem/> (20 pares às cegas, a foto de hoje contra a da busca nova, nos mesmos Cartões do voto de 15/12).

## Como foi medido

- **Cartões:** os 50 medidos do conjunto de teste congelado (v2): 30 en e 20 ru; 17 concretos, 17 abstratos, 16 expressões.
- **Rotulador grátis:** `meta/muse-ember-1.1:free` deu nota de 0 a 100 e "erro grave" a 2,8 mil fotos, com a pergunta do juiz forte do benchmark da foto, palavra por palavra. Contra o juiz forte pago (grok-4.7), em 277 fotos: correlação 0,86.
- **Foto boa:** nota 75 ou mais e sem erro grave. O corte saiu do voto do dono de 15/12:

| Corte da nota | Concorda com o dono (44 fotos) | Boa para o rotulador, grave para o dono |
|---:|---:|---:|
| 55 (o do motor hoje) | 26 | 16 |
| 65 | 30 | 12 |
| 75 | 37 | 4 |
| 85 | 38 | 1 |

- **Teto:** "existe foto boa entre as que o juiz vê". É o máximo que um juiz perfeito tiraria daquela busca. A escolha real fica abaixo.
- **Duas buscas de hoje.** A "busca do benchmark" é a do voto de 15/12: uma consulta de cena escrita à mão, com 3,7 palavras em média, e dois cortes dela. O "motor de verdade" são as consultas que o motor tira do texto do Cartão; só existem para 20 Cartões, os que a #1044 guardou (texto do gpt-4o, sem pagar de novo).

## A taxa de foto boa por estratégia

Nos 50 Cartões. Todas as consultas são em inglês, salvo a linha do Termo.

| Estratégia | Fotos que o juiz vê | Cartões com foto boa | concreto · abstrato · expressão |
|---|---:|---:|---:|
| **Hoje:** busca do benchmark + juiz gpt-4.1-mini (a foto do voto de 15/12) | 1 | **17** (34%) | 11/17 · 4/17 · 2/16 |
| Busca do benchmark + juiz barato (qwen3.8-flash) | 1 | **19** | 11/17 · 4/17 · 4/16 |
| Busca do benchmark, sem juiz: a 1ª foto | 1 | 11 | 6/17 · 5/17 · 0/16 |
| Busca do benchmark, sem juiz: a 1ª do embedding (SigLIP) | 1 | **19** | 12/17 · 4/17 · 3/16 |
| Busca do benchmark, teto | 13,6 | 27 | 14/17 · 8/17 · 5/16 |
| **6 consultas curtas do sentido, 4 fotos de cada, teto** | 22,8 | **36** (72%) | 17/17 · 11/17 · 8/16 |
| As mesmas consultas no Commons, 8 do embedding, teto | 6,9 | 17 | 12/17 · 4/17 · 1/16 |
| Só o Termo como consulta, no idioma dele, teto | 6,5 | 18 | 14/17 · 3/17 · 1/16 |
| A Frase em inglês como consulta | 0,7 | 1 | a busca quase nunca devolve foto |
| Openverse + Commons + Frase, 8 do embedding, teto | 8 | 30 | 17/17 · 8/17 · 5/16 |
| O mesmo, só licença que deixa uso comercial | 8 | 28 | 16/17 · 7/17 · 5/16 |
| Tudo junto com a busca do benchmark, 8 do embedding, teto | 8 | 33 | 17/17 · 9/17 · 7/16 |

Nos 20 Cartões com o texto do motor de verdade (2 concretos, 10 abstratos, 8 expressões):

| Estratégia | Fotos | Cartões com foto boa |
|---|---:|---:|
| Motor de verdade (3 consultas, 8 fotos de cada), teto | 24 | **14** |
| 6 consultas curtas do sentido, 4 de cada, teto | 23 | **13** |
| As duas juntas, teto | 47 | **17** |
| Busca do benchmark, teto | 13,8 | 9 |
| Motor de verdade, sem juiz: a 1ª foto | 1 | 2 |

**Leitura.** A busca do voto de 15/12 era mais fraca do que a do motor de verdade (teto de 9 contra 14 em 20). As consultas novas empatam com as do motor (13 contra 14) e acham fotos **diferentes**: juntas chegam a 17. O ganho está na variedade.

## Consultas: o que ajuda e o que não ajuda

**A foto boa é rara em qualquer consulta.** De cada 100 fotos que a busca traz: concreto 12 a 28 boas, abstrato 6 a 9, expressão 3 a 4. E 44% a 52% têm erro grave. Isso vale para as três buscas. Por isso o que resolve é ter mais consultas diferentes, e um juiz que corte.

**Qual consulta traz a foto boa** (4 fotos de cada, 50 Cartões):

| Consulta pedida à IA | Fotos boas (de ~190) | Cartões com foto boa vinda dela |
|---|---:|---:|
| 1: o objeto ou a ação | 38 | 21 |
| 2: um sinônimo | 30 | 14 |
| 3: um símbolo | 26 | 15 |
| 4: ação ou rosto de pessoa | 9 | 9 |
| 5: a cena larga | 10 | 9 |
| 6: outra forma de dizer | 19 | 12 |

No motor de verdade (8 fotos de cada, 20 Cartões): a 1ª consulta (a palavra direta) trouxe 14 boas em 160; a 2ª (símbolo concreto), 18 em 151; a 3ª (ação ou rosto de pessoa), **3 em 160**. A 4ª (cena larga) nunca é buscada: 3 consultas × 8 fotos já enchem o limite de 24.

O que cada ideia do pedido deu:

| Ideia | Resultado |
|---|---|
| Pedir à IA a CENA que representa o sentido | Funciona como fonte de consultas **curtas** (2 palavras). A cena inteira como consulta não acha nada. |
| Várias consultas | É o que mais ajuda: 6 × 4 fotos dá teto de 36; 3 consultas longas davam 27. |
| Sinônimos | 2ª melhor consulta. Vale um lugar fixo. |
| Inglês para ru | Obrigatório. O Termo em russo: 4 de 20 Cartões com foto boa. Consultas em inglês: 16 de 20. O motor já escreve em inglês. |
| A Frase ou a legenda como consulta | Não serve: o Openverse devolveu alguma foto em 10 dos 50 Cartões, e foto boa em 1. |
| A palavra ao pé da letra | Boa para concreto (14 de 17 só com o Termo). Ruim para expressão (1 de 16): "piece of cake" traz bolo, que é erro grave. |

A IA grátis de texto (`nemotron-3-ultra:free`) acertou a classe (concreto, abstrato, expressão) nos 50 Cartões. No motor isso não custa uma chamada a mais: é um campo na pergunta que já escreve o Cartão.

## Outras fontes, e o uso comercial

| Fonte | Medido aqui | Deixa uso comercial no app? |
|---|---|---|
| **Openverse** (hoje) | 5.491 fotos nas consultas novas; 95% vêm do Flickr | Depende de cada foto: 48% deixam (BY, BY-SA, CC0, domínio público). As de uso não comercial (47%) só servem a estudo pessoal. Dá para pedir só as comerciais com `license=cc0,pdm,by,by-sa`. |
| **Wikimedia Commons** (busca por texto) | Teto de 17 em 50; somado ao Openverse, **zero Cartões a mais** | 93% deixam. Boa para objeto (12/17), fraca para expressão (1/16). |
| Openverse só com as fontes de banco de imagem (rawpixel, stocksnap) | Quase nada para consulta de cena: são 1,3 milhão de fotos contra 537 milhões do Flickr | Sim (CC0) |
| Openverse filtrado por etiqueta; Commons por conceito (P180); Wikidata P18 | Medidos no #1037/#1043: 37, 24 e 29 dos 50 Cartões ficam **sem foto** | Sim, em geral |
| **Unsplash, Pexels, Pixabay** | Não medidos: pedem conta, e a regra era não criar conta em nome do dono | A licença da foto deixa, mas os termos da API proíbem este uso: cópia automática e em massa, e o Unsplash exige mostrar a foto direto do servidor dele (#1037) |

Ficar só com licença comercial custa 2 Cartões em 50 (28 contra 30). É barato, se o app for vendido com as fotos.

Limite que pesa: o Openverse sem chave dá 1.000 consultas por dia por pessoa. Com 6 consultas por Cartão são ~166 Cartões por dia; hoje, com 3, são ~333.

## Embedding (SigLIP) para pré-filtrar

Medido com o SigLIP 2 base (`google/siglip2-base-patch16-256`, pesos abertos), na CPU: 1,25 s por foto.

| O texto que o embedding compara com a foto | Sobram 12 | Sobram 8 | Sobram 4 | Sobra 1 (sem juiz) |
|---|---:|---:|---:|---:|
| A cena descrita pela IA | 36 | 31 | 29 | 19 |
| A Frase em inglês | 36 | 35 | 30 | 20 |
| Só o Termo | 32 | 32 | 30 | 20 |

Na lista de 24 das consultas novas: de 36 Cartões com foto boa, em quantos ela sobrevive ao corte.

- **Como filtro, funciona pela metade:** cortar de 24 para 12 não perde nada se o texto comparado for a cena ou a Frase (perde 4 Cartões de 36 se for só o Termo); cortar para 8 perde a foto boa em 1 a 5 Cartões de 36.
- **Sozinho, empata com os juízes pagos** na busca do benchmark: 19 Cartões com foto boa, contra 17 do juiz de hoje e 19 do barato.
- **Mas não cabe no motor.** O motor roda dentro do Anki só com a biblioteca padrão (ADR 0050); o modelo tem 510 MB e pede torch. Precisaria de um servidor.
- **E economiza pouco.** Com o juiz barato e a miniatura, 24 fotos custam ~US$ 0,0014; cortar para 12 poupa ~US$ 0,0007 por Cartão. Um embedding por API (US$ 0,00012 por foto, #1037) custaria US$ 0,0029 nas 24: mais do que o juiz inteiro.

**Não vale agora.** Volta a valer se o juiz barato for reprovado, ou para o modo sem IA paga.

## Quando gerar em vez de buscar

O que os votos do dono dizem, por classe (fotos buscadas do voto de 15/12):

| Classe | Fotos com erro grave para o dono | Teto da busca nova (Cartões com foto boa) |
|---|---:|---:|
| concreto | 4 de 12 | 17 de 17 |
| abstrato | 12 de 13 | 11 de 17 |
| expressão | 17 de 19 | 8 de 16 |

E nos 6 Cartões abstratos ou expressões em que o dono votou na foto **e** na imagem gerada (#1044): a foto de hoje teve erro grave em 5; a imagem gerada de hoje, em 1.

Gerar não é vitória automática: o rotulador marcou erro grave em 4 das 7 imagens geradas, todas por texto escrito dentro da imagem ("GIVE UP" numa pedra, um cartaz "Fairness"). O dono não marcou essas como graves. Fica a dúvida de régua: texto dentro da imagem gerada é erro?

**Regra proposta:**

1. **Concreto:** só busca. O teto foi 17 de 17; gerar é gastar à toa.
2. **Abstrato:** busca com as consultas novas; gera se o juiz não achar foto com nota 75 ou mais.
3. **Expressão:** a mesma regra, mas sem a consulta da palavra ao pé da letra. Se o dono preferir simplicidade, gerar direto: metade das expressões não tem foto boa de jeito nenhum.
4. **A classe sai do texto do Cartão** (um campo a mais). Hoje a guarda de abstrato (`image_guard.py`) só conhece inglês e fica desligada em russo.
5. **O corte do juiz sobe de 55 para perto de 75.** Hoje o juiz aceita foto em 49 de 50 Cartões e a imagem gerada nunca acontece (0 em 70 Cartões, #1036). Subir o corte liga a geração, e ela custa caro: veja o custo abaixo.

**Cache por palavra.** Guardar a foto escolhida por (Termo, sentido, Idioma) e reusar:

- **Na máquina da pessoa:** barato, sem servidor, e resolve o Termo minerado de novo.
- **Entre pessoas:** pede um lugar comum na Nuvem (hoje só as Frases sobem, ADR 0002) e uma regra para o sentido (a mesma palavra tem sentidos diferentes em Frases diferentes). O que se poupa em dinheiro é pouco (o juiz barato custa ~US$ 0,0014, mas uma imagem gerada custa US$ 0,062: o cache de imagem gerada é o que mais poupa); o ganho seria qualidade, se a foto do cache for uma que alguém aprovou. Sem dado de quanto os Termos se repetem entre pessoas, não dá para estimar o acerto do cache. Só depois de medir a repetição.
- **Nunca no cache comum:** quadro ou áudio de vídeo (direitos).

## O que os apps parecidos fazem

| App | Imagem do cartão |
|---|---|
| asbplayer (extensão do navegador) | Não busca foto: tira o **quadro do vídeo** e grava o **áudio da fala** no cartão. |
| mpvacious (script do mpv, ~900 estrelas) | O mesmo, com vídeo local: quadro e áudio do trecho da legenda. |
| word2card | A IA escreve as consultas e busca no Pexels; a pessoa confere. |
| fluency-by-anki-script | Abre o Google Imagens e a pessoa escolhe. |
| VocabWeave (Obsidian) | Gera a imagem com IA quando a pessoa aperta o botão, e ela revê antes de gravar. |
| Vocabulary-built-on-Interest | Põe uma "imagem relacionada" trazida por um raspador da web (Apify). |

Ninguém ali faz o que o PerpetualMiner faz (buscar sozinho e um juiz escolher). Os de mineração em vídeo usam a própria cena; os de lista de palavras deixam a pessoa escolher ou conferir, ou geram a imagem.

## Custo estimado por Cartão

Números de partida, todos medidos em outras tarefas do mapa:

- Cartão de hoje: US$ 0,0173; o texto é US$ 0,0049 e o juiz US$ 0,0124 (#1036).
- Juiz barato com miniatura: US$ 0,00079 para 13,5 fotos (#1043), ou ~US$ 0,0014 para 24.
- **Imagem gerada de hoje: US$ 0,062 cobrados** por imagem (#1036; o motor registra US$ 0,013, e o registro está errado).
- Imagem com `quality: low`: US$ 0,006. No voto do dono (#1044, 5 pares) ela ganhou 1, empatou 1 e perdeu 3: não passou.
- Câmbio de R$ 5,71.

| Caminho | Imagem, por Cartão | Total por Cartão | Estado |
|---|---:|---:|---|
| Hoje | US$ 0,0124 | US$ 0,0173 (R$ 0,10) | medido |
| Juiz barato, miniatura, 24 fotos | US$ 0,0014 | US$ 0,0063 (R$ 0,04) | estimado do medido |
| + 6 consultas × 4 fotos | US$ 0,0014 | US$ 0,0063 | mesma conta: continuam 24 fotos, e a busca é grátis |
| + consultas do motor e novas juntas (48 fotos) | US$ 0,0028 | US$ 0,0077 | estimado |
| + gerar quando não há foto com nota 75, com a imagem de hoje (28% a 55% dos Cartões) | US$ 0,019 a 0,035 | **US$ 0,024 a 0,040** (R$ 0,14 a 0,23) | estimado |
| O mesmo, com a imagem `low` (que não passou no voto) | US$ 0,003 a 0,005 | US$ 0,008 a 0,010 | estimado |
| Gerar sempre para abstrato e expressão (66% do conjunto), imagem de hoje | US$ 0,041 | US$ 0,046 (R$ 0,26) | estimado |

Os 28% são o teto (o juiz acha toda foto boa que existe); os 55% supõem que ele ache 63% delas, como o juiz de hoje achou.

**O que a conta diz:**

- **A regra de gerar sai cara.** Com a imagem de hoje, o Cartão fica de 1,4 a 2,3 vezes mais caro do que é hoje, e 4 a 6 vezes mais caro do que o Cartão com juiz barato. Cada Cartão que a busca resolve poupa US$ 0,06.
- Por isso a busca melhor vem primeiro, e a regra de gerar depende de uma imagem barata que passe no voto do dono. Sem ela, é uma decisão de dinheiro: pagar ~US$ 0,02 a mais por Cartão para os abstratos e as expressões terem imagem certa.
- A mistura de classes no uso real não é conhecida: o conjunto de teste tem um terço de cada por desenho. Com mais concretos, tudo fica mais barato.

## Recomendação, em ordem

1. **Trocar as consultas do texto do Cartão** por 6 curtas do sentido (objeto ou ação, sinônimo, símbolo, outra forma de dizer, e mais duas variações dessas), sem a palavra ao pé da letra quando for expressão, e sem "pessoa/rosto" e "cena larga". Buscar 4 fotos de cada. Custo zero; teto de 27 para 36 de 50.
2. **Juiz barato com miniatura** (já medido no #1043): tira 89% do custo do juiz. Com ele, o resto fica barato.
3. **Subir o corte do juiz e ligar a regra de gerar** por classe, com a classe vinda do texto do Cartão. É aqui que abstrato e expressão melhoram de verdade, e é aqui que o Cartão encarece: só depois de uma imagem barata passar no voto, ou com o dono aceitando pagar ~US$ 0,02 a mais por Cartão.
4. **Guardar licença e autor** e, se o app for vendido com as fotos, pedir só licença comercial (custa 2 Cartões em 50).
5. **Cache na máquina da pessoa** por Termo e sentido.
6. **Não fazer agora:** Commons por texto, Unsplash/Pexels/Pixabay, embedding, cache entre pessoas.

## Tickets propostos (não criados)

1. **Motor: 6 consultas curtas do sentido, 4 fotos de cada.** Mudar a instrução das consultas nos prompts do Cartão e os limites em `image_pipeline.py` (hoje 8 por consulta, 24 no total). Pronto quando o voto do dono na página desta pesquisa, ou num novo par com o motor de verdade, mostrar a foto nova empatando ou ganhando.
2. **Motor: a classe do Cartão no texto** (concreto, abstrato, expressão), no lugar da guarda só-inglês, valendo para ru.
3. **Rodada paga pequena: o caminho inteiro.** Busca nova + juiz barato, contra gerar, contra o misto com corte 75, nos 50 Cartões, com voto do dono. Estimativa: US$ 0,07 de juiz, ~US$ 2,00 de imagens (33 Cartões a US$ 0,062), mais o juiz forte; cabe em US$ 4. Ela calibra o corte na escala do juiz barato, que não é a do rotulador grátis.
4. **Motor: corte do juiz e regra de gerar**, depois do ticket 3.
5. **Motor: gravar licença e autor da foto no Cartão**, e a opção "só licença comercial".
6. **Motor: cache local da foto por Termo e sentido.**
7. **Decisão do dono: texto dentro da imagem gerada é erro grave?** Se for, o prompt da imagem precisa proibir texto.
8. **Experimento: o quadro da cena como imagem do Cartão**, de preferência no lugar da imagem gerada. Primeiro a captura no Chrome do dono em 5 sites (zero API, ~30 min dele), depois um voto cena contra foto. Medido com filme livre: o quadro é boa imagem em 1 de 44 falas pela régua do juiz, então não entra entre as fotos do juiz. Detalhes em `busca-de-imagem-ideias-do-dono.md`.
9. **Experimento: o áudio da cena** (depois do 8; ganho em autenticidade, não em dinheiro). Medido: com 0,25 s de folga o Termo se ouve em 33 de 44 trechos.

## Limites desta medição

- **O rotulador é uma IA grátis, não o dono.** No corte 75, uma em cada três fotos que ele chama de boa o dono tinha marcado como grave (4 de 12). Os números absolutos são otimistas; a comparação entre estratégias usa a mesma régua e vale. O voto na página dá o número de verdade.
- **Teto não é escolha.** Não paguei juiz para escolher nas listas novas. Na página de voto, quem escolhe é o próprio rotulador.
- **O motor de verdade só foi medido em 20 Cartões**, com 2 concretos.
- **50 Cartões:** diferença de 2 ou 3 Cartões é ruído.
- **O embedding só viu as 4 primeiras fotos de cada consulta** (2.309 fotos): as 8,6 mil levariam horas nesta máquina.
- **O modelo grátis nunca respondeu "gerar"** quando perguntei se o Cartão pedia foto ou imagem gerada: essa pergunta direta não serve de regra.
