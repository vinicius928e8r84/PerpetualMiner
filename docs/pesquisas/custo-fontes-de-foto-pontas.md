# #1037: pontas abertas da pesquisa de fontes de foto (rascunho da retomada)

Complemento de `docs/pesquisas/custo-fontes-de-foto.md` (commit 1a2744e, branch `research/fontes-de-foto`). A pesquisa original já foi publicada no #1037 e o ticket já está fechado; este arquivo guarda só o que a retomada mediu antes de ser parada. Tudo lido e testado em 2026-12-10, com chamadas anônimas ao Openverse.

## 1. Efeito de `category` e `size` no Openverse (testado; antes dava 504)

Consultas "apple tree", "mango" e "sleeve", 20 resultados, `mature=false`:

- **Sem filtro, 19 de 20 resultados vêm sem `category`** (só 1 marcada `photograph`), todos do Flickr.
- **`category=photograph`** devolve só os marcados: a lista muda quase toda (1 de 20 em comum com a busca sem filtro) e a precisão não melhora a olho ("mango" trouxe tiramisu, mousse e salada; "sleeve" trouxe tatuagem e capa de disco). Não serve como filtro de qualidade.
- **`size=large`** troca a fonte: os 20 vêm do Wikimedia (largura mediana 2255 a 3072 px, contra 768 a 1024 sem filtro), sem nenhuma licença NC ou ND nas três consultas (sem filtro: 9 a 13 de 20 eram NC ou ND). Os sentidos continuam misturados ("sleeve" trouxe insígnia de ombro e capa de álbum).
- **`size=medium`** não muda quase nada (Flickr, 1024 px).
- **Teto de resultados anônimos:** `result_count` 240 e `page_count` 12 em todas. O schema diz que a paginação anônima é limitada em tamanho de página e em profundidade, e que o usuário autenticado tem a mesma profundidade, com páginas maiores (https://api.openverse.org/v1/schema/, tag `auth`, seção "Pagination").
- Cabeçalhos: `x-ratelimit-limit-anon_burst: 100/min`, `anon_sustained: 1000/day` (confere com o arquivo original).

## 2. Yandex (não fechado)

- As páginas de preço e de busca de imagem do Search API (`yandex.cloud/en/docs/search-api/...`, agora sob o Yandex AI Studio, `aistudio.yandex.ru/docs/en/search-api/...`) continuam pedindo captcha ("Verification").
- O repositório público da doc (github.com/yandex-cloud/docs, `en/_includes/search-api-limits.md`) dá as cotas: busca de imagem por texto, 10.000 pedidos por hora e 10 por segundo; até 250 resultados por pedido. O preço não está no repositório (não achado).
- Falta: preço, licença das imagens devolvidas e se pode guardar cópia. Como as outras buscas na web, deve devolver imagens de terceiros sem licença, mas isso não foi lido.

## 3. Ainda não feito

- Preço do Vertex AI `multimodalembedding@001`.
- Termos do ImageNet.
- Comentário complementar no #1037 com estas pontas.
