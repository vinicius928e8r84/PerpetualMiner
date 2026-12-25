const ENDERECO = 'https://api.openai.com/v1/images/generations';
const SEM_TEXTO = 'The picture is completely wordless: no text, no letters, no words, no numbers, no signs, no labels, no captions, no speech bubbles, no logos, no watermark. Every surface is blank and unmarked.';
const AJUSTES = Object.freeze({ model: 'gpt-image-2.5-flare', n: 1, size: '1024x1024', quality: 'low', output_format: 'jpeg' });
const NANOS_POR_TOKEN = Object.freeze({ textoDaEntrada: 5000, imagemDaEntrada: 8000, saida: 30_000 });
const RECUSAS_ANTES_DE_GERAR = { 400: 'imagem_nao_saiu', 401: 'imagem_nao_saiu', 403: 'imagem_nao_saiu', 404: 'imagem_nao_saiu', 429: 'fornecedor_fora' };
const FORA_SEM_SABER_SE_COBROU = Object.freeze({ falha: 'fornecedor_fora', nanos: null });

const ehContagem = valor => Number.isSafeInteger(valor) && valor >= 0;

function custoDaImagem(uso) {
  const tokens = {
    textoDaEntrada: uso?.input_tokens_details?.text_tokens,
    imagemDaEntrada: uso?.input_tokens_details?.image_tokens,
    saida: uso?.output_tokens,
  };
  if (!Object.values(tokens).every(ehContagem)) return null;
  return Object.entries(tokens).reduce((soma, [tipo, quantos]) => soma + (quantos * NANOS_POR_TOKEN[tipo]), 0);
}

function lerAImagem(dados) {
  const nanos = custoDaImagem(dados.usage);
  const bytes = dados.data?.[0]?.b64_json;
  const serve = typeof bytes === 'string' && bytes !== '';
  return serve ? { imagem: `data:image/jpeg;base64,${bytes}`, nanos } : { falha: 'imagem_nao_saiu', nanos };
}

const podeTerGerado = erro => erro.code === 'moderation_blocked' && erro.moderation_details?.moderation_stage !== 'input';

function lerARecusa(status, erro) {
  const falha = RECUSAS_ANTES_DE_GERAR[status];
  if (!falha || !erro) return FORA_SEM_SABER_SE_COBROU;
  return { falha, nanos: podeTerGerado(erro) ? null : 0 };
}

export function criarAImagemDaOpenAI({ buscar, chave, prazoEmMs }) {
  async function desenhar(cena) {
    const resposta = await buscar(ENDERECO, {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...AJUSTES, prompt: `${cena} ${SEM_TEXTO}` }),
      signal: AbortSignal.timeout(prazoEmMs),
    });
    const dados = await resposta.json();
    return resposta.ok ? lerAImagem(dados) : lerARecusa(resposta.status, dados.error);
  }

  return { pedirAImagem: cena => desenhar(cena).catch(() => FORA_SEM_SABER_SE_COBROU) };
}
