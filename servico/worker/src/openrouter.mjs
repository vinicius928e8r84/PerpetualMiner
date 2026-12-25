const ENDERECO = 'https://openrouter.ai/api/v1/chat/completions';
const MODELO = 'qwen/qwen3.8-flash';
const SO_A_ALIBABA = Object.freeze({ only: ['alibaba'], allow_fallbacks: false, data_collection: 'deny', require_parameters: true });
const NANOS_POR_DOLAR = 1e9;
const NANOS_POR_TOKEN = Object.freeze({ entrada: 200, saida: 470 });
const TETO_DA_SAIDA = 400;
const RECUSAS_ANTES_DE_GERAR = { 400: 'juizo_nao_saiu', 401: 'juizo_nao_saiu', 402: 'fornecedor_fora', 403: 'juizo_nao_saiu', 404: 'juizo_nao_saiu', 429: 'fornecedor_fora' };
const FORA_SEM_SABER_SE_COBROU = Object.freeze({ falha: 'fornecedor_fora', nanos: null });

export const custoMaximoDaPergunta = tokensDaEntrada => (tokensDaEntrada * NANOS_POR_TOKEN.entrada) + (TETO_DA_SAIDA * NANOS_POR_TOKEN.saida);

function custoCobrado(uso) {
  const nanos = typeof uso?.cost === 'number' ? Math.round(uso.cost * NANOS_POR_DOLAR) : null;
  return Number.isSafeInteger(nanos) && nanos > 0 ? nanos : null;
}

function pedidoDaOpenRouter({ instrucao, conteudo, formato }, chave, prazoEmMs) {
  return {
    method: 'POST',
    headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODELO,
      provider: SO_A_ALIBABA,
      messages: [{ role: 'system', content: instrucao }, { role: 'user', content: conteudo }],
      response_format: formato,
      max_tokens: TETO_DA_SAIDA,
      temperature: 0,
      reasoning: { effort: 'none' },
      usage: { include: true },
    }),
    signal: AbortSignal.timeout(prazoEmMs),
  };
}

function lerARecusa(status, dados) {
  const falha = RECUSAS_ANTES_DE_GERAR[status];
  return falha && dados.error ? { falha, nanos: custoCobrado(dados.usage) ?? 0 } : FORA_SEM_SABER_SE_COBROU;
}

function lerOTexto(dados) {
  const nanos = custoCobrado(dados.usage);
  const texto = dados.choices?.[0]?.message?.content;
  return typeof texto === 'string' && texto !== '' ? { texto, nanos } : { falha: 'juizo_nao_saiu', nanos };
}

export function criarAOpenRouter({ buscar, chave, prazoEmMs }) {
  async function enviar(pergunta) {
    const resposta = await buscar(ENDERECO, pedidoDaOpenRouter(pergunta, chave, prazoEmMs));
    const dados = await resposta.json();
    return resposta.ok ? lerOTexto(dados) : lerARecusa(resposta.status, dados);
  }

  return { perguntar: pergunta => enviar(pergunta).catch(() => FORA_SEM_SABER_SE_COBROU) };
}
