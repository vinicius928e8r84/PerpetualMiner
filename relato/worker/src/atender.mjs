import { ESQUEMA_DO_RELATO, TETO_DO_CORPO } from './esquema.mjs';
import { ErroDoGitHub } from './github.mjs';
import { relatar } from './relatar.mjs';
import { ErroDeFormato, validar } from './validar.mjs';

export const CAMINHO = '/relatos';
const OBRIGATORIOS = ['formato', 'instalacao', 'publico'];

function resposta(status, corpo = null, cabecalhos = {}) {
  const comCorpo = corpo !== null;
  return new Response(comCorpo ? JSON.stringify(corpo) : null, { status, headers: comCorpo ? { 'Content-Type': 'application/json', ...cabecalhos } : cabecalhos });
}

function recusaDeRota(requisicao) {
  if (new URL(requisicao.url).pathname !== CAMINHO) return resposta(404);
  return requisicao.method === 'POST' ? null : resposta(405, null, { Allow: 'POST' });
}

async function lerOCorpo(requisicao) {
  if (Number(requisicao.headers.get('content-length')) > TETO_DO_CORPO) throw new ErroDeFormato('corpo', 'grande demais');
  const bruto = await requisicao.text();
  if (bruto.length > TETO_DO_CORPO) throw new ErroDeFormato('corpo', 'grande demais');
  try {
    return JSON.parse(bruto);
  } catch {
    throw new ErroDeFormato('corpo', 'não é JSON');
  }
}

function validarRelato(corpo) {
  const relato = validar(corpo, ESQUEMA_DO_RELATO);
  const faltando = OBRIGATORIOS.find(campo => relato?.[campo] == null);
  if (faltando) throw new ErroDeFormato(faltando, 'falta');
  return { ...relato, privado: relato.privado ?? {}, descricao: relato.descricao ?? '' };
}

async function receber(requisicao, d) {
  const relato = validarRelato(await lerOCorpo(requisicao));
  const quem = { instalacao: relato.instalacao, ip: requisicao.headers.get('cf-connecting-ip') };
  const { status, corpo, espera } = await relatar(relato, d, gasto => d.limites.consumir(quem, gasto));
  if (espera !== undefined) return resposta(429, { tentarDepoisDe: espera }, { 'Retry-After': String(espera) });
  return resposta(status, corpo);
}

function respostaDoErro(erro) {
  if (erro instanceof ErroDeFormato) return resposta(400, { erro: 'formato' });
  if (erro instanceof ErroDoGitHub) return resposta(503);
  return resposta(500, { erro: 'interno' });
}

export async function atender(requisicao, dependencias) {
  const recusa = recusaDeRota(requisicao);
  if (recusa) return recusa;
  try {
    return await receber(requisicao, dependencias);
  } catch (erro) {
    return respostaDoErro(erro);
  }
}
