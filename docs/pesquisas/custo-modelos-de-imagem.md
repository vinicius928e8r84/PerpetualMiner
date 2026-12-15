# Imagem do Cartão: modelos muito baratos e bons, inclusive chineses

Pesquisa do ticket #1039, do mapa "PerpetualMiner agêntico e Cartão 100x mais barato" (#1035). A pergunta: que modelos ilustram um Termo num Cartão (cena simples, sem texto na imagem, até 1024 px) por uma fração dos cerca de US$ 0,013 que o motor estima hoje, e quanto custam 50 imagens de cada um num benchmark.

Hoje: 2026-12-10. **Todo preço, limite e trecho de licença foi lido hoje** na página oficial indicada entre colchetes ([Fontes](custo-modelos-de-imagem-fontes.md)). Nada foi gerado, nenhuma conta foi criada e nenhuma API paga foi chamada. Câmbio do BCE de 2026-12-10 [F35]: US$ 1 = R$ 5,71, e ¥ 1 = US$ 0,150.

**Complemento (2026-12-10, à noite):** as lacunas da primeira versão ("O que não conferi") foram fechadas com fontes [F41]–[F51]: o preço em 1024² na Runware, os termos de saída de BytePlus, Alibaba, Ideogram, Stability, Runware e Cloudflare, os filtros da BFL, da Recraft e da Ideogram, e o `complexity` da OpenAI. O que mudou: o FLUX 3 Image Klein sai a US$ 0,0024 na Runware (não 0,009), a API da Ideogram exige "Powered by Ideogram" e a marca deles na tela onde se gera, o `complexity` não existe no modelo de hoje do motor, e a Recraft aceita o mesmo pedido que o motor já manda. A shortlist cai para cerca de US$ 1,35.

## Resposta curta

1. **Existe imagem a 1/10 do preço de hoje (US$ 0,01317 estimado [F1]), e é de modelo aberto:** FLUX.2 [klein] 4B (Apache-2.0) a US$ 0,0011 por imagem 1024² na Runware [F17] e 0,00115 na Cloudflare [F18]; FLUX.1 [schnell] a 0,0006–0,002 [F18][F14][F15]; Z-Image-Turbo (Tongyi-MAI, da Alibaba, Apache-2.0) a 0,0015–0,005 [F17][F12][F13].
2. **Os chineses fechados não barateiam nada:** Seedream [F8], Qwen-Image 2.x/3.0 e Wan [F9], Hy-Image [F10] e Kling [F11] custam US$ 0,014 a 0,04 na API oficial. Isso fica no nível do `medium` da OpenAI. O ganho chinês vem dos **pesos abertos** (Z-Image-Turbo, Qwen-Image, ERNIE-Image-Turbo, Kolors) servidos por terceiros.
3. **O passo mais barato não precisa de fornecedor novo.** O motor não manda `quality`, então vale o padrão `auto` e o modelo escolhe [F2]. `low` custa US$ 0,00588 em 1024² e 0,00321 em 1024×640; `high` custa 0,05268, 4x a estimativa de `medium` [F1]. Isso pode explicar a desconfiança do dono de que a imagem sai mais cara "pelo menos às vezes" (#1035).
4. **GPU alugada só compensa em lote.** A RunPod cobra o *cold start* (carregar o modelo na GPU) [F20]. Para gerar "quase nunca", uma API por imagem a US$ 0,001 sai mais barata e dá menos trabalho.
5. **A conta dos 100x:** mesmo a US$ 0,001, gerar imagem em todo Cartão estoura a meta de US$ 0,0003 por Cartão inteiro (#1035) em 3x. Gerando em 1 de cada 10 Cartões, a imagem pesa cerca de US$ 0,0001 por Cartão. A meta depende da busca de foto, não só do modelo.
6. **A shortlist tem 7 modelos** ([shortlist](custo-modelos-de-imagem-shortlist.md)). As 50 imagens de cada um somam cerca de **US$ 1,35 (R$ 7,71)** com o FLUX 3 Image Klein na Runware, ou US$ 1,70 (R$ 9,70) com ele na BFL ou na fal.
7. **A Ideogram cobra uma marca na tela:** a API exige "Powered by Ideogram" e a marca deles onde a imagem é gerada [F44]. **A Recraft** (US$ 0,007) aceita o mesmo pedido que o motor já manda, só trocando a `base` [F51]; falta provar.

## O que o motor faz hoje

`engine/config.json` pede `gpt-image-2.5-flare` em `1024x1024`, e `engine/openai_http.py` (`imagem`) manda só `model`, `prompt`, `n` e `size` (lido em `origin/main`). Sem `quality`, Flare usa `auto` [F2]. O `complexity` (planejar mais antes de desenhar; sem ele, `high`) só existe no GPT-Image-2.6, não no 2.5 Flare do motor, e "has no separate fee" [F2][F41b]. Que qualidade o `auto` escolhe para os prompts do motor, a OpenAI não diz ("`auto` depends on the generated image" [F2]): só o `usage` real responde, e é o que a medição #1036 grava. O US$ 0,01317 de `engine/precos.json` supõe `medium`. A resposta traz `usage` com os tokens reais [F2].

## As partes

- [Preço e tempo de cada modelo](custo-modelos-de-imagem-precos.md): fornecedores com modelo próprio, modelos abertos servidos por terceiros, tempo de geração e GPU alugada (RunPod).
- [Licença, região e filtro](custo-modelos-de-imagem-termos.md): de quem é a imagem gerada, onde chamar e o filtro de conteúdo de cada um.
- [Shortlist do benchmark e o que muda no mapa](custo-modelos-de-imagem-shortlist.md): os 7 candidatos com o custo de 50 imagens, o que isto revela para o mapa e o que não conferi.
- [Fontes](custo-modelos-de-imagem-fontes.md): F1 a F51.
