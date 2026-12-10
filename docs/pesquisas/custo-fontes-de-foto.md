# Onde achar fotos melhores que a busca de hoje: fontes, licenças, limites e preço

Pesquisa do ticket #1037, do mapa "PerpetualMiner agêntico e Cartão 100x mais barato" (#1035). Só pesquisa: nenhuma conta criada, nenhuma API paga chamada, nenhum dado do dono. Os testes foram chamadas anônimas às APIs grátis do Openverse, do Wikimedia Commons e do Wikidata, com palavras de exemplo ("apple tree", "maçã", "manga", "esperança").

Todas as fontes foram lidas em **2026-12-10**. Cada afirmação aponta para uma delas, por exemplo [OV1], e a lista está no fim. "Testado" marca o que eu mesmo rodei.

## Resposta curta

**Fique com o Openverse, acrescente o Wikimedia Commons buscando pelo conceito do Wikidata, e corte o custo do juiz antes de pensar em fonte paga.** Em ordem de custo:

1. **Mandar ao juiz a miniatura** do Openverse (600 px) e baixar inteira só a vencedora: até ~11x menos tokens de imagem por foto [OA1]. Falta o benchmark do juiz confirmar que ele acerta igual.
2. **Pedir ao texto do Cartão um conceito desambiguado** (rótulo em inglês, categoria e termo do Wikidata) e, para substantivos concretos, buscar no **Commons por `haswbstatement:P180=<Q-id>`** ("mostra este conceito") e pela imagem principal do conceito (P18). É grátis, sem chave, e separa os sentidos: testado, "manga" por texto deu fruta e quadrinhos meio a meio; por Q169 deu só a fruta.
3. **Filtrar de graça antes do juiz** pelas etiquetas de máquina com confiança que o Openverse já devolve e por `category=photograph`, com menos consultas: parar quando uma candidata passar.
4. **Gravar a atribuição no Cartão** (o `attribution` pronto do Openverse; `Artist`, `LicenseShortName` e link no Commons). Hoje ela se perde.
5. **Reordenar por embedding** (Gemini Embedding 2, US$ 0,00012 por imagem [GM2]) só se 1 a 3 não bastarem; pede chave, então roda fora do motor (ADRs 0047 e 0050).

**Ficam de fora, pelas regras de cópia:**
- **Unsplash:** obriga a exibir pelo link deles [US3].
- **Pixabay e Pexels:** proíbem uso automático em massa ou cópia sistemática [PB1][PX3].
- **Brave:** proíbe guardar resultados [BR3].
- **Bing:** desligado em 2025-08-11 [BI1].
- **Google Custom Search:** fechado a cliente novo e encerrado em 2027-01-01 [GO1].
- **Busca na web em geral:** devolve imagens sem licença.

## O que o motor faz hoje (código)

- `engine/google_images.py`:
  - chama `GET api.openverse.org/v1/images/?q=…&page_size=<limite>&license_type=all&mature=false`;
  - é anônimo, com o User-Agent `PerpetualMiner/1.0 (Anki flashcard generator)`;
  - baixa a imagem **inteira** (até 25 MB).
- `engine/config.json` (`image_judge`): até 8 candidatas por consulta, 24 por Cartão, 8 consultas.
- `engine/image_judge.py`: manda cada candidata ao `gpt-4.1-mini` como `data:` URL da foto cheia, sem `detail`.
- `engine/image_queries.py`: tira as consultas dos campos "Image Search Query", "Google Image Search", "Simple meaning" e "Back", com janelas de 4, 3 e 2 palavras. Em russo, só usa variantes em inglês.
- A foto vencedora é copiada ao Cartão. Título, autor e licença vão só ao prompt do juiz, **não ao Cartão**.

## Comparação das fontes

"Chave": pelo ADR 0047 o motor não vê credencial. Fonte com chave pede ou uma conta por pessoa (mais fricção) ou um serviço nosso no meio.

