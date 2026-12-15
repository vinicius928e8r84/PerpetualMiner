# Tabela de opções de voz e onde cada degrau grátis acaba

Parte da pesquisa [Áudio em escala (#1142)](../audio-em-escala.md); a meta é US$ 0,00006 por Cartão, e as fontes numeradas estão no fim do arquivo-índice.

## Tabela de opções

Preços lidos nas páginas oficiais em 2026-12-15 (fontes 6 a 17). Custo = caracteres × preço; **meta US$ 0,00006 por Cartão**. "×meta" é quantas vezes a meta.

| Opção | US$ por 1.000 caracteres | por Cartão: en / ru / média | por 1.000 Cartões (média) | ×meta | Limite publicado | Grátis | Uso comercial e guardar o arquivo | Idiomas (en / ru) | Latência |
|---|---:|---|---:|---:|---|---|---|---|---|
| **Voz grátis do Google (Tradutor), hoje** | 0 | 0 / 0 / 0 | **0** | 0 | nenhum; bloqueio temporário por endereço | sim | sem termos escritos para o endpoint ([voz-gratis-do-google.md](voz-gratis-do-google.md)) | en / ru | não medida |
| **Áudio original da cena** (protótipo do dono, #1143) | — | custo de API 0 | 0 | 0 | — | — | direito sobre o áudio da obra (fora desta pesquisa) | o do vídeo | — |
| Google Cloud Standard (e WaveNet, na mesma linha da página) | 0,004 | 0,00028 / 0,00019 / **0,00024** | 0,24 | **4,0** | 1.000 pedidos/min por projeto (padrão); aumenta no Console | 4 M caracteres/mês | o áudio gerado pode ser usado em apps e mídia, dentro dos termos da Google Cloud (fonte 7) | en / ru (Standard A–E, WaveNet A–E) | não medida |
| Amazon Polly Standard | 0,004 | 0,00028 / 0,00019 / **0,00024** | 0,24 | **4,0** | 80 pedidos/s (rajada 100) | 5 M caracteres/mês por 12 meses | repetir fala guardada: "sim, sem custo extra" (FAQ) | en / **ru só Standard** (Tatyana, Maxim) | não medida |
| Azure Neural | 0,015 | 0,00104 / 0,00071 / 0,00091 | 0,91 | 15 | não lida | F0: 0,5 M caracteres/mês | não lido | en / ru não conferidos | não medida |
| OpenAI `tts-1` | 0,015 | 0,00104 / 0,00071 / 0,00091 | 0,91 | 15 | Build 2.500 pedidos/min | não (Free: 3/min, 200/dia) | a OpenAI cede ao cliente a propriedade da saída (fonte 12) | en / ru (segue o Whisper; vozes otimizadas para inglês) | não medida |
| Deepgram Aura-1 | 0,015 | 0,00104 / só en | 0,91 (en) | 15 | por plano | crédito de US$ 200 | não lido | só en (pelo catálogo do Cloudflare) | não medida |
| Google Cloud Neural2 | 0,016 | 0,00111 / sem voz ru / — | — | 16 | 1.000 pedidos/min | 1 M caracteres/mês | idem Standard | en; **ru sem Neural2** | não medida |
| Amazon Polly Neural | 0,016 | 0,00111 / sem voz ru / — | — | 16 | 8 pedidos/s | 1 M por 12 meses | idem | en; **ru sem neural** | não medida |
| Azure Neural HD | 0,022 | 0,00153 / 0,00104 / 0,00133 | 1,33 | 22 | não lida | — | não lido | não conferidos | não medida |
| Google Chirp 3 HD | 0,030 | 0,00208 / 0,00142 / 0,00182 | 1,82 | 30 | 200 pedidos/min | 1 M caracteres/mês | idem Standard | en / ru (8 vozes ru) | não medida |
| OpenAI `tts-1-hd` | 0,030 | 0,00208 / 0,00142 / 0,00182 | 1,82 | 30 | Build 2.500 pedidos/min | não | idem `tts-1` | en / ru | não medida |
| Deepgram Aura-2 | 0,030 | 0,00208 / só en | 1,82 (en) | 30 | por plano | crédito de US$ 200 | não lido | en e es (pelo Cloudflare) | não medida |
| ElevenLabs Flash/Turbo | 0,040 | 0,00277 / 0,00190 / 0,00242 | 2,42 | 40 | por plano | plano grátis só **não comercial** | plano pago pode usar comercialmente (fonte 13) | 32 idiomas; ru não conferido | ~75 ms (o próprio ElevenLabs diz) |
| ElevenLabs v3/v4 | 0,080 | 0,00555 / 0,00380 / 0,00485 | 4,85 | 81 | por plano | idem | idem | 70 a 90+ idiomas; ru não conferido | ~100 a 280 ms (idem) |
| Gemini 3.8 Flash-Lite TTS (nota 2) | — | ≈0,00063 média até 31/12/2026; **≈0,00126 desde 1/1/2027** | 0,63 → 1,26 | 10 → 21 | por projeto, no AI Studio | nível grátis, mas "usado para melhorar os produtos do Google" | termos do Gemini API | en / ru (lista oficial) | não medida |
| Gemini 3.8 Flash TTS (nota 2) | — | ≈0,00094 até 31/12/2026; ≈0,00188 depois | 0,94 → 1,88 | 16 → 31 | idem | idem | idem | en / ru | não medida |
| Cloudflare MeloTTS | US$ 0,000205 por minuto de áudio | ≈0,000014 só en | 0,014 (en) | 0,24 | não achada | 10 mil Neurons/dia | — | **sem russo**; modelo **marcado como descontinuado em 20/11/2026** | não medida |
| Cloudflare Aura-1 / Aura-2 | 0,015 / 0,030 | = OpenAI `tts-1` / `tts-1-hd` | 0,91 / 1,82 (en) | 15 / 30 | — | 10 mil Neurons/dia | — | en (Aura-2 também es); **sem russo** | não medida |
| **Voz aberta no nosso serviço (Piper)** ([voz-aberta-piper.md](voz-aberta-piper.md)) | ≈ 0,00036 (só síntese) a 0,00075 (com o MP3 por processo) | 0,000025 / 0,000018 / **0,000022** (só síntese); **0,000045** (com `ffmpeg`) | **0,022 a 0,045** | **0,37 a 0,75** | nenhum (o serviço decide) | 240 mil segundos de vCPU/mês no Cloud Run | motor GPL-3.0; vozes CC0 e domínio público: sem exigência (fonte 15) | en (`ljspeech`) / ru (`denis`) | **medida:** 0,83 a 0,89 s de processador por Cartão com 1 fio (1,1 s de relógio; 0,29 e 0,23 de tempo real) |

Notas:
1. Os preços do Google Cloud vêm de `cloud.google.com/text-to-speech/pricing`: a página põe WaveNet e Standard no mesmo US$ 4 por milhão e com o mesmo código de produto (SKU); é como a página mostra hoje e eu não a corrigi.
2. **Gemini cobra por segundo de áudio** (25 tokens por segundo, US$ 6 por milhão de tokens de áudio no Flash-Lite até 31/12/2026, US$ 12 depois; Flash: 9 e 18) mais US$ 0,50 (depois US$ 1) por milhão de tokens de texto. Os segundos por Cartão usados na conta (4,14) são os do Piper, uma estimativa: o Gemini pode falar mais rápido ou mais devagar.
3. Os modelos `tts-1`, `tts-1-hd` e `gpt-4o-mini-tts` da OpenAI **saem do ar em 6/1/2027** (aviso de 1/10/2026). O substituto indicado, `gpt-realtime-2.1-mini`, **não funciona em `/v1/audio/speech`** e exige o fluxo da API Realtime (áudio US$ 20 por milhão de tokens de saída). O `gpt-4o-mini-tts` cobra US$ 0,60 por milhão de tokens de texto e US$ 12 por milhão de tokens de áudio de saída; não converti em Cartão porque a página não diz quantos tokens por segundo. A OpenAI manda avisar quem ouve que a voz é gerada por IA (guia de voz).
4. As células "não lido" são o que **não** consegui ler a tempo; não vale presumir que sejam permitidas ou proibidas.
5. A tabela não mede qualidade de voz. Pelo catálogo: o Standard (Google, Polly) é a geração antiga de voz sintética; o Chirp 3 HD, o Gemini e os de preço mais alto são as vozes de ponta. Se o Standard em russo (a Polly só tem esse) é bom o bastante para estudar com ele, só um ouvido diz.

**Quanto cada preço teria de cair para bater a meta:** 60,6 caracteres por Cartão × preço = US$ 0,00006 dá **US$ 1 por milhão de caracteres** (inglês: 0,87; russo: 1,26). O mais barato que existe em API é 4.


## Em que escala cada degrau grátis acaba

Com 60,6 caracteres por Cartão:

| degrau grátis | caracteres | Cartões por dia | pessoas a 40 Cartões por dia |
|---|---:|---:|---:|
| Google Cloud Standard (4 M por mês) | 4 M | ≈ 2.200 | ≈ 55 |
| Amazon Polly Standard (5 M por mês, 12 meses) | 5 M | ≈ 2.750 | ≈ 69 |
| Google Cloud Chirp 3 HD (1 M por mês) | 1 M | ≈ 550 | ≈ 14 |
| Azure F0 (0,5 M por mês) | 0,5 M | ≈ 275 | ≈ 7 |
| Piper no Cloud Run (240 mil vCPU-segundos por mês) | — | ≈ 7.200 a 3.500 | ≈ 180 a 90 |

Ou seja, **o grátis de qualquer API paga acaba com algumas dezenas de pessoas**; só a voz grátis do Google (por pessoa) e a voz aberta no serviço não têm esse muro.

