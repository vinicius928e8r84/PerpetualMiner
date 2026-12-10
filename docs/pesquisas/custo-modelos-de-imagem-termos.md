# Imagem do Cartão: licença, região e filtro

Parte da pesquisa do ticket #1039 ([índice](custo-modelos-de-imagem.md)). Os colchetes [Fn] apontam para as [fontes](custo-modelos-de-imagem-fontes.md), todas lidas em 2026-12-10.

## Licença da imagem gerada

- **OpenAI:** "Customer … owns all Output" [F27].
- **Google (Gemini API):** "Google won't claim ownership over that content" [F28]. Toda imagem sai com marca d'água SynthID [F7].
- **Recraft:** "You own the images you create with the API and can use them commercially, except to train AI models" [F21].
- **Tencent (Hunyuan, API):** "您有权自主处理您使用腾讯混元生图服务生成的图像", isto é, o cliente pode dispor da imagem gerada. O cliente deve marcar a imagem como gerada por IA, e o serviço já põe um selo por padrão [F10b].
- **fal:** marca os modelos da shortlist como `license_type: commercial` [F12]. Os termos da fal não dão garantia de originalidade sobre o "Output Content" [F29].
- **Pesos abertos rodados por quem gera** [F25]:
  - FLUX.2 klein 4B, FLUX.1 schnell, Z-Image-Turbo, Qwen-Image, Kolors, ERNIE-Image e CogView4 são **Apache-2.0**.
  - GLM-Image e HiDream são **MIT**.
  - Com essas licenças, a imagem é de quem gera.
- **Pesos com restrição** [F25][F30][F31]:
  - **FLUX.2 klein 9B** tem licença não comercial no Hugging Face [F25].
  - **FLUX 3 Image Klein** sai sob a FLUX Kommunity License, que é fechada a quem não aceitou os termos. Para rodá-lo em produção própria, a BFL vende a licença Builder: 10 mil imagens por mês, um domínio, "Not meant for client use or downstream applications" [F30]. O preço não aparece na página. Pela API da BFL ou de terceiros, isso não se aplica.
  - **HunyuanImage-3.0** sai sob a Tencent Hunyuan Community License, que "does not apply in the European Union, United Kingdom and South Korea" [F31].
- **BFL, licença Builder:** o preço não está na página pública; só aparece no painel da BFL, com conta [F30]. A própria página se contradiz: o cartão do Builder lista "FLUX 3 Image Klein and FLUX.2 [klein] models", e a pergunta frequente diz que ele "only includes our Flux.2 [klein] models". Para um produto que serve outras pessoas, o Builder não serve de todo jeito ("Not meant for client use or downstream applications").
- **Runware:** "you own your Outputs … Runware asserts no ownership", sujeito à licença do modelo usado [F42].
- **Cloudflare (Workers AI):** os Outputs são conteúdo do cliente, que "retain[s] all applicable intellectual property"; os modelos são produtos de terceiros, com os termos de quem os fez [F43].
- **Ideogram:** não reivindica a imagem e cede ao cliente o que tiver sobre ela, uso comercial incluído [F45]. **Mas a API exige** identificar a imagem como feita pelo modelo deles ("e.g., via a 'Powered by Ideogram' tagline") e mostrar a marca da Ideogram "on each page within the Developer Application where Developer enables access to the Ideogram AI Model" [F44, §2.3.1]. No Cartão e no Painel, isso é uma marca de terceiro na tela.
- **Stability:** "we assign to you all of our right, title, and interest (if any) in the Outputs"; vedado apresentar a imagem como feita por pessoa [F47].
- **BytePlus (Seedream):** "you own the Output … BytePlus does not claim ownership"; o cliente cumpre as regras locais de rotular conteúdo de IA [F48, §1.4 e §2.1].
- **Alibaba (Model Studio):** "Model Studio does not claim ownership of any Intellectual Property Rights in the Output"; marcar a imagem (marca d'água ou aviso) só "if required under applicable laws"; vedado usar a saída para treinar produto concorrente [F49, §4.48].

## Onde chamar e restrição de região

- **OpenAI e Gemini API:** o Brasil está na lista de países atendidos das duas [F32][F33].
- **Alibaba Model Studio:**
  - O z-image-turbo só existe em Singapura e Pequim [F9][F34]. O Wan também roda em Frankfurt e na Virgínia [F9].
  - A cota grátis vale "only in the Singapore region" [F9].
  - A URL da imagem vale 24 horas [F34].
- **BFL:** tem endpoint global, UE (`api.eu.bfl.ai`) e EUA (`api.us.bfl.ai`). A imagem expira em 10 minutos [F36].
- **Tencent:** o Hunyuan está migrando para o TokenHub, que pede conta com verificação de identidade [F10c]. É a plataforma da China (`cloud.tencent.com`).
- **SiliconFlow:** o Kolors grátis está na plataforma chinesa (`siliconflow.cn`) [F19]. A internacional (`siliconflow.com`) tem schnell, Z-Image e Qwen-Image [F14].
- **Formato OpenAI:** Together, SiliconFlow e Recraft expõem `POST /v1/images/generations` [F37][F38][F51]. O motor já aceita outra `base` na credencial (`engine/openai_http.py`), então talvez chame esses fornecedores sem adaptador novo. **Não provei.**
  - A Recraft é a que mais encaixa no papel: aceita `model`, `prompt`, `n` e `size`, o `1024x1024` está entre os tamanhos do V4.1 Flash V2, e a resposta padrão traz `url`, que o motor já baixa (`engine/generate_images.py`) [F51]. A `base` seria `https://external.api.recraft.ai`.
- **fal, Replicate e Runware:** não achei restrição de país nas páginas lidas.

## Filtro de conteúdo

Importa porque um Termo pode ser palavrão ou gíria, e um filtro pode recusar o Cartão.

- **OpenAI:**
  - Filtra o prompt e a imagem.
  - O parâmetro `moderation` aceita `auto` (padrão) ou `low` ("less restrictive").
  - A recusa volta como `moderation_blocked`, com o estágio (`input` ou saída) [F2].
- **Google:** marca d'água SynthID em toda imagem [F7]. Não li os limites do filtro de segurança.
- **fal:**
  - `enable_safety_checker` vem ligado por padrão no Z-Image-Turbo, no FLUX.2 klein 4B e no FLUX 3 Klein.
  - Nos dois primeiros, "Disabling it requires account authorization" [F39].
- **BytePlus (Seedream):**
  - Imagem barrada pela moderação não é cobrada [F8].
  - `watermark` vem `true` por padrão e pode ser desligado [F40].
- **Alibaba:** pedido que falha não é cobrado [F9].
- **BFL:** modera a entrada (`Request Moderated`) e a saída (`Content Moderated`), com os motivos (`Violence`, `Sexual Content`, `Self Harm`…). O `safety_tolerance` vai de 0 (mais estrito) até 4 no FLUX 3, 5 no FLUX.2 e 6 no FLUX.1; o padrão é 2 [F50]. Não diz se a saída barrada é cobrada.
- **Recraft:** o filtro barra o prompt com `400` e o código `prompt_is_improper` [F51]. Não achei ajuste nem regra de cobrança.
- **Ideogram:** prompt barrado volta `422` e não é cobrado; imagem barrada volta `200` com `is_image_safe: false` e `url` vazia, **e é cobrada** [F46]. Não achei ajuste do filtro.
- **Tencent:** moderação de texto e imagem sempre ligada, com erros `OperationDenied.TextIllegalDetected` e `FailedOperation.GenerateImageFailed` [F10b].
- **GPU alugada:** nenhum filtro além do que o motor puser.