| Fonte | Preço | Limite grátis | Chave | Guardar cópia no Cartão | Miniatura | Idiomas | Filtro adulto |
|---|---|---|---|---|---|---|---|
| **Openverse** (hoje) | grátis [OV2] | anônimo: 100/min, 1.000/dia, 20.000 miniaturas/dia (cabeçalhos da resposta, testado); `page_size` até 20 (pedir 50 deu 401, testado) [OV3] | nenhuma; token grátis dá limite "um pouco maior" [OV3] | conforme a licença de cada foto (CC ou domínio público); traz licença, autor e `attribution` [OV1] | `/thumb/`: 600×445, 116 KB (testado) | busca em título, etiquetas e descrição [OV4] | `mature=false` (já usado) [OV1] |
| **Wikimedia Commons** | grátis | 200/min com User-Agent identificado, 10/min sem [WM3]; pedidos em série [WM1] | nenhuma; User-Agent com contato [WM1][WM2] | licença por arquivo no `extmetadata` (`LicenseShortName`, `Artist`, `AttributionRequired`) [WM4] (testado: PD, CC0, BY, BY-SA) | larguras padrão de 20 a 3840 (330, 500, 960…) [WM5] | qualquer um; expande pelos rótulos do Wikidata [WM6] ("maçã" deu maçãs, testado) | **nenhum**: "não é censurado" [WM7]; `list=search` não tem parâmetro (testado) |
| **Pexels** | grátis | 200/h e 20.000/mês por chave; ilimitado a pedido, com atribuição [PX1] | conta [PX1] | licença sem crédito obrigatório [PX2]; proíbe cópia "em massa, em grande escala ou sistemática" sem permissão [PX3]; pede link ao Pexels [PX1] | `tiny` 280×200, `medium` 350 de altura [PX1] | 28 locales, com `pt-BR`, `es-ES`, `ru-RU` [PX1] | sem parâmetro [PX1] |
| **Pixabay** | grátis | 100 por 60 s por chave; cache de 24 h obrigatório [PB1] | conta [PB1] | sem crédito; não vender a imagem "sozinha" [PB2]; manda **baixar** (link permanente proibido), mas é "para pedidos humanos reais", sem "downloads sistemáticos em massa" [PB1] | 150 px; 180/340/640 [PB1] | 26 `lang`, com `pt`, `es`, `ru` [PB1] | `safesearch`, desligado por padrão [PB1] |
| **Unsplash** | grátis | demo 50/h; produção a pedido [US1] | app registrado [US1] | licença sem crédito [US2], mas a API **exige o link deles** "em todos os usos" [US3], atribuição com link [US4] e uso "não automatizado" [US5] | 200 e 400 px [US1] | fora do inglês em beta, por e-mail [US1] | `content_filter` low/high [US1] |
| **Flickr** | grátis; uso comercial pede aprovação [FL1][FL2] | 3.600/h por chave, somando todos os usuários [FL1] | chave [FL1] | proíbe guardar fotos "fora de períodos razoáveis" [FL2] | 150 (quadrado), 240, 320, 400, 640 [FL4] | texto livre [FL3] | `safe_search`; sem login, só seguro [FL3] |
| **Brave** (imagens) | US$ 5 por 1.000 [BR1] | US$ 5 de crédito/mês (~1.000); cartão obrigatório [BR1] | conta paga [BR1] | **proibido** guardar além do transitório [BR3]; guardar pede plano próprio [BR1]; imagem de terceiros, sem licença [BR3] | 500 px [BR2] | `search_lang`, `country` [BR4] | `strict` (padrão) / `off` [BR4] |
| **Serper** (Google) | US$ 1,00 a 0,30 por 1.000 [SE1] | 2.500 consultas [SE1] | conta | imagens da web, sem licença [SE1] | a do Google [SE1] | — | — |

