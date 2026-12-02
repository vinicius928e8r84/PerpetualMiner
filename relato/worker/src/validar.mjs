export class ErroDeFormato extends Error {
  constructor(caminho, motivo) {
    super(`${caminho}: ${motivo}`);
    this.name = 'ErroDeFormato';
    this.caminho = caminho;
  }
}

export const texto = (maximo, forma = null) => ({ tipo: 'texto', maximo, forma });
export const opcao = valores => ({ tipo: 'opcao', valores });
export const inteiro = (minimo, maximo) => ({ tipo: 'inteiro', minimo, maximo });
export const numero = (minimo, maximo) => ({ tipo: 'numero', minimo, maximo });
export const logico = Object.freeze({ tipo: 'logico' });
export const objeto = campos => ({ tipo: 'objeto', campos });
export const lista = (item, maximo) => ({ tipo: 'lista', item, maximo });
export const imagem = (tipos, maximoDeBytes) => ({ tipo: 'imagem', tipos, maximoDeBytes });

const ehObjetoSimples = valor => valor !== null && typeof valor === 'object' && !Array.isArray(valor);
const comprimento = valor => [...valor].length;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const DATA_URL = /^data:([a-z]+\/[a-z0-9.+-]+);base64,/;

function validarTexto(valor, esquema, caminho) {
  if (typeof valor !== 'string') throw new ErroDeFormato(caminho, 'tem de ser texto');
  if (comprimento(valor) > esquema.maximo) throw new ErroDeFormato(caminho, `passa de ${esquema.maximo} caracteres`);
  if (esquema.forma && !esquema.forma.test(valor)) throw new ErroDeFormato(caminho, 'não tem a forma esperada');
  return valor;
}

const cabeNaLista = (valores, valor) => valores.some(aceito => (aceito instanceof RegExp ? aceito.test(valor) : aceito === valor));

function validarOpcao(valor, esquema, caminho) {
  if (typeof valor !== 'string') throw new ErroDeFormato(caminho, 'tem de ser texto');
  if (!cabeNaLista(esquema.valores, valor)) throw new ErroDeFormato(caminho, 'valor fora da lista conhecida');
  return valor;
}

function validarInteiro(valor, esquema, caminho) {
  if (!Number.isInteger(valor)) throw new ErroDeFormato(caminho, 'tem de ser um inteiro');
  if (valor < esquema.minimo || valor > esquema.maximo) throw new ErroDeFormato(caminho, `fora de ${esquema.minimo} a ${esquema.maximo}`);
  return valor;
}

function validarNumero(valor, esquema, caminho) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) throw new ErroDeFormato(caminho, 'tem de ser um número');
  if (valor < esquema.minimo || valor > esquema.maximo) throw new ErroDeFormato(caminho, `fora de ${esquema.minimo} a ${esquema.maximo}`);
  return valor;
}

function validarLogico(valor, esquema, caminho) {
  if (typeof valor !== 'boolean') throw new ErroDeFormato(caminho, 'tem de ser verdadeiro ou falso');
  return valor;
}

function validarObjeto(valor, esquema, caminho) {
  if (!ehObjetoSimples(valor)) throw new ErroDeFormato(caminho, 'tem de ser um objeto');
  const saida = {};
  for (const [chave, filho] of Object.entries(esquema.campos)) {
    if (valor[chave] !== undefined) saida[chave] = validar(valor[chave], filho, `${caminho}.${chave}`);
  }
  return saida;
}

function validarLista(valor, esquema, caminho) {
  if (!Array.isArray(valor)) throw new ErroDeFormato(caminho, 'tem de ser uma lista');
  if (valor.length > esquema.maximo) throw new ErroDeFormato(caminho, `passa de ${esquema.maximo} itens`);
  return valor.map((item, posicao) => validar(item, esquema.item, `${caminho}[${posicao}]`));
}

function bytesDoBase64(base64) {
  const preenchimento = base64.length - base64.replace(/=+$/, '').length;
  return Math.floor((base64.length * 3) / 4) - preenchimento;
}

function separarDataUrl(valor, caminho) {
  if (typeof valor !== 'string') throw new ErroDeFormato(caminho, 'tem de ser uma imagem em data URL');
  const achado = DATA_URL.exec(valor.slice(0, 80));
  if (!achado) throw new ErroDeFormato(caminho, 'não é uma data URL em base64');
  return { mime: achado[1], base64: valor.slice(achado[0].length) };
}

function conferirOBase64(base64, caminho) {
  if (base64.length % 4 !== 0 || !BASE64.test(base64)) throw new ErroDeFormato(caminho, 'base64 inválido');
}

function validarImagem(valor, esquema, caminho) {
  const { mime, base64 } = separarDataUrl(valor, caminho);
  if (!esquema.tipos.includes(mime)) throw new ErroDeFormato(caminho, 'tipo de imagem não aceito');
  conferirOBase64(base64, caminho);
  if (bytesDoBase64(base64) > esquema.maximoDeBytes) throw new ErroDeFormato(caminho, 'imagem grande demais');
  return { mime, base64 };
}

const VALIDADORES = {
  texto: validarTexto,
  opcao: validarOpcao,
  inteiro: validarInteiro,
  numero: validarNumero,
  logico: validarLogico,
  objeto: validarObjeto,
  lista: validarLista,
  imagem: validarImagem,
};

export function validar(valor, esquema, caminho = 'corpo') {
  if (valor === null) return null;
  return VALIDADORES[esquema.tipo](valor, esquema, caminho);
}
