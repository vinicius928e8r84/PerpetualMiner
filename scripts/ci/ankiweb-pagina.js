'use strict';

const CODIGO_DO_COMPLEMENTO = '1108882947';
const ENDERECO_DA_INFORMACAO = 'https://ankiweb.net/svc/shared/item-info';
const ARQUIVO_DOS_CAMPOS = 'docs/ankiweb/campos.json';
const ARQUIVO_DA_DESCRICAO = 'docs/ankiweb/pagina.html';
const NOMES = { titulo: 'título', tags: 'tags', suporte: 'página de suporte', descricao: 'descrição' };
const NUMERO_NO_PROTOBUF = { titulo: 5, tags: 6, descricao: 9, suporte: 12 };

const normalizarDescricao = texto => String(texto)
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/ rel="noopener noreferrer"/g, '')
  .replace(/\s+/g, ' ')
  .trim();
const normalizarTags = texto => String(texto).split(/\s+/).filter(Boolean).sort().join(' ');
const normalizarTexto = texto => String(texto).trim();

function camposDoRepositorio(lerArquivo) {
  const fixos = JSON.parse(lerArquivo(ARQUIVO_DOS_CAMPOS));
  return { titulo: fixos.titulo, tags: fixos.tags, suporte: fixos.suporte, descricao: lerArquivo(ARQUIVO_DA_DESCRICAO).replace(/<!--[\s\S]*?-->\s*/g, '').trim(), licenca: fixos.licenca };
}

function camposDoRepositorioOuNada(lerArquivo) {
  try {
    return camposDoRepositorio(lerArquivo);
  } catch {
    return null;
  }
}

function lerVarint(bytes, inicio) {
  let posicao = inicio;
  let valor = 0;
  for (let passo = 0; ; passo += 7) {
    const byte = bytes[posicao++];
    if (byte === undefined) throw new Error('o AnkiWeb respondeu um corpo cortado');
    valor += (byte & 0x7f) * 2 ** passo;
    if (!(byte & 0x80)) return { valor, fim: posicao };
  }
}

const LEITORES_DE_VALOR_DO_PROTOBUF = {
  0: (bytes, posicao) => ({ fim: lerVarint(bytes, posicao).fim }),
  1: (_bytes, posicao) => ({ fim: posicao + 8 }),
  2: (bytes, posicao) => {
    const tamanho = lerVarint(bytes, posicao);
    return { valor: Buffer.from(bytes.subarray(tamanho.fim, tamanho.fim + tamanho.valor)), fim: tamanho.fim + tamanho.valor };
  },
  5: (_bytes, posicao) => ({ fim: posicao + 4 }),
};

function lerCampoDoProtobuf(bytes, inicio) {
  const chave = lerVarint(bytes, inicio);
  const tipo = chave.valor % 8;
  const lerValor = LEITORES_DE_VALOR_DO_PROTOBUF[tipo];
  if (!lerValor) throw new Error(`o AnkiWeb respondeu um corpo que não entendo (tipo ${tipo})`);
  return { numero: Math.floor(chave.valor / 8), ...lerValor(bytes, chave.fim) };
}

function lerProtobuf(bytes) {
  const campos = new Map();
  let posicao = 0;
  while (posicao < bytes.length) {
    const campo = lerCampoDoProtobuf(bytes, posicao);
    if (campo.valor) campos.set(campo.numero, campo.valor);
    posicao = campo.fim;
  }
  return campos;
}

function decodificarInformacao(bytes) {
  const interno = lerProtobuf(bytes).get(1);
  if (!interno) throw new Error('a resposta do AnkiWeb não traz a página do complemento');
  const campos = lerProtobuf(interno);
  const pagina = {};
  for (const [nome, numero] of Object.entries(NUMERO_NO_PROTOBUF)) {
    if (!campos.has(numero)) throw new Error(`a página pública do AnkiWeb não traz ${NOMES[nome]}`);
    pagina[nome] = campos.get(numero).toString('utf8');
  }
  return pagina;
}

async function lerPaginaPublica({ buscar = (...args) => fetch(...args), agora = () => Date.now(), codigo = CODIGO_DO_COMPLEMENTO } = {}) {
  const resposta = await buscar(`${ENDERECO_DA_INFORMACAO}?sharedId=${codigo}&conferir=${agora()}`, { cache: 'no-store' });
  if (!resposta.ok) throw new Error(`o AnkiWeb respondeu ${resposta.status} ao pedir a página pública`);
  return decodificarInformacao(new Uint8Array(await resposta.arrayBuffer()));
}

function diferencas(repositorio, pagina) {
  const iguais = {
    titulo: normalizarTexto(repositorio.titulo) === normalizarTexto(pagina.titulo),
    tags: normalizarTags(repositorio.tags) === normalizarTags(pagina.tags),
    suporte: normalizarTexto(repositorio.suporte) === normalizarTexto(pagina.suporte),
    descricao: normalizarDescricao(repositorio.descricao) === normalizarDescricao(pagina.descricao),
  };
  return Object.keys(iguais).filter(campo => !iguais[campo]).map(campo => NOMES[campo]);
}

const camposQueDiferemNaPagina = async ({ lerArquivo, ...leitura }) => diferencas(camposDoRepositorio(lerArquivo), await lerPaginaPublica(leitura));

module.exports = { CODIGO_DO_COMPLEMENTO, ARQUIVO_DOS_CAMPOS, ARQUIVO_DA_DESCRICAO, normalizarDescricao, camposDoRepositorio, camposDoRepositorioOuNada, decodificarInformacao, lerPaginaPublica, diferencas, camposQueDiferemNaPagina };