Outros, só preço:
- **SerpApi:** 250 buscas/mês grátis; o menor plano é US$ 25 por 1.000/mês [SA1].
- **Tavily:** 1.000 créditos/mês grátis, depois US$ 0,008 a 0,005 por crédito, 1 por busca básica [TV1]; devolve imagens com `include_images` [TV2], sem licença.
- **Google Custom Search:** 100/dia grátis, depois US$ 5 por 1.000, só para quem já é cliente [GO1].
- **Bing:** a Microsoft indica o "Grounding with Bing" dos agentes do Azure, que não entrega o conteúdo bruto, só a resposta do modelo com citações [BI1][BI2].
- **Yandex:** a doc pediu captcha; não li.

### O que pesa para o PerpetualMiner

- **A cópia no Cartão derruba a maioria.** O Anki guarda a imagem na coleção e revisa sem rede. Unsplash, Brave e Flickr direto não deixam guardar [US3][BR3][FL2]. O Pixabay manda baixar, mas veda o uso automático em massa [PB1], que é o da mineração.
- **A web acha mais, sem licença.** Copiar imagem qualquer da web para o Cartão é um risco jurídico. Se alguém assumir, é o dono; esta pesquisa não recomenda.
- **Chave única divide o limite por todos.** Os 20.000/mês do Pexels [PX1] dão ~2.500 Cartões por mês **somando todo mundo**, a 8 consultas por Cartão.
- **Openverse e Commons limitam por cliente.** 1.000 consultas/dia [OV3] dão ~125 Cartões/dia por pessoa. O ToS proíbe várias máquinas para **contornar** o limite [OV2]; cada instalação buscando para a sua pessoa não é isso.
- **O Openverse já cobre Flickr e Commons.** Das ~918 milhões de imagens, ~537 milhões vêm do Flickr, ~266 milhões do iNaturalist e ~91 milhões do Wikimedia [OV5]. O Commons direto acrescenta o que o Openverse não busca: os dados estruturados (P180) [OV4][WM6].

## A licença de quem guarda a cópia no Cartão

| Licença | O que exige | Fonte |
|---|---|---|
| CC0, domínio público | nada | [OV1] |
| **CC BY / BY-SA 4.0** | autor, aviso, licença e link só **se compartilhar** ("Share" = fornecer ao público), "de qualquer forma razoável", até por um link; redimensionar é "modificação técnica" e não cria obra adaptada | [CC1] seções 1, 2(a)(4), 3(a) |
| **CC BY 2.0** (comum no Flickr) | quem distribui ou exibe em público inclui a licença (ou o link) **em cada cópia**, e o crédito | [CC2] seção 4 |
| **CC BY-NC** | "não ter como objetivo principal a vantagem comercial": estudo pessoal cabe, baralho vendido não | [CC3] |
| Pexels, Pixabay, Unsplash | crédito não obrigatório; não vender a imagem sozinha | [PX2][PB2][US2] |

O Cartão de estudo pessoal não compartilha nada com o público. Mas um baralho publicado sim, e aí BY, BY-SA e BY 2.0 cobram crédito e licença em cada cópia. Por isso vale gravar a atribuição num campo ou no verso.

Testado com "apple tree", sem filtro de licença:
- Os 20 primeiros resultados eram todos do Flickr.
- 13 deles eram NC ou ND: 6 BY-NC-ND, 3 BY-NC-SA, 3 BY-ND e 1 BY-NC.
- Os outros eram 4 BY-SA, 2 BY e 1 domínio público.

Para evitar NC e ND, o Openverse aceita `license=cc0,pdm,by,by-sa` [OV1]. Testado: o total continuou em 240 resultados.

## Melhorias sem trocar de fonte

### 1. Miniatura ao juiz

O `gpt-4.1-mini` cobre a imagem com blocos de 32×32 px (até 2048 px de lado e 6.144 blocos) e cobra blocos × 1,62 como tokens de entrada. `low` não muda isso nesse modelo [OA1].

| Imagem | Blocos | Tokens |
|---|---|---|
| Miniatura do Openverse, 600×445 | 19 × 14 = 266 | **431** |
| Foto de 4000×3000, reduzida a 2048×1536 | 64 × 48 = 3.072 | **4.977** |

