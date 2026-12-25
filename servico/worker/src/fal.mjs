const ENDERECO = 'https://fal.run/fal-ai/flux-2/klein/9b';
const ESTILO = 'Candid photograph, natural light, close view, simple uncluttered background.';
const SEM_TEXTO = 'The picture is completely wordless: no text, no letters, no words, no numbers, no signs, no labels, no captions, no speech bubbles, no logos, no watermark. Every surface is blank and unmarked.';
const RECUSAS_ANTES_DE_GERAR = { 401: 'imagem_nao_saiu', 403: 'imagem_nao_saiu', 404: 'imagem_nao_saiu', 422: 'imagem_nao_saiu', 429: 'fornecedor_fora' };
const FORA_SEM_SABER_SE_COBROU = Object.freeze({ falha: 'fornecedor_fora', nanos: null });

export const CUSTO_DA_IMAGEM = 1_600_000;

function pedidoDaFal(cena, chave, prazoEmMs) {
  return {
    method: 'POST',
    headers: { Authorization: `Key ${chave}`, 'Content-Type': 'application/json', 'X-Fal-Store-IO': '0' },
    body: JSON.stringify({ prompt: `${ESTILO} ${cena} ${SEM_TEXTO}`, image_size: 'square', num_images: 1, output_format: 'jpeg', sync_mode: true, enable_safety_checker: true }),
    signal: AbortSignal.timeout(prazoEmMs),
  };
}

function lerAImagem(dados) {
  const imagem = dados.images?.[0]?.url;
  const serve = typeof imagem === 'string' && imagem.startsWith('data:image/') && dados.has_nsfw_concepts?.[0] !== true;
  return serve ? { imagem, nanos: CUSTO_DA_IMAGEM } : { falha: 'imagem_nao_saiu', nanos: CUSTO_DA_IMAGEM };
}

export function criarAFal({ buscar, chave, prazoEmMs }) {
  async function desenhar(cena) {
    const resposta = await buscar(ENDERECO, pedidoDaFal(cena, chave, prazoEmMs));
    if (resposta.ok) return lerAImagem(await resposta.json());
    const falha = RECUSAS_ANTES_DE_GERAR[resposta.status];
    return falha ? { falha, nanos: 0 } : FORA_SEM_SABER_SE_COBROU;
  }

  return { pedirAImagem: cena => desenhar(cena).catch(() => FORA_SEM_SABER_SE_COBROU) };
}
