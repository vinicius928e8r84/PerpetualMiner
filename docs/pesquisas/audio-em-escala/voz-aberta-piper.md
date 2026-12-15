# Voz aberta no nosso serviço (Piper): licença, medida e custo

Parte da pesquisa [Áudio em escala (#1142)](../audio-em-escala.md); a meta é US$ 0,00006 por Cartão, e as fontes numeradas estão no fim do arquivo-índice.

**Licenças (fonte 15).**
- O motor, Piper, é **GPL-3.0-ou-posterior** (repositório `OHF-Voice/piper1-gpl`). Rodar o motor num servidor nosso e entregar só o áudio não distribui o programa; **levar o Piper para a máquina da pessoa** (dentro da Conexão com o Anki) é redistribuir, e a GPL passa a valer. Além disso, a Conexão só usa a biblioteca padrão (ADR 0050); o Piper pede o `onnxruntime` e um modelo de ~63 MB por voz.
- O projeto Piper **não concede licença sobre as vozes**: cada voz tem a do seu conjunto de gravações, e a lista `COMMERCIAL_USE.md` diz quais vozes têm a cadeia inteira com licença que permite uso comercial. Entram na lista: `en_US-ljspeech-medium` (domínio público, treinada do zero), `ru_RU-denis-medium` (CC0, treinada a partir de uma base CC0) e `ru_RU-dmitri-medium` (CC0, mas pede crédito à base Hi-Fi TTS, CC BY 4.0). **Não** entram: `en_GB-alan` (direitos reservados), `en_US-ryan` e `hfc_female` (não comerciais), `ru_RU-irina` (sem licença documentada) e `ru_RU-ruslan` (CC BY-NC-SA). A lista também avisa que várias vozes foram retreinadas em 2026 e uma cópia baixada antes **não vale**: o `MODEL_CARD` tem de dizer a base certa (conferi os dois que baixei). O projeto diz que não é parecer jurídico e que a pergunta "o modelo é obra derivada do conjunto" está em aberto.

**Medida (computador desta pesquisa, `piper-tts` 1.9.1, `onnxruntime` 1.32.0, 50 Cartões do conjunto da #1036, Frase e Termo em pedidos separados):**

| | Cartões | caracteres | tempo de relógio da síntese | fala gerada | tempo real (síntese ÷ fala) | por Cartão | pior 5% |
|---|---:|---:|---:|---:|---:|---:|---:|
| en `ljspeech` | 30 | 2.080 | 37,0 s | 127,1 s | 0,29 | 1,23 s | 1,92 s |
| ru `denis` | 20 | 949 | 18,2 s | 79,8 s | 0,23 | 0,91 s | 1,75 s |

- A máquina estava ocupada (carga 14 em 8 núcleos), então os tempos são um **teto**, não o melhor caso. Memória de pico do processo: 210 MiB.
- **Correção (15/12, depois da primeira versão):** a coluna acima é **tempo de relógio** com o `onnxruntime` no padrão (um fio de cálculo por núcleo), não tempo de processador, como a primeira versão escrevia. Medido de novo com `time.process_time()` (mesmos 50 Cartões, Frase e Termo separados), o **tempo de processador por Cartão** é:

| configuração | en (30 Cartões) | ru (20 Cartões) | Frase (en / ru) | Termo (en / ru) |
|---|---:|---:|---:|---:|
| 1 fio de cálculo (`intra_op_num_threads=1`, sem espera ativa) | **0,83 s** (pior 5%: 1,19 s) | **0,89 s** (1,21 s) | 0,65 / 0,62 s | 0,18 / 0,27 s |
| padrão do `onnxruntime` (8 fios) | 5,0 s (pior 5%: 7,5 s) | 5,0 s (6,7 s) | — | — |

  O tempo de relógio por Cartão ficou em 0,86 a 1,22 s com 1 fio (máquina ocupada) e 1,15 s com o padrão. **O padrão gasta 6 vezes mais processador para o mesmo áudio**, porque os fios ficam esperando em ciclo; num serviço cobrado por tempo de processador, isso é a diferença entre a conta abaixo e seis vezes ela. Sempre configurar 1 fio por pedido e escalar com mais instâncias. As contas abaixo cobram o tempo de relógio com 1 vCPU (Cloud Run em modo de pedido cobra o tempo alocado), e por isso ficam como estavam: 1,1 s de síntese por Cartão já cobre os 0,83 a 0,89 s de processador e a espera.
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
# para cada Cartão medido: PiperVoice.load(voz).synthesize(frase) e .synthesize(termo); somar o tempo (`time.perf_counter()` para o relógio, `time.process_time()` para o processador) e as amostras
```