Com 24 candidatas, são ~10 mil tokens de imagem em vez de até ~119 mil. A miniatura é modificação técnica [CC1], e só a vencedora precisa ser baixada inteira.

### 2. Filtro de graça

- **Etiquetas de máquina.** Cada resultado do Openverse traz `tags` com `name`, `accuracy` e `unstable__provider` (testado). A primeira página de "apple tree" trouxe 84 etiquetas do Clarifai, por exemplo `apple tree` com 0,98. Exigir o rótulo do conceito entre as etiquetas de confiança alta corta candidatas antes do juiz.
- **Filtros que o motor não usa** [OV1]: `category` (`photograph`, `illustration`, `digitized_artwork`), `aspect_ratio`, `size`, `extension`, `source`/`excluded_source`, `filter_dead`, `tags`, `title`. O efeito de `category` e `size` ficou sem medir: o Openverse respondeu 504.
- **Aspas** dão busca exata, sem stemming. O título pesa 10.000 vezes mais que a descrição [OV4], e "apple tree" entre aspas evita resultados que só têm "apple".

### 3. Consulta como conceito

**A ambiguidade de hoje (testado):**
- "manga" no Commons: entre as 8 primeiras, 4 de fruta e 4 de quadrinhos;
- "яблоко": trouxe também o partido Yabloko.

**Proposta.** A chamada de texto que já existe devolve, sem chamada nova:
- **um rótulo em inglês e uma categoria** do sentido na Frase, como "mango (fruit)" ou "sleeve (garment)";
- **o termo do Wikidata** no Idioma da Frase.

O motor então faz `wbsearchentities` (grátis) e escolhe o Q-id cuja descrição bate com a categoria. Não peça o Q-id direto ao modelo: um número sem conferência pode estar errado. Testado com `language=pt`, "manga" devolveu `Q8274` "banda desenhada japonesa", `Q169` "fruto da mangueira" e `Q256458` "manga (roupa)", entre outros.

**Com o Q-id escolhido (testado):**
- **Commons, `haswbstatement:P180=Q169`:** 3.206 arquivos, e os 5 primeiros eram fruta, corte, alguém comendo e flor da mangueira, nenhum de quadrinhos.
- **Commons, `P180=Q256458`:** 554 arquivos, de mangas de roupa.
- **Imagem principal (P18 do Wikidata):** Q89 (maçã) tem 4, Q169 tem 2, Q256458 tem 1. São fotos escolhidas pela comunidade; para substantivos concretos, são candidatas quase certas para mandar ao juiz junto das outras.

**Limite:** para abstratos, a marcação é rala. "esperança" (Q190507) tem 26 arquivos com P180, e a P18 é uma alegoria pintada (testado). Aí o caminho continua sendo a consulta de cena e, no fim, gerar.

## Busca semântica e bases marcadas por conceito

