# Chaves dos benchmarks: o que vai em cada conta e como criar cada chave

Ticket: "Tarefa: chaves e teto de gasto para os benchmarks" (#1042), do mapa #1035. Lido em **2026-12-15** nas páginas oficiais do OpenRouter e da fal. Câmbio: US$ 1 = R$ 5,71 (o mesmo do mapa).

## Estado em 15/12

- **Contas:** o dono criou as duas, **OpenRouter + fal**, e comprou **US$ 20 (R$ 114)** de crédito no OpenRouter e **US$ 10 (R$ 57)** na fal.
- **Chaves:** ficam só em `~/.config/benchmarks-pm.env` (permissão 600), na VPS, postas pelo dono. O arquivo tem três:
  - `OPENROUTER_API_KEY`, com limite de crédito de **US$ 50** e validade até 2027-12-15;
  - `FAL_KEY`;
  - `OPENAI_API_KEY`, a chave do projeto da OpenAI que já existe, para a medição do custo real (#1036). O dono escolheu essa chave, e não uma segunda chave do OpenRouter.
- **Teto:** `TETO_USD=50`, o mesmo limite da chave do OpenRouter. O teste das chaves aceita até US$ 50.
- **O freio real é o crédito comprado:** US$ 20 no OpenRouter e US$ 10 na fal. Com a recarga automática desligada, as duas contas são só pré-pagas: quando o crédito acaba, o fornecedor recusa os pedidos pagos. Os workers dos benchmarks não compram crédito: antes de passar do crédito comprado, param e perguntam ao dono.
- **O teste com as chaves reais** (15/12, com o máximo de 30 que o código tinha antes): as três chaves foram aceitas, e as três chamadas de centavos deram certo. As falhas vinham só desse máximo, abaixo do limite de US$ 50 da chave; o máximo passou a 50.

## 1. Quem roda o quê (conferido hoje)

Fonte: `openrouter.ai/api/v1/models`, `?output_modalities=image`, `/api/v1/images/models`, `/models/<id>/endpoints`; e as páginas `fal.ai/models/<id>` da fal.

**OpenRouter: todos os 23 modelos que os protótipos usam existem hoje, com o mesmo id.**

| Benchmark | Modelos no OpenRouter |
|---|---|
| Foto e juiz (#1043) | `openai/gpt-4.1-mini` (o de hoje), `openai/gpt-6-luna`, `google/gemini-2.5-flash-lite`, `anthropic/claude-haiku-5.5`, `bytedance-seed/seed-2.0-mini`, `qwen/qwen3.8-flash`, `z-ai/glm-4.6v` |
| Imagem gerada (#1044) | `openai/gpt-image-2.5-flare` (o de hoje e o `low`), `black-forest-labs/flux.2-klein-4b`, `black-forest-labs/flux-3-image-klein`, `recraft/recraft-v4.1-flash-v2`, `minimax/minimax-h3-image`, `qwen/qwen-image-2.1-turbo`, `bytedance-seed/seedream-5-0-flash`, `tencent/hy-image-v3.5-preview` |
| Texto (#1045) | `openai/gpt-4o` (o de hoje), `qwen/qwen3.7-flash`, `deepseek/deepseek-v4-flash-0731`, `bytedance-seed/seed-2.0-mini`, `z-ai/glm-4.7-flash`, `openai/gpt-6-luna`, `anthropic/claude-haiku-5.5`, `deepseek/deepseek-v4.1-flash`, `google/gemma-4-26b-a4b-it` |
| Juiz forte (os três) | `x-ai/grok-4.7` e a alternativa `mistralai/mistral-large-4-0` |

Diferença de preço desde 10/12: `qwen/qwen3.8-flash` subiu de US$ 0,113/0,382 para **0,15/0,47** por milhão de tokens (entrada/saída); `deepseek/deepseek-v4.1-flash` caiu de 0,12/0,48 para **0,05/0,48** (cache 0,018). Os outros 21 estão iguais. Os `modelos.json` dos protótipos ficaram com o preço antigo; a rodada paga usa o custo que o OpenRouter devolve em cada resposta.

**fal: os 3 que o OpenRouter ainda não tem.** Hoje o OpenRouter continua sem Z-Image-Turbo, FLUX.1 schnell e Ideogram 4.6. Na fal, os três existem com o mesmo preço de 10/12:

| Modelo | Id na fal | Preço |
|---|---|---|
| Z-Image-Turbo | `fal-ai/z-image/turbo` | US$ 0,005 por megapixel |
| FLUX.1 schnell | `fal-ai/flux/schnell` | US$ 0,003 por megapixel |
| Ideogram 4.6 very low | `ideogram/v4.6` (`quality: very_low`) | US$ 0,008 por imagem até 2K |

**A medição do custo real (#1036) pode vir pelo OpenRouter: sim, com uma ressalva pequena.**

- O OpenRouter atende `/v1/responses`, `/v1/chat/completions`, `/v1/images/generations` e `/v1/audio/speech` no formato da OpenAI (página "OpenAI Compatibility").
- O motor já aceita outro endereço: `engine/openai_http.py` usa `cred["base"]` quando existe. O roteiro da medição só precisa de `base = https://openrouter.ai/api` e do nome com prefixo (`openai/gpt-4o`, `openai/gpt-4.1-mini`, `openai/gpt-image-2.5-flare`).
- Preço igual ao da OpenAI: `gpt-4o` US$ 2,50/10, `gpt-4.1-mini` US$ 0,40/1,60, `gpt-image-2.5-flare` só pela própria OpenAI. O texto pode cair na Azure, ao mesmo preço; para medir o mesmo caminho do produto, o roteiro pede `provider: {"only": ["openai"]}`.
- A imagem sem `quality` continua em `auto`, e quem escolhe a qualidade continua sendo a OpenAI, o que a medição quer ver. O OpenRouter devolve `usage.cost` em cada imagem. Hoje o motor joga fora o `usage` da OpenAI; com o OpenRouter, o custo real vem em cada resposta.
- **Ganhos:** uma conta a menos para criar; um limite de US$ 3 que trava de verdade na própria chave (o projeto da OpenAI que já existe não tem limite); e o painel *Activity* do OpenRouter filtra pela chave, sem misturar com o uso do dono.
- **Ressalva:** o OpenRouter não tem o `tts-1` da OpenAI. A voz do motor vem do Google, de graça, e o `tts-1` só entra quando o Google falha. Nessa medição, essa reserva fica sem medir: é de US$ 0 a 0,001 por Cartão.
- **O dono ficou com a OpenAI direta:** a medição #1036 usa a chave do projeto da OpenAI que já existe (`OPENAI_API_KEY`). O caminho pelo OpenRouter fica registrado aqui como alternativa.

## 2. Passo a passo das chaves

Os nomes dos botões são os das páginas oficiais em 15/12. Se a tela mudar, o que vale é o resultado: no fim, o teste do item 3 confere cada chave.

### OpenRouter (uma conta, uma chave)

1. Entre em <https://openrouter.ai> e crie a conta (Google, GitHub ou e-mail).
2. **Crédito:** abra <https://openrouter.ai/settings/credits>, clique em **Add Credits** e compre o crédito no cartão. O dono comprou **US$ 20**. A cobrança no cartão sai por cerca de **US$ 21,10 (R$ 120)**, porque a taxa é de 5,5% sobre o valor comprado, com mínimo de US$ 0,80. Esse crédito é o freio real do gasto.
3. **Recarga automática desligada:** na mesma página, confira que **Auto Top-Up** está desligado. Ele já vem desligado.
4. **Privacidade:** abra <https://openrouter.ai/settings/privacy> e desligue a opção que deixa usar provedores que treinam com os seus dados nos modelos pagos ("may train on inputs" ou "data collection"). Os pedidos dos benchmarks já saem com `data_collection: deny`. Desligar aqui faz valer também para qualquer pedido que esqueça isso.
5. **Chave dos benchmarks:** abra <https://openrouter.ai/settings/keys> e clique em **Create API Key**.
   - Nome: `pm-benchmarks`.
   - **Credit limit: 50** (dólares, o mesmo `TETO_USD`), **sem renovação**: na caixa do intervalo, deixe vazio, "N/A" ou "lifetime", e nunca daily, weekly ou monthly.
   - Expiração: 90 dias, se a tela oferecer.
   - Clique em **Create** e copie a chave, que começa com `sk-or-v1-`. Ela só aparece uma vez.
6. Quando a chave estoura o limite, o OpenRouter responde `403 Key limit exceeded`, e nada mais é cobrado nela.

### fal (uma conta, uma chave)

1. Entre em <https://fal.ai> e crie a conta (GitHub ou Google).
2. **Crédito:** abra <https://fal.ai/dashboard/billing> e compre o crédito. O dono comprou **US$ 10**; os 3 modelos, com 50 imagens de cada, custam cerca de US$ 0,80.
   - A fal é só pré-paga: quando o crédito acaba, a conta trava e recusa pedidos. **O teto da fal é o próprio crédito.**
   - Se aparecer uma opção de recarga automática, deixe desligada.
   - O limite por chave da fal ("Spending Controls") só existe no plano empresarial. Ele não vale para uma conta comum.
3. **Chave:** abra <https://fal.ai/dashboard/keys> e crie uma chave.
   - Nome (description): `pm-benchmarks`.
   - Preset: **API**. Nunca `FULL` nem `ADMIN`.
   - Na aba **Allowed models**, ponha só `fal-ai/z-image/turbo`, `fal-ai/flux/schnell` e `ideogram/v4.6`. Isso não muda depois de criar. Se o benchmark ganhar outro modelo da fal, é preciso uma chave nova.
   - Expiração: 90 dias.
   - Copie a chave inteira, na forma `id:segredo`. Ela só aparece uma vez.

### O arquivo, na VPS

No terminal da VPS, **sem colar a chave em conversa, página ou issue**:

```
install -m 600 /dev/null ~/.config/benchmarks-pm.env
nano ~/.config/benchmarks-pm.env
```

Conteúdo:

```
OPENROUTER_API_KEY=sk-or-v1-...
FAL_KEY=...:...
OPENAI_API_KEY=sk-...
TETO_USD=50
```

`OPENAI_API_KEY` é a chave do projeto da OpenAI que já existe, para a medição #1036. O teste também confere essa chave.

## 3. O teste das chaves

O arquivo é `testar_chaves.py`, nesta pasta. Roda com a biblioteca padrão do Python 3, lê o arquivo e **nunca imprime chave nenhuma**: nem a do arquivo, nem o pedaço que um fornecedor devolve no erro.

```
python3 docs/pesquisas/chaves-dos-benchmarks/testar_chaves.py              # grátis
python3 docs/pesquisas/chaves-dos-benchmarks/testar_chaves.py --centavos   # menos de US$ 0,01 no total
```

**Grátis (o padrão):**

- O arquivo existe, é do usuário e tem permissão 600 (sem isso, para antes de ler).
- `TETO_USD` existe e fica entre 0 e 50.
- Cada chave do OpenRouter passa por `GET /api/v1/key`, que não cobra. O teste falha se a chave for recusada, se estiver **sem limite**, se o limite passar do `TETO_USD` ou se a soma dos limites das chaves passar do teto. Avisa se o limite renovar.
- A chave da fal passa por `GET api.fal.ai/v1/models/pricing`, que não cobra. O teste falha se a chave for recusada ou se faltar o preço de algum dos 3 modelos, e mostra o preço de hoje.
- Se existir, a `OPENAI_API_KEY` passa por `GET /v1/models`, que não cobra.

**`--centavos`:** além do teste grátis, faz uma chamada paga mínima por chave.

- No OpenRouter, 5 tokens no `qwen/qwen3.7-flash` com `data_collection: deny`, cerca de US$ 0,000001, com o custo devolvido pelo OpenRouter.
- Na fal, 1 imagem de 256×256 no FLUX.1 schnell, até US$ 0,003.
- Na OpenAI, se a chave estiver no arquivo, 5 tokens no `gpt-4.1-mini`.

Sai com 0 quando tudo passa, e com 1 e uma linha `FALHA` por problema.

**Como foi conferido (15/12), sem chave de verdade e sem gastar nada:**

1. Arquivo que não existe, e arquivo com permissão 644: falha antes de ler.
2. Chaves falsas contra as APIs de verdade: o OpenRouter, a fal e a OpenAI responderam 401 e nenhuma chave apareceu na saída. A OpenAI devolve o fim da chave na mensagem, e o teste apaga esse pedaço.
3. Um servidor falso nesta máquina, no lugar dos três fornecedores, cobriu:
   - o caminho de sucesso, nos modos grátis e `--centavos`;
   - uma chave sem limite;
   - um `TETO_USD` acima do máximo;
   - a soma dos limites passando do teto;
   - um erro que devolve a chave inteira;
   - um fornecedor fora do ar, que vira uma linha `FALHA  rede` em vez de um erro do Python.

   Cada caso deu o resultado esperado, sem vazar a chave.

## 4. Quando o teste passar

O ticket fecha quando o arquivo existir e o `--centavos` passar. Depois disso, os benchmarks #1043, #1044 e #1045 e a medição #1036 podem rodar.
