import { CABECALHOS_DA_BUSCA, ehMiniatura } from './busca-de-foto.mjs';
import { criarAOpenRouter, custoMaximoDaPergunta } from './openrouter.mjs';

const FOTOS_NO_MAXIMO = 24;
const TETO_DO_TITULO = 200;
const TETO_DA_MINIATURA_EM_BYTES = 1_000_000;
const TIPOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const TOKENS_POR_FOTO = 2562;
const TOKENS_DO_ENVELOPE = 1000;
const BYTES_POR_VEZ = 8192;
const NENHUMA = 'nenhuma';
const NENHUMA_FOTO_CHEGOU = Object.freeze({ falha: 'fornecedor_fora', nanos: 0 });

const INSTRUCAO = `You are an expert visual selector for low-cost Anki flashcards.

Your job is to pick the real image that creates a usable memory link for the
target keyword inside the exact phrase/context. AI image generation is an
expensive fallback, so a natural real photo should win whenever it has a clear
mental association with the keyword, phrase, translation, or gist.

Scoring priorities:
1. Reward any clear mental link: literal keyword, phrase sense, simple symbol,
   common object, facial expression, human action, or broad scene association.
2. Prefer concrete and easy-to-grasp images over exact scene recreation. For
   "I saw", an eye, a person looking, or a witness can be a strong real image.
3. Reward high-impact images for hunger, poverty, starvation, or suffering when
   that is the main meaning of the card and the image creates a strong memory
   link.
4. Do not require the image to recreate the literal fictional setting. A direct
   symbol or human situation can beat a generic palace, street, village, or
   costume scene.
5. The image does not need to match every detail of the card. It only needs to
   help the learner remember the word or phrase without being misleading.
6. Penalize images with visible text, watermarks, low resolution, confusing collage,
   bad crops, or weak subject focus.
7. Give scores below 55 only when the image is unrelated, confusing, misleading,
   unusable, or too poor technically. Scores 55+ mean the real image is usable.
8. In real_vs_generated mode, choose the generated image only if the real image
   has no useful mental link or is technically unusable.

Answer with strict JSON: {"escolha": "<index of the best candidate>"}.
Write "nenhuma" instead of an index only when, by the rules above, every candidate would score below 55
(unrelated, confusing, misleading, unusable, or too poor technically). Otherwise always give the index of the best one.
`;

const texto = linhas => ({ type: 'text', text: linhas.join('\n') });
const bytes = valor => new TextEncoder().encode(valor).length;

const oCartao = ({ termo, frase }) => texto([
  'Mode: real_only',
  `Keyword: ${termo}`,
  `Phrase: ${frase}`,
  'Context: None',
  'Card brief:',
  '',
  '',
  'Evaluate all candidates. The best image is the one that would help a learner instantly remember the keyword inside this specific card.',
]);

const aFicha = ({ titulo }, posicao) => texto([
  `Candidate ${posicao}`,
  'source=',
  'query=',
  `title=${String(titulo ?? '').slice(0, TETO_DO_TITULO)}`,
  'creator=',
  'kind=real',
]);

function formatoDaEscolha(quantas) {
  const escolha = { type: 'string', enum: [...Array.from({ length: quantas }, (_, posicao) => String(posicao)), NENHUMA] };
  const schema = { type: 'object', properties: { escolha }, required: ['escolha'], additionalProperties: false };
  return { type: 'json_schema', json_schema: { name: 'juiz_de_foto', strict: true, schema } };
}

const montarAPergunta = (pedido, fotos) => ({
  instrucao: INSTRUCAO,
  conteudo: [oCartao(pedido), ...fotos.flatMap((foto, posicao) => [aFicha(foto, posicao), { type: 'image_url', image_url: { url: foto.dados } }])],
  formato: formatoDaEscolha(fotos.length),
});

const asQueValem = fotos => fotos.filter(({ miniatura }) => ehMiniatura(miniatura)).slice(0, FOTOS_NO_MAXIMO);

export function custoMaximoDoJuizo(pedido) {
  const fotos = asQueValem(pedido.fotos);
  const escrito = [INSTRUCAO, oCartao(pedido).text, ...fotos.map((foto, posicao) => aFicha(foto, posicao).text)];
  return custoMaximoDaPergunta(escrito.reduce((soma, parte) => soma + bytes(parte), TOKENS_DO_ENVELOPE + (fotos.length * TOKENS_POR_FOTO)));
}

function emBase64(conteudo) {
  const partes = [];
  for (let inicio = 0; inicio < conteudo.length; inicio += BYTES_POR_VEZ) partes.push(String.fromCharCode(...conteudo.subarray(inicio, inicio + BYTES_POR_VEZ)));
  return btoa(partes.join(''));
}

function lerAEscolha(resposta, fotos) {
  try {
    const { escolha } = JSON.parse(resposta);
    return escolha === NENHUMA ? null : fotos.find((_, posicao) => String(posicao) === escolha);
  } catch {
    return undefined;
  }
}

export function criarOJuizDaFoto({ buscar, chave, prazoEmMs }) {
  const openrouter = criarAOpenRouter({ buscar, chave, prazoEmMs });

  async function baixar(foto) {
    const resposta = await buscar(foto.miniatura, { headers: CABECALHOS_DA_BUSCA, redirect: 'manual', signal: AbortSignal.timeout(prazoEmMs) });
    const tipo = resposta.headers.get('content-type')?.split(';')[0];
    if (!resposta.ok || !TIPOS_DE_FOTO.includes(tipo)) return null;
    const conteudo = new Uint8Array(await resposta.arrayBuffer());
    const cabe = conteudo.length > 0 && conteudo.length <= TETO_DA_MINIATURA_EM_BYTES;
    return cabe ? { ...foto, dados: `data:${tipo};base64,${emBase64(conteudo)}` } : null;
  }

  async function escolher(pedido) {
    const baixadas = await Promise.all(asQueValem(pedido.fotos).map(foto => baixar(foto).catch(() => null)));
    const fotos = baixadas.filter(Boolean);
    if (fotos.length === 0) return NENHUMA_FOTO_CHEGOU;
    const { texto: resposta, falha, nanos } = await openrouter.perguntar(montarAPergunta(pedido, fotos));
    if (falha) return { falha, nanos };
    const escolhida = lerAEscolha(resposta, fotos);
    if (escolhida === undefined) return { falha: 'juizo_nao_saiu', nanos };
    if (escolhida === null) return { foto: null, nanos };
    const { dados: _, ...foto } = escolhida;
    return { foto, nanos };
  }

  return { escolher };
}
