'use strict';

const RAIZ_DOS_DOCUMENTOS = 'projects/perpetualminer-4c219/databases/(default)/documents';

class DocumentosComHora extends Map {
  constructor(agora) {
    super();
    this.agora = agora;
    this.horas = new Map();
  }

  set(caminho, fields) {
    this.horas.set(caminho, new Date(this.agora()).toISOString());
    return super.set(caminho, fields);
  }

  documento(caminho) {
    return { name: nomeDoCaminho(caminho), fields: this.get(caminho), updateTime: this.horas.get(caminho) };
  }
}

function caminhoDoNome(nome) {
  return nome.replace(`${RAIZ_DOS_DOCUMENTOS}/`, '');
}

function nomeDoCaminho(caminho) {
  return `${RAIZ_DOS_DOCUMENTOS}/${caminho}`;
}

const SEGMENTO_SIMPLES = /^[A-Za-z_][A-Za-z_0-9]*/;
const SEGMENTO_ENTRE_CRASES = /^`((?:[^`\\]|\\.)+)`/;

const caminhoInvalido = caminho => new Error(`Invalid property path "${caminho}".`);

function primeiroSegmento(resto, caminho) {
  const simples = resto.match(SEGMENTO_SIMPLES);
  if (simples) return { nome: simples[0], tamanho: simples[0].length };
  const citado = resto.match(SEGMENTO_ENTRE_CRASES);
  if (citado) return { nome: citado[1].replace(/\\(.)/g, '$1'), tamanho: citado[0].length };
  throw caminhoInvalido(caminho);
}

function segmentosDoCaminhoDeCampo(caminho) {
  const segmentos = [];
  let resto = caminho;
  while (true) {
    const { nome, tamanho } = primeiroSegmento(resto, caminho);
    segmentos.push(nome);
    resto = resto.slice(tamanho);
    if (resto === '') return segmentos;
    if (resto[0] !== '.') throw caminhoInvalido(caminho);
    resto = resto.slice(1);
  }
}

function lerCampo(fields, [primeiro, ...resto]) {
  const valor = fields?.[primeiro];
  if (!resto.length || valor === undefined) return valor;
  return lerCampo(valor.mapValue?.fields, resto);
}

function gravarCampo(fields, [primeiro, ...resto], valor) {
  if (!resto.length) {
    if (valor === undefined) delete fields[primeiro];
    else fields[primeiro] = valor;
    return;
  }
  if (!fields[primeiro]?.mapValue) fields[primeiro] = { mapValue: { fields: {} } };
  fields[primeiro].mapValue.fields ||= {};
  gravarCampo(fields[primeiro].mapValue.fields, resto, valor);
}

function documentoComAMascara(anterior, fields, mascara) {
  if (!mascara.length) return fields;
  const novo = structuredClone(anterior || {});
  for (const segmentos of mascara) gravarCampo(novo, segmentos, lerCampo(fields, segmentos));
  return novo;
}

const faltaODocumento = (documentos, { update, currentDocument }) =>
  currentDocument?.exists === true && !documentos.has(caminhoDoNome(update.name));

function aplicarEscrita(documentos, { update, updateMask, delete: apagado }) {
  if (apagado) documentos.delete(caminhoDoNome(apagado));
  if (!update) return;
  const caminho = caminhoDoNome(update.name);
  const mascara = (updateMask?.fieldPaths || []).map(segmentosDoCaminhoDeCampo);
  documentos.set(caminho, documentoComAMascara(documentos.get(caminho), update.fields || {}, mascara));
}

module.exports = {
  RAIZ_DOS_DOCUMENTOS, DocumentosComHora, faltaODocumento, aplicarEscrita, documentoComAMascara, nomeDoCaminho, segmentosDoCaminhoDeCampo,
};
