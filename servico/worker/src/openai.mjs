import { custoDoUso, MODELO_DO_TEXTO, TETO_DA_SAIDA } from './custo.mjs';

const ENDERECO = 'https://api.openai.com/v1/responses';
const PASSAGEIROS = [408, 409, 429];

const FORA_SEM_SABER_SE_COBROU = Object.freeze({ falha: 'fornecedor_fora', nanos: null });

function textoDaResposta(dados) {
  const partes = [].concat(dados.output ?? []).flatMap(item => item?.content ?? []);
  return partes.filter(parte => parte?.type === 'output_text').map(parte => parte.text).join('').trim();
}

function lerARecusa(status, dados) {
  if (!dados.error) return FORA_SEM_SABER_SE_COBROU;
  return { falha: status >= 500 || PASSAGEIROS.includes(status) ? 'fornecedor_fora' : 'texto_nao_saiu', nanos: 0 };
}

function lerOTexto(dados) {
  const nanos = custoDoUso(dados.usage);
  const texto = textoDaResposta(dados);
  return dados.status === 'completed' && texto !== '' ? { texto, nanos } : { falha: 'texto_nao_saiu', nanos };
}

export function criarAOpenAI({ buscar, chave, prazoEmMs }) {
  async function perguntar({ instrucao, mensagem }) {
    const resposta = await buscar(ENDERECO, {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODELO_DO_TEXTO,
        instructions: instrucao,
        input: [{ role: 'user', content: mensagem }],
        max_output_tokens: TETO_DA_SAIDA,
        reasoning: { effort: 'none' },
        store: false,
      }),
      signal: AbortSignal.timeout(prazoEmMs),
    });
    const dados = await resposta.json();
    return resposta.ok ? lerOTexto(dados) : lerARecusa(resposta.status, dados);
  }

  return { pedirOTexto: pergunta => perguntar(pergunta).catch(() => FORA_SEM_SABER_SE_COBROU) };
}