- **Nenhuma fonte grátis busca por embedding.** O Openverse ordena por relevância de texto [OV4]. O MediaSearch do Commons usa categorias, dados estruturados e rótulos do Wikidata [WM6]: já é por conceito.
- **Reordenar por embedding** (texto "o Termo no sentido da Frase" contra a miniatura):
  - **Gemini Embedding 2:** põe texto e imagem no mesmo espaço, em mais de 100 idiomas [GM1].
  - **Preço:** US$ 0,00012 por imagem e US$ 0,20 por milhão de tokens de texto no plano pago, ou seja, ~US$ 0,0029 por Cartão com 24 candidatas. No plano grátis não custa nada, mas os dados são usados para melhorar os produtos do Google [GM2].
  - **Vertex AI:** o `multimodalembedding@001` faz o mesmo [GM3]; não li o preço.
  - **Onde roda:** pede chave (ADR 0047) e não cabe no motor só com a biblioteca padrão (ADR 0050). Iria na extensão, que já tem a Chave do Gemini, ou no serviço da IA do produto (#1046).
  - **CLIP local** dentro do Anki está fora do ADR 0050.
- **Bases marcadas:**
  - **Wikidata + Commons:** P18 e P180, a recomendação acima.
  - **Open Images V7:** ~9 milhões de imagens com etiquetas em 20.638 classes, "listadas como CC BY 2.0", sem garantia [OI1]. É um arquivo para baixar e hospedar, não uma API; não compensa diante do Commons.
  - **ImageNet:** a página de download não respondeu; não li os termos.

## Fontes (todas lidas em 2026-12-10)

- OV1 https://api.openverse.org/v1/schema/ e respostas de `/v1/images/` (testado)
- OV2 https://docs.openverse.org/terms_of_service.html
- OV3 https://docs.openverse.org/api/reference/authentication_and_throttling.html e cabeçalhos `X-RateLimit-*` (testado)
- OV4 https://docs.openverse.org/api/reference/search_algorithm.html
- OV5 https://api.openverse.org/v1/images/stats/
- WM1 https://www.mediawiki.org/wiki/API:Etiquette
- WM2 https://wikitech.wikimedia.org/wiki/Robot_policy
- WM3 https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits
- WM4 https://www.mediawiki.org/wiki/API:Imageinfo e `generator=search` com `iiextmetadata` (testado)
- WM5 https://www.mediawiki.org/wiki/Common_thumbnail_sizes
- WM6 https://commons.wikimedia.org/wiki/Commons:Media_search; `haswbstatement` no Commons, `wbsearchentities`/`wbgetentities` no Wikidata (testado)
- WM7 https://commons.wikimedia.org/wiki/Commons:Project_scope#Censorship
- PX1 https://www.pexels.com/api/documentation/
- PX2 https://www.pexels.com/license/
- PX3 https://www.pexels.com/terms-of-service/
- PB1 https://pixabay.com/api/docs/
- PB2 https://pixabay.com/service/license-summary/
- US1 https://unsplash.com/documentation
- US2 https://help.unsplash.com/en/articles/2612315 (unsplash.com/license deu bloqueio anti-robô)
- US3 https://help.unsplash.com/en/articles/2511271-guideline-hotlinking-images
- US4 https://help.unsplash.com/en/articles/2511315-guideline-attribution
- US5 https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines
- FL1 https://www.flickr.com/services/api/misc.api_keys.html, https://www.flickr.com/services/developer/api/
- FL2 https://www.flickr.com/services/api/tos/
- FL3 https://www.flickr.com/services/api/flickr.photos.search.html
- FL4 https://www.flickr.com/services/api/misc.urls.html
- BR1 https://brave.com/search/api/, https://api-dashboard.search.brave.com/app/plans
- BR2 https://api-dashboard.search.brave.com/documentation/services/image-search
- BR3 https://api-dashboard.search.brave.com/terms-of-service (restrições de uso; conteúdo de terceiros)
- BR4 https://api-dashboard.search.brave.com/api-reference/images/image_search
- GO1 https://developers.google.com/custom-search/v1/overview
- BI1 https://learn.microsoft.com/en-us/lifecycle/announcements/bing-search-api-retirement
- BI2 https://learn.microsoft.com/en-us/azure/ai-foundry/agents/how-to/tools/bing-grounding
- SE1 https://serper.dev/ (preços e exemplo de resposta de imagens)
- SA1 https://serpapi.com/pricing
- TV1 https://docs.tavily.com/documentation/api-credits
- TV2 https://docs.tavily.com/documentation/api-reference/endpoint/search
- CC1 https://creativecommons.org/licenses/by/4.0/legalcode.txt
- CC2 https://creativecommons.org/licenses/by/2.0/legalcode
- CC3 https://creativecommons.org/licenses/by-nc/4.0/legalcode.txt
- OA1 https://platform.openai.com/docs/guides/images-vision (blocos e multiplicadores)
- GM1 https://ai.google.dev/gemini-api/docs/embeddings
- GM2 https://ai.google.dev/gemini-api/docs/pricing
- GM3 https://cloud.google.com/vertex-ai/generative-ai/docs/embeddings/get-multimodal-embeddings
- OI1 https://storage.googleapis.com/openimages/web/factsfigures_v7.html
