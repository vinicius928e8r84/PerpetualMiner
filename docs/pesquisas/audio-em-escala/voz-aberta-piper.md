# Voz aberta no nosso serviço (Piper): licença, medida e custo

Parte da pesquisa [Áudio em escala (#1142)](../audio-em-escala.md); a meta é US$ 0,00006 por Cartão, e as fontes numeradas estão no fim do arquivo-índice.

**Licenças (fonte 15).**
- O motor, Piper, é **GPL-3.0-ou-posterior** (repositório `OHF-Voice/piper1-gpl`). Rodar o motor num servidor nosso e entregar só o áudio não distribui o programa; **levar o Piper para a máquina da pessoa** (dentro da Conexão com o Anki) é redistribuir, e a GPL passa a valer. Além disso, a Conexão só usa a biblioteca padrão (ADR 0050); o Piper pede o `onnxruntime` e um modelo de ~63 MB por voz.
- O projeto Piper **não concede licença sobre as vozes**: cada voz tem a do seu conjunto de gravações, e a lista `COMMERCIAL_USE.md` diz quais vozes têm a cadeia inteira com licença que permite uso comercial. Entram na lista: `en_US-ljspeech-medium` (domínio público, treinada do zero), `ru_RU-denis-medium` (CC0, treinada a partir de uma base CC0) e `ru_RU-dmitri-medium` (CC0, mas pede crédito à base Hi-Fi TTS, CC BY 4.0). **Não** entram: `en_GB-alan` (direitos reservados), `en_US-ryan` e `hfc_female` (não comerciais), `ru_RU-irina` (sem licença documentada) e `ru_RU-ruslan` (CC BY-NC-SA). A lista também avisa que várias vozes foram retreinadas em 2026 e uma cópia baixada antes **não vale**: o `MODEL_CARD` tem de dizer a base certa (conferi os dois que baixei). O projeto diz que não é parecer jurídico e que a pergunta "o modelo é obra derivada do conjunto" está em aberto.

**Medida (computador desta pesquisa, `piper-tts` 1.9.1, `onnxruntime` 1.32.0, um fio, 50 Cartões do conjunto da #1036, Frase e Termo em pedidos separados):**

| | Cartões | caracteres | tempo de processador | fala gerada | tempo real (síntese ÷ fala) | por Cartão | pior 5% |
|---|---:|---:|---:|---:|---:|---:|---:|
| en `ljspeech` | 30 | 2.080 | 37,0 s | 127,1 s | 0,29 | 1,23 s | 1,92 s |
| ru `denis` | 20 | 949 | 18,2 s | 79,8 s | 0,23 | 0,91 s | 1,75 s |

- A máquina estava ocupada (carga 14 em 8 núcleos), então os tempos são um **teto**, não o melhor caso. Memória de pico do processo: 210 MiB.
- O Piper gera WAV (134 KB para ~3 s de fala). O MP3 de 32 kb/s saiu com 12,7 KB. Um processo `ffmpeg` por trecho levou 0,58 s nesta máquina (quase todo é o custo de iniciar o processo); com uma biblioteca de MP3 dentro do próprio processo isso some. Por isso há duas contas.

**Custo no Cloud Run** (tabela "Default" de us-central1, fonte 16: US$ 0,000018 por vCPU-segundo e US$ 0,000002 por GiB-segundo; 1 vCPU e 1 GiB = US$ 0,00002 por segundo; 240 mil vCPU-segundos por mês grátis):

| cenário | segundos por Cartão | US$ por Cartão | por 1.000 Cartões | ×meta | Cartões por dia por vCPU | Cartões grátis por mês |
|---|---:|---:|---:|---:|---:|---:|
| só a síntese medida | 1,10 | 0,000022 | 0,022 | 0,37 | 78 mil | 217 mil |
| síntese + `ffmpeg` por trecho (2 por Cartão) | 2,26 | 0,000045 | 0,045 | 0,75 | 38 mil | 106 mil |

O pedido do Cloud Run (US$ 0,40 por milhão) soma US$ 0,0000008 por Cartão e não muda nada. Em 100 mil pessoas a 40 Cartões por dia (4 milhões por dia) o gasto de voz seria de US$ 88 a 181 por dia contra US$ 969 do Standard; em 1.000 pessoas, US$ 0,88 a 1,8 contra US$ 9,7. **Isto ignora** o custo de manter e operar o serviço, e que contei o Piper como um contêiner à parte (não pesquisei se o Worker do Cloudflare aguenta rodá-lo, nem onde hospedar).


## Como reproduzir a medida do Piper

```
python3 -m venv venv && ./venv/bin/pip install piper-tts      # 1.9.1
# vozes: https://huggingface.co/rhasspy/piper-voices (en_US-ljspeech-medium, ru_RU-denis-medium) com o MODEL_CARD de cada uma
# para cada Cartão medido: PiperVoice.load(voz).synthesize(frase) e .synthesize(termo); somar o tempo de relógio e as amostras
```

