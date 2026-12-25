export const TETO_DO_CORPO = 8000;

const IDENTIFICADOR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SEPARADOR_DE_CARTOES = '|';

export class PedidoInvalido extends Error {
  constructor(campo) {
    super(`pedido inválido: ${campo}`);
    this.campo = campo;
  }
}

const numaLinha = valor => (typeof valor === 'string' ? valor.replace(/\s+/g, ' ').trim() : '');
const ateOTamanho = maximo => valor => {
  const linha = numaLinha(valor);
  return linha !== '' && linha.length <= maximo ? linha : null;
};
const umaDas = opcoes => valor => (opcoes.includes(valor) ? valor : null);
const umTermo = valor => (numaLinha(valor).includes(SEPARADOR_DE_CARTOES) ? null : ateOTamanho(100)(valor));
const umIdentificador = valor => (typeof valor === 'string' && IDENTIFICADOR.test(valor) ? valor : null);

const CAMPOS = {
  cartao: umIdentificador,
  frase: ateOTamanho(500),
  termo: umTermo,
  contexto: ateOTamanho(300),
  idioma: umaDas(['en', 'ru']),
  nivel: umaDas(['iniciante']),
  explicacao: umaDas(['pt']),
  termo_secundario: umaDas([true]),
  correcao: umaDas(['termo_errado', 'frase_alterada']),
};
const CAMPOS_DA_IMAGEM = { cartao: umIdentificador, cena: ateOTamanho(300) };
const CAMPOS_DO_TESTE = { instalacao: umIdentificador };
const OPCIONAIS = ['contexto', 'termo_secundario', 'correcao'];

function lerOCampo(corpo, campo, campos) {
  if (corpo[campo] === undefined && OPCIONAIS.includes(campo)) return undefined;
  const valor = campos[campo](corpo[campo]);
  if (valor === null) throw new PedidoInvalido(campo);
  return valor;
}

const ehObjeto = corpo => Object.prototype.toString.call(corpo) === '[object Object]';

function lerPeloEsquema(corpo, campos) {
  if (!ehObjeto(corpo)) throw new PedidoInvalido('corpo');
  const desconhecido = Object.keys(corpo).find(campo => !Object.hasOwn(campos, campo));
  if (desconhecido !== undefined) throw new PedidoInvalido('campo desconhecido');
  return Object.fromEntries(Object.keys(campos).map(campo => [campo, lerOCampo(corpo, campo, campos)]));
}

function aCorrecaoCabe({ correcao, idioma, termo_secundario: secundario }) {
  if (correcao === undefined) return true;
  if (idioma !== 'en') return false;
  return !(secundario && correcao === 'frase_alterada');
}

export function lerOPedido(corpo) {
  const pedido = lerPeloEsquema(corpo, CAMPOS);
  if (!aCorrecaoCabe(pedido)) throw new PedidoInvalido('correcao');
  return pedido;
}
export const lerOPedidoDaImagem = corpo => lerPeloEsquema(corpo, CAMPOS_DA_IMAGEM);
export const lerOPedidoDoTeste = corpo => lerPeloEsquema(corpo, CAMPOS_DO_TESTE);

export async function lerOCorpo(requisicao) {
  if (Number(requisicao.headers.get('content-length')) > TETO_DO_CORPO) throw new PedidoInvalido('corpo');
  const bruto = await requisicao.text();
  if (bruto.length > TETO_DO_CORPO) throw new PedidoInvalido('corpo');
  try {
    return JSON.parse(bruto);
  } catch {
    throw new PedidoInvalido('corpo');
  }
}
