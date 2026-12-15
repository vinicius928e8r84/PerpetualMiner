# Áudio em escala: limite e custo da voz quando muitas pessoas usam (#1142)

Hoje: 2026-12-15. **Nada foi gasto:** nenhuma API paga foi chamada, nenhuma conta foi criada, a voz grátis do Google não foi martelada. Só se leram páginas públicas de preço, termos e documentação, e se rodou uma medida local (voz aberta no computador desta pesquisa, sem rede).

Pergunta (ticket #1142): com o caminho B (o serviço nosso paga), qual é o limite da voz grátis, o que acontece quando ele chega, e quanto custa cada alternativa por Cartão, em inglês e em russo, contra a meta de **US$ 0,00006 por Cartão** (US$ 0,06 por 1.000 Cartões)?

## Resposta curta

1. **A voz grátis do Google não tem limite publicado nem termos próprios.** O que existe é um endpoint do Google Tradutor sem documentação, que a biblioteca mais usada para ele (gTTS) diz não ser do Google e poder quebrar sem aviso. Quando se abusa dele, o Google bloqueia o endereço (IP) por um tempo. Não dá para dizer em que escala isso acontece: não há número em fonte nenhuma, e medir exigiria martelar o endpoint.
2. **Hoje o limite se espalha:** cada pessoa chama o Google da própria rede (a extensão direto, a Conexão com o Anki do computador dela). Se a voz mudar para o serviço, todo mundo passa a sair por um endereço só: de 0,09 pedidos por segundo (100 pessoas) a 93 por segundo (100 mil pessoas, 40 Cartões por dia cada), e é esse cenário que quebra. O rascunho do ADR 0067 já manda a voz ficar na máquina da pessoa; esta pesquisa confirma que é a escolha certa enquanto a voz grátis for a de hoje.
3. **Nenhuma API paga chega na meta.** A mais barata (Google Cloud Standard e Amazon Polly Standard, US$ 4 por milhão de caracteres) custa **US$ 0,00024 por Cartão, 4 vezes a meta**. Para bater a meta com 60,6 caracteres por Cartão o preço teria de ser de **US$ 1 por milhão de caracteres ou menos**; ninguém na tabela chega a isso. Em russo, a Polly só tem voz Standard.
4. **Só a voz aberta rodando num serviço nosso bate a meta:** Piper (motor GPL-3.0) com vozes CC0 (`en_US-ljspeech-medium`, domínio público; `ru_RU-denis-medium`, CC0). Medido: 0,83 a 0,89 s de processador por Cartão com 1 fio (1,1 s de relógio com a máquina ocupada; o padrão do `onnxruntime` gasta 5 s de processador, 6 vezes mais, então é preciso fixar 1 fio), o que no Cloud Run dá **US$ 0,000022** (0,37 da meta); com o MP3 feito por um processo `ffmpeg` por trecho, **US$ 0,000045** (0,75 da meta). A qualidade ao ouvido **não foi julgada** (não há ouvido aqui); isso é decisão do dono.
5. **A reserva de hoje morre em 3 semanas:** a única reserva paga do produto é `tts-1` da OpenAI, que a OpenAI desliga em **6/1/2027**; o substituto indicado não funciona na rota de voz que o produto usa.

## Onde está o detalhe

- [A voz grátis do Google: limite, termos e o que acontece quando chega](audio-em-escala/voz-gratis-do-google.md): a evidência de limite, os termos, o código de hoje e a escala em pedidos por segundo.
- [Tabela de opções de voz e onde cada degrau grátis acaba](audio-em-escala/tabela-de-opcoes.md): 20 opções, custo por Cartão em inglês e russo, limites, licença e idiomas.
- [Voz aberta no nosso serviço (Piper)](audio-em-escala/voz-aberta-piper.md): licenças das vozes, a medida em 50 Cartões e a conta no Cloud Run.

## O que o Cartão pede de voz

`engine/generate_audio.py` fala a **Frase** e o **Termo** em dois pedidos separados (perfis `word` e `phrase` de `engine/config.json`). Nos 50 Cartões medidos do conjunto de teste da #1036 (`docs/pesquisas/conjunto-de-teste/frases.json`, versão 2, branch `pi/fix1036-conjunto`, só os marcados `medir`):

| | Cartões | Frase (média) | Termo (média) | Frase + Termo | segundos de fala (medidos no Piper) |
|---|---:|---:|---:|---:|---:|
| inglês | 30 | 59,8 | 9,5 | **69,3** | 4,24 |
| russo | 20 | 39,1 | 8,3 | **47,5** | 3,99 |
| os 50 | 50 | 51,6 | 9,0 | **60,6** | 4,14 |

Cálculo: `custo por Cartão = (caracteres da Frase + do Termo) × preço por caractere`. Todos os preços abaixo cobram por caractere enviado, espaços incluídos (Google Cloud, Polly, OpenAI, Azure, Deepgram, ElevenLabs); o Gemini cobra por token de entrada e por segundo de áudio de saída, e a conta dele está na nota 2 da tabela.

## Recomendação

1. **Agora: nada muda.** A voz continua saindo da máquina de cada pessoa pelo Google, sem passar pelo serviço (como o ADR 0067 já escreve). Mover a voz grátis para o serviço junta todos os pedidos em poucos endereços e é a única mudança que cria o problema do limite.
2. **Antes de 6/1/2027:** a reserva `tts-1` da OpenAI some. Depois disso a lista de reservas fica sem provedor nenhum e uma queda do Google derruba o Cartão. Trocar por Google Cloud Standard ou Polly Standard (US$ 0,00024 por Cartão, chave nossa ou da pessoa) é a reserva oficial mais barata; é decisão a tomar, fora desta pesquisa.
3. **Se a voz tiver de ir para o serviço** (porque o dono quer garantia, ou o endpoint do Google for bloqueado): a voz aberta (Piper) é a única opção que **bate a meta** (US$ 0,00002 a 0,00005 por Cartão). A segunda melhor é o Google Cloud Standard ou a Polly Standard (US$ 0,00024, 4× a meta), que dão suporte oficial, russo e arquivo guardável, mas com o grátis acabando em ~55 pessoas.
4. **Qualidade fica para o dono ouvir.** Antes de adotar a voz aberta, 10 pares por Idioma (voz do Google de hoje contra Piper; se quiser, mais o Standard) às cegas, como na régua da #1041. Eu não ouvi nada.
5. **Voz paga de ponta (Chirp 3 HD, ElevenLabs, Gemini)** custa de 10 a 80 vezes a meta e só se justifica se o dono tratar a voz como parte do que se vende.

## O que esta pesquisa não fez

- **Não mediu o limite do Google.** Seria preciso martelar o endpoint não oficial por uma rampa de pedidos até o primeiro 429; isso arrisca bloquear o endereço do servidor e fere o espírito do termo acima. Se o dono quiser o número, a rampa se faz com pedido a ele.
- **Não ouviu voz nenhuma.** Qualidade em inglês e russo vem só do catálogo de cada fornecedor; a comparação ouvida fica para o dono (recomendação 4). Depois, a pedido do dono, foi montada uma página de voto às cegas com 10 pares por Idioma (Google de hoje contra Piper, Frases do conjunto da #1036, sem custo de API), fora do repositório, em `/tmp/protos-web/voz-piper/`; o voto do dono não tinha chegado quando esta versão foi escrita.
- **Azure, Deepgram, ElevenLabs:** preços lidos, mas licença de guardar o arquivo, limites e russo ficaram "não lidos" ou "não conferidos".
- **Latência:** só medida no Piper; as outras ou são "o fornecedor diz" (ElevenLabs) ou "não medida". O pedido de voz do Cartão não é em tempo real.
- **Não pesquisou onde hospedar** o Piper (Cloud Run foi só a régua de preço) nem o custo de operar.
- **Nenhum modelo aberto além do Piper foi pesado.** Vi licenças no Hugging Face (Kokoro: Apache 2.0, só inglês; Chatterbox: MIT; Qwen3-TTS: Apache 2.0; XTTS-v2: licença "other" da Coqui; F5-TTS: CC BY-NC) mas sem teste de russo nem custo. Ficam como fila de "se o Piper não agradar ao ouvido".

## Fontes (lidas em 2026-12-15)

1. Google Cloud, cotas e limites da Text-to-Speech: https://docs.cloud.google.com/text-to-speech/quotas (atualizada em 2026-12-10)
2. gTTS, README (aviso "Disclaimer"): https://github.com/pndurette/gTTS/blob/main/README.md
3. gTTS, issue 259 "Too Many Requests" e a resposta do mantenedor: https://github.com/pndurette/gTTS/issues/259
4. Termos de Serviço do Google: https://policies.google.com/terms ; 4b. termos por serviço: https://policies.google.com/terms/service-specific
5. `robots.txt` do Tradutor: https://translate.google.com/robots.txt
6. Google Cloud Text-to-Speech, preços: https://cloud.google.com/text-to-speech/pricing
7. Google Cloud Text-to-Speech, lista de vozes: https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types (e a cota acima, que diz que o áudio pode ser usado em apps e mídia)
8. Gemini API, preços: https://ai.google.dev/gemini-api/docs/pricing ; geração de fala: https://ai.google.dev/gemini-api/docs/speech-generation (lista de idiomas, 24 kHz, limites)
9. Amazon Polly, preço: https://aws.amazon.com/polly/pricing/ ; vozes: https://docs.aws.amazon.com/polly/latest/dg/available-voices.html ; cotas: https://docs.aws.amazon.com/polly/latest/dg/limits.html ; FAQ: https://aws.amazon.com/polly/faqs/
10. Azure, API de preços de varejo (serviço "Foundry Tools", Azure Speech, eastus): https://prices.azure.com/api/retail/prices
11. OpenAI, modelos `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts`, `gpt-realtime-2.1-mini`, preços, desligamentos e guia de voz: https://developers.openai.com/api/docs/models/tts-1 (e as páginas irmãs `tts-1-hd`, `gpt-4o-mini-tts`), https://developers.openai.com/api/docs/pricing e https://developers.openai.com/api/docs/guides/text-to-speech ; https://developers.openai.com/api/docs/deprecations
12. OpenAI, termos de negócio (seção 4.1: o cliente é dono da saída): https://openai.com/policies/business-terms/
13. ElevenLabs, preços: https://elevenlabs.io/pricing/api ; termos de uso (seção "Use Restrictions"): https://elevenlabs.io/terms-of-use
14. Deepgram, preços: https://deepgram.com/pricing ; Cloudflare Workers AI, preços e modelos: https://developers.cloudflare.com/workers-ai/platform/pricing/ e https://developers.cloudflare.com/workers-ai/models/
15. Piper: https://github.com/OHF-Voice/piper1-gpl (README, `docs/LICENSING.md`, `docs/COMMERCIAL_USE.md`); vozes e `MODEL_CARD`: https://huggingface.co/rhasspy/piper-voices
16. Google Cloud Run, preços: https://cloud.google.com/run/pricing
17. MeloTTS (idiomas): https://github.com/myshell-ai/MeloTTS
18. No repositório: `engine/generate_audio.py`, `complemento/voz.py`, `complemento/voz_da_openai.py`, `complemento/contrato/voz.md`, `lib/voz-do-google.js`, o ADR 0067 (branch `research/1141`), as alavancas 6 de `research/plano-1000x-fable` e `research/plano-1000x-astra`, e os mapas #1035 (decisões de 15/12) e #1036.
