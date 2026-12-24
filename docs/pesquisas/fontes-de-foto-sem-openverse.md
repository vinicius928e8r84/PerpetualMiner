# De onde vêm as fotos dos Cartões sem depender do limite do Openverse

Data da pesquisa: 24/12/2026. Ticket #1217 (parte do #1035). Pesquisa, nada foi implementado. Nenhuma conta foi criada, nenhuma chamada paga foi feita e nenhuma busca foi feita no Openverse.

## Resposta curta

1. O limite do Openverse deixou de ser 1.000 buscas por dia grátis. Sem chave são 10 buscas por dia por IP. Com chave nossa são 10.000 por dia (20.000 no nível ampliado). Isso comporta de 1.666 a 3.333 Cartões novos por dia sem nenhum cache, e de 3.333 a 6.666 no nível ampliado.
2. O que salva é o banco de fotos por Termo e sentido (#1139): com ele, mil pessoas cabem folgadas numa chave comum e dez mil pessoas cabem no nível ampliado. Sem o banco, mil pessoas com 6 buscas já estouram a chave comum.
3. O Wikimedia Commons direto, sem chave, é a melhor segunda fonte: grátis, sem cadastro, 200 pedidos por minuto com User-Agent identificado. No teste, achou foto boa em todos os 5 Termos concretos que olhei.
4. Para guardar a foto dentro do Cartão e vender, a lista curta real é pequena: Openverse (com chave nossa), Commons, e acervos de domínio público (Met, Art Institute of Chicago, Smithsonian, NASA, PD12M), que servem pouco para palavras do dia a dia. Unsplash, Flickr e a API de busca da Brave não entram. Pexels e Pixabay ficam em zona cinzenta (abaixo).
5. Índice próprio (PD12M, 12,4 milhões de fotos de domínio público e CC0) cabe num servidor pequeno só se for comprimido; é trabalho de semanas e hoje não compensa. É o plano para depois.

## 1. Openverse com chave nossa atrás de um servidor

Fontes: termos de uso do Openverse (em vigor desde 5/5/2022, lidos em 24/12/2026), esquema da API (`/v1/auth_tokens/register/`), `api/conf/settings/rest_framework.py` e a PR #5947 do repositório WordPress/openverse.

- Registro: a API tem a rota de registro com nome, descrição e e-mail. A chave só vale cheia depois de verificar o e-mail; sem verificar, fica no limite anônimo.
- Limites: 100 por minuto e 10.000 por dia (modelo `standard`); 20.000 por dia no modelo `enhanced`. Sem chave: 10 buscas de imagem por dia por IP, e a faixa de IPv6 da Cloudflare (2606:54c1::/32) divide 1 busca por minuto. A PR #5947 diz que aplicativos precisam se registrar.
- Nível ampliado: o esquema da API diz "Contact Openverse if you need a higher rate limit". Não há formulário público: o caminho é escrever para o contato de suporte listado na página de ajuda do Openverse (o endereço está na documentação da API, não o copio aqui) explicando o uso. Isso não foi feito (pede decisão do dono, abaixo).
- Termos que pesam aqui: é proibido raspar o catálogo; é proibido usar várias máquinas para driblar limites (uma chave por servidor, não uma chave por usuário nem várias chaves para o mesmo produto); é preciso respeitar a licença de cada obra e dar atribuição às obras CC; a seção 5 reserva o direito de cobrar por uso comercial ou pesado e de alterar ou encerrar o serviço. Uma chave nossa num servidor nosso, com cache, não é raspagem nem burla de limite, mas a cláusula de cobrança é um risco real.
- Cache e cópia: não achei cláusula explícita sobre guardar cópia da foto ou do resultado. Não consegui confirmar com certeza (parte do texto veio truncada na extração). A licença de cada foto (CC) é que autoriza copiar, desde que guardemos atribuição. Recomendo perguntar isso por escrito na mesma mensagem do pedido do nível ampliado.
- O motor roda dentro do Anki e não deve ver credencial (ADR 0047 e 0050): a chave fica no servidor, o motor chama o nosso servidor.

### Cartões por dia (hipótese: cada pessoa cria 2 Cartões novos por dia)

Cada Cartão novo gasta 3 ou 6 buscas (a pesquisa #1043 mostrou que 6 consultas curtas e variadas sobem de 27 para 36 de 50 Cartões com foto boa).

| Chave | Sem banco, 3 buscas | Sem banco, 6 buscas |
|---|---|---|
| Comum, 10.000/dia | 3.333 Cartões/dia | 1.666 Cartões/dia |
| Ampliada, 20.000/dia | 6.666 Cartões/dia | 3.333 Cartões/dia |

Buscas externas por dia para 100, 1.000 e 10.000 pessoas. "Com banco" usa as taxas de acerto da pesquisa `reuso-de-imagens` (de 34% a 61% com 100 pessoas, de 68% a 86% com mil, de 92% a 97% com dez mil; a faixa vai do pior ao melhor idioma). São estimativas de gabinete, não medidas.

| Pessoas | Cartões/dia | Sem banco (3 / 6 buscas) | Com banco (3 buscas) | Com banco (6 buscas) |
|---|---|---|---|---|
| 100 | 200 | 600 / 1.200 | 234 a 396 | 468 a 792 |
| 1.000 | 2.000 | 6.000 / 12.000 | 840 a 1.920 | 1.680 a 3.840 |
| 10.000 | 20.000 | 60.000 / 120.000 | 1.800 a 4.800 | 3.600 a 9.600 |

Leitura: sem banco, a chave comum aguenta cerca de 1.600 pessoas com 3 buscas e 800 com 6. Com banco, aguenta 10.000 pessoas com 3 buscas (4.800 no pior caso) e, com 6 buscas, só no limite (9.600); o nível ampliado dobra essa folga.

## 2. Outras fontes

Colunas: deixa guardar a foto no Cartão e usar comercialmente? Limite e preço. De quem é a chave. Tudo lido em 24/12/2026, salvo onde indicado.

| Fonte | Guardar e comercial | Limite e preço | Chave | Veredito |
|---|---|---|---|---|
| Wikimedia Commons (API direta) | Sim, por foto: cada arquivo tem a sua licença (CC, domínio público); precisa guardar atribuição | Página de limites (nova em 2026, sujeita a mudança): 10 pedidos/min sem identificação; 200/min com User-Agent com contato; 2.000/min com conta; máx. 3 pedidos simultâneos. Grátis | Nenhuma | Lista curta. Mas a busca por texto devolveu "servidor ocupado" muitas vezes aqui (122 respostas ocupadas em 20 Termos); a rota REST `rest.php/v1/search/page` funcionou como reserva |
| Openverse | Sim, por foto, com atribuição | Seção 1 | Nossa | Lista curta |
| The Met (Open Access, v1.1; a v1 foi desligada em 1/10/2026) | Sim, CC0 | Sem chave, sem preço. Só arte e objetos de museu | Nenhuma | Lista curta, só para arte e objetos |
| Art Institute of Chicago | Dados CC0; 60 pedidos/min sem chave | Grátis. Mas as miniaturas IIIF deram 403 daqui, então não consegui baixar | Nenhuma | Fora por ora |
| Smithsonian Open Access | Sim, CC0 (mais de 11 milhões de registros) | Via api.data.gov, 1.000 pedidos/h por chave, grátis. Não testei (pede chave) | Nossa, grátis | Possível, perfil de museu |
| NASA Images | Em geral sim (mídia da NASA não tem direito autoral, mas há ressalvas de uso de imagens de pessoas e logos) | Sem chave. Quase sempre 0 resultados para palavras do cotidiano | Nenhuma | Só espaço |
| iNaturalist | Depende de cada observação (CC0, CC-BY, CC-BY-NC e outras); precisa filtrar a licença. A página de boas práticas deu 403 aqui e não li as regras | Sem chave na leitura. 4 fotos para quase todo Termo concreto, mas só de organismos, muitas fotos ruins | Nenhuma | Possível só para bichos e plantas, com filtro de licença |
| Library of Congress | Muito material de domínio público, direitos variam por item | JSON: 20 pedidos/min, bloqueio de 1 hora se passar. A API devolveu 403 da Cloudflare para o meu teste | Nenhuma | Fora: fotos históricas, limite baixo |
| Europeana | Não consegui ler (API fora do ar daqui, termos 404) | n/d | Nossa | Não avaliada |
| Pexels | Licença deixa usar em apps sem atribuição, mas os termos (20/10/2026) proíbem cópia "em massa, em larga escala ou sistemática" e a redistribuição em outras plataformas | 200 pedidos/h e 20.000/mês; ilimitado se pedir e atribuir bem. Grátis | Nossa | Zona cinzenta: precisa permissão por escrito |
| Pixabay | A documentação manda baixar para o nosso servidor (sem hotlink permanente) e guardar resultados 24 h; proíbe download sistemático em massa. A página da licença deu 403 e não foi lida | 100 pedidos por 60 s por chave. Grátis | Nossa | Zona cinzenta: já tinha sido excluída no #1037 |
| Unsplash | Não: exige hotlink das imagens deles e chamada de download; diretrizes de 27/7/2026 | n/d (não li o limite) | Nossa | Fora |
| Flickr | Não: os termos proíbem guardar fotos além do razoável e exigem licença para app comercial | n/d | Nossa | Fora |
| Brave Search API (imagens) | Não: guardar resultados exige plano personalizado | US$ 5 por 1.000 buscas (inclui US$ 5 de crédito grátis por mês) | Nossa | Fora: 3 a 6 buscas custariam US$ 15 a 30 por 1.000 Cartões e a licença da foto é desconhecida |
| Serper e SerpAPI (resultados do Google) | Não: a licença de cada foto é desconhecida; é cópia de imagens da web | Serper de US$ 1,00 a US$ 0,30 por 1.000 buscas | Nossa | Fora |
| Google Custom Search JSON | Idem | Fechada para clientes novos; encerra em 1/1/2027 | n/a | Fora |

## 3. Algo nosso

- PD12M (Spawning, arXiv 2410.23144): 12,4 milhões de pares foto e legenda, todos CC0 ou domínio público, cerca de 11,3 milhões vindos do Commons. Metadados em Parquet: 2,34 GB. Os vetores (CLIP ViT-L/14, 768 números) vêm prontos; em 16 bits são cerca de 19 GB, em quantização de produto (PQ, estimativa minha) cerca de 1 a 2 GB. As imagens ficam num bucket S3 público; só precisaríamos baixar as escolhidas. A busca por legenda funcionou sem chave (ex.: "wheelbarrow" 2.757 resultados), mas os resultados pendem para desenho, pintura e gravura. No teste, no Termo `wheelbarrow` só houve gravuras e pinturas, e em `squirrel` houve gravuras e uma lata de pasta de amendoim.
- Dumps do Commons: o dump de `mediainfo` tem 164 GB compactado (24/12/2026), o `image.sql.gz` tem 19 GB. Grande demais para servidor pequeno e desnecessário: a busca da API do Commons já cobre.
- Open Images V7: cerca de 9 milhões de fotos e 600 classes com caixas, licença CC-BY por foto, mas os rótulos são fixos (600 classes, 5.827 de pontos): não cobre palavras de estudo em inglês e russo. Não aprofundei.
- Dados abertos do Openverse: não achei dump público do catálogo (e os termos proíbem raspar).
- Banco por Termo e sentido (#1139): guarda a foto escolhida (miniatura de cerca de 100 KB, estimativa). Com 1,2 milhão de Cartões seriam cerca de 120 GB; no Cloudflare R2, a US$ 0,0185 por GB por mês (página de preços lida em 24/12/2026), isso dá cerca de US$ 2,20 por mês, sem custo de saída de dados (egress) e com 10 GB grátis. Com 120 mil Cartões, 12 GB, menos de US$ 1 por mês.
- Servidor: o banco de escolhas, os metadados do PD12M (2,34 GB) e um índice PQ de 1 a 2 GB cabem em uma máquina de 4 GB de RAM e 20 GB de disco (estimativa, não medida). O índice completo em 16 bits (19 GB de vetores) pede 32 GB de RAM.
- Trabalho: o banco por Termo e sentido já está planejado no #1139. O índice de embeddings do PD12M é um trabalho de uma a duas semanas e só ganha foto de domínio público, de estilo de acervo. Não compensa antes de o Openverse cobrar ou limitar.

## 4. Teste pequeno: 20 Termos do conjunto congelado do #1043

Método: 20 Termos (10 de inglês e 10 de russo, entre concretos, abstratos e expressões) em 7 linhas: Commons por Termo (CT), Commons por consultas variadas (CQ), Commons por declaração Wikidata "retrata" P180 (CP), PD12M por legenda (PD), Met, NASA e iNaturalist. Pedi 8 a 12 fotos por linha e montei folhas de miniaturas. Julgamento a olho feito por mim só em 5 Termos concretos (wheelbarrow, kettle, squirrel, bruise, сугроб). Os outros 15, inclusive todos os abstratos e as expressões, só tiveram contagem de candidatas, sem julgamento visual. Isto é amostra pequena, não medida do ponto de vista estatístico.

Resultado nos 5 julgados:

- Commons achou foto boa nos 5 (CT e CQ em todos). A declaração P180 acertou em squirrel, bruise e сугроб, mas em `kettle` caiu no sobrenome "Kettle" e em `ёжик` caiu em uma pessoa homônima (Ron Jeremy): a busca por P180 pelo texto do Termo erra por sentido. É por isso que o sentido do Termo precisa vir antes (ADR 0051).
- PD12M deu foto boa só em kettle e squirrel; em wheelbarrow só desenho e gravura, em сугроб nada de neve em monte.
- Met: só objetos de arte (jarras de prata para "kettle", um bule de porcelana de esquilo). Útil quase nunca.
- iNaturalist: só serve para bichos, e as fotos eram fracas. NASA: 0 a 4 resultados e inúteis (esquilo: fotos de políticos).
- Abstratos e expressões: Commons devolve 7 a 8 resultados por busca mas só por texto de arquivo, quase certo de serem irrelevantes (P180 devolveu 0 ou um item errado, como o álbum "Nostalgia" de Annie Lennox). Não julguei a olho; o #1043 já tinha achado 0 ganhos do Commons nessa mesma amostra, e a conclusão é a mesma: abstrato e expressão pedem geração de imagem, não mais fontes de busca.

Scripts de teste ficaram fora do repositório (a regra do repositório proíbe Python nele).

## 5. Combinação sugerida (ordem)

1. Banco por Termo e sentido (acerto: sem custo e sem busca).
2. Openverse com a chave nossa (3 buscas; mais 3 se não houver foto boa).
3. Commons direto, com User-Agent identificado e no máximo 3 pedidos simultâneos, e Wikidata P180 só depois de o sentido estar resolvido.
4. Só para bichos e plantas: iNaturalist com filtro de licença.
5. Imagem gerada (paga) para abstratos, expressões e o que sobrar sem foto.

## 6. O que muda nas pesquisas anteriores

- #1037 (`custo-fontes-de-foto`): a conclusão "ficar com Openverse e somar Commons" continua certa, mas a conta de que 1.000 buscas grátis por dia sobravam estava errada: sem chave são 10. O Openverse só é de graça com chave nossa e atrás de servidor, e fica sujeito à cláusula de cobrança.
- #1043 (`busca-de-imagem`): o ganho de 27 para 36 de 50 com 6 consultas custa o dobro de buscas; com chave comum isso derruba a capacidade de 3.333 para 1.666 Cartões por dia sem cache. Só o banco torna as 6 buscas viáveis.
- `reuso-de-imagens`: o banco por Termo e sentido deixa de ser otimização e vira condição para passar de cerca de mil pessoas.
- ADRs 0047, 0050 e 0051: continuam valendo. A chave entra num servidor nosso, o motor no Anki continua sem credencial e só com biblioteca padrão, e a decisão heurística, classificador, foto real, depois gerada, não muda.

## 7. Decisões que só o dono tem

1. Registrar uma chave do Openverse com qual e-mail (um e-mail do projeto, não pessoal).
2. Escrever ao contato de suporte listado na página de ajuda do Openverse (o endereço está na documentação da API, não o copio aqui) pedindo o nível ampliado e perguntando por escrito se guardar a foto e o resultado num banco nosso é permitido, e o que a seção 5 (cobrança) significa para nós.
3. Aceitar o risco de o Openverse passar a cobrar ou limitar, tendo Commons e o banco como reserva.
4. Se vale pedir permissão por escrito à Pexels e à Pixabay (zona cinzenta, mais fotos de estúdio de objetos do dia a dia).
5. Onde fica o servidor e quem paga (cerca de US$ 5 por mês numa máquina pequena mais o R2, estimativa).
