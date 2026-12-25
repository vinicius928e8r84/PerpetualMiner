const TOLERANCIA_EM_SEGUNDOS = 300;
const TETO_DO_AVISO = 262_144;
const ASSUNTOS = /^(?:customer\.subscription\.\w+|invoice\.(?:paid|payment_failed))$/;

const codificar = texto => new TextEncoder().encode(texto);
const deHexadecimal = texto => Uint8Array.from(texto.match(/../g), par => Number.parseInt(par, 16));

function lerOCabecalho(cabecalho) {
  const partes = (cabecalho ?? '').split(',').map(parte => parte.trim());
  const hora = partes.map(parte => /^t=(\d{1,12})$/.exec(parte)?.[1]).find(Boolean);
  return { hora, assinaturas: partes.map(parte => /^v1=([0-9a-f]{64})$/.exec(parte)?.[1]).filter(Boolean) };
}

async function assinou(corpo, { hora, assinaturas }, segredo) {
  const chave = await crypto.subtle.importKey('raw', codificar(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const assinado = new Uint8Array(await new Blob([`${hora}.`, corpo]).arrayBuffer());
  const conferidas = await Promise.all(assinaturas.map(assinatura => crypto.subtle.verify('HMAC', chave, deHexadecimal(assinatura), assinado)));
  return conferidas.includes(true);
}

async function lerOCorpoCru(requisicao) {
  if (Number(requisicao.headers.get('content-length')) > TETO_DO_AVISO) return null;
  const corpo = new Uint8Array(await requisicao.arrayBuffer());
  return corpo.length > TETO_DO_AVISO ? null : corpo;
}

function lerOCliente(corpo) {
  try {
    const evento = JSON.parse(new TextDecoder().decode(corpo));
    const cliente = ASSUNTOS.test(evento?.type) ? evento.data?.object?.customer : null;
    return { cliente: typeof cliente === 'string' ? cliente : null };
  } catch {
    return null;
  }
}

export async function lerOAviso(requisicao, { segredo, agora }) {
  const cabecalho = lerOCabecalho(requisicao.headers.get('stripe-signature'));
  const distancia = Math.abs(Math.floor(agora / 1000) - Number(cabecalho.hora));
  if (!(distancia <= TOLERANCIA_EM_SEGUNDOS)) return null;
  const corpo = await lerOCorpoCru(requisicao);
  return corpo && await assinou(corpo, cabecalho, segredo) ? lerOCliente(corpo) : null;
}
