import { comentarioPrivado, comentarioPublico, corpoPrivado, corpoPublico } from './corpos.mjs';
import { filtrar } from './filtro.mjs';
import { impressaoDaPessoa, impressaoDe, quemE, semDescricaoNemCodigo } from './impressao.mjs';

export const ETIQUETAS_PUBLICAS = Object.freeze(['relato-do-usuario', 'needs-triage']);
export const ETIQUETA_DE_REVISAO = 'revisar-antes-de-publicar';

const CRIADO = 201;
const REPETIDO = 200;
const EM_REVISAO = 202;

const quantosAnexos = relato => relato.privado.anexos?.length ?? 0;
const desfechoDeRevisao = () => ({ status: EM_REVISAO, corpo: { emRevisao: true } });

async function publicar(contexto, privada, d) {
  const { relato, descricao, impressao, titulo, registro } = contexto;
  const publica = await d.publico.abrir({
    titulo,
    corpo: corpoPublico({ publico: relato.publico, descricao, privada: { repo: d.nomeDoRepoPrivado, numero: privada.numero }, anexos: quantosAnexos(relato) }),
    etiquetas: [...ETIQUETAS_PUBLICAS],
  });
  await d.estado.guardarImpressao(impressao, { publica, privada: privada.numero, ...registro });
  const corpo = corpoPrivado({ ...contexto, publica: { repo: d.repoPublico, ...publica } });
  await d.privado.reescrever(privada.numero, corpo);
  return { status: CRIADO, corpo: { issue: publica.numero, url: publica.url } };
}

const semAsImagens = relato => {
  const { captura, anexos, ...resto } = relato.privado;
  return { ...relato, privado: resto };
};

async function criar(contexto, d) {
  const { relato, tirouAlgo, impressao, titulo, quem } = contexto;
  const registro = { pessoas: { [quem]: { vezes: 1, hora: relato.publico.hora } } };
  const imagens = await d.privado.guardarImagens(relato.privado, d.sortear());
  const completo = { ...contexto, registro, imagens, publica: null };
  const privada = await d.privado.abrir({ titulo, corpo: corpoPrivado(completo), etiquetas: tirouAlgo ? [ETIQUETA_DE_REVISAO] : [] });
  if (tirouAlgo) {
    await d.estado.guardarImpressao(impressao, { publica: null, privada: privada.numero, ...registro });
    return desfechoDeRevisao();
  }
  const faltaAPublica = { relato: semAsImagens(relato), descricao: contexto.descricao, titulo, imagens };
  await d.estado.guardarImpressao(impressao, { publica: null, privada: privada.numero, ...registro, faltaAPublica });
  return publicar(completo, privada, d);
}

async function completar({ impressao }, conhecida, d) {
  const { relato, descricao, titulo, imagens } = conhecida.faltaAPublica;
  const registro = { pessoas: conhecida.pessoas };
  const contexto = { relato, descricao, tirouAlgo: false, impressao, titulo, imagens, registro };
  return publicar(contexto, { numero: conhecida.privada }, d);
}

const comoUmaPessoaSo = conhecida => ({ anteriores: { vezes: conhecida.vezes ?? 1 } });

function repeticaoDe(conhecida, relato, quem) {
  const antes = conhecida.pessoas ?? comoUmaPessoaSo(conhecida);
  const mesmaPessoa = Object.hasOwn(antes, quem);
  const vezes = (antes[quem]?.vezes ?? 0) + 1;
  const hora = mesmaPessoa ? antes[quem].hora : relato.publico.hora;
  const pessoas = { ...antes, [quem]: { vezes, hora } };
  return { pessoas, aviso: { mesmaPessoa, vezes, pessoas: Object.keys(pessoas).length } };
}

async function repetir({ relato, impressao, quem }, conhecida, d) {
  const { pessoas, aviso } = repeticaoDe(conhecida, relato, quem);
  const imagens = await d.privado.guardarImagens(relato.privado, d.sortear());
  await d.privado.comentar(conhecida.privada, comentarioPrivado({ relato, imagens, aviso }));
  if (conhecida.publica) await d.publico.comentar(conhecida.publica.numero, comentarioPublico({ publico: relato.publico, aviso }));
  await d.estado.guardarImpressao(impressao, { ...conhecida, pessoas });
  if (!conhecida.publica) return desfechoDeRevisao();
  return { status: REPETIDO, corpo: { issue: conhecida.publica.numero, url: conhecida.publica.url, repetido: true } };
}

function ehOutroRelatoDaMesmaPessoa(conhecida, relato, quem) {
  const antes = conhecida.pessoas?.[quem];
  return antes !== undefined && (antes.hora === undefined || antes.hora !== relato.publico.hora);
}

const eNovoProblema = (conhecida, { relato, descricao, quem }) => semDescricaoNemCodigo(relato, descricao) && ehOutroRelatoDaMesmaPessoa(conhecida, relato, quem);

async function buscarConhecida(d, { relato, descricao, quem }, compartilhada) {
  const propria = semDescricaoNemCodigo(relato, descricao) ? await impressaoDaPessoa(compartilhada, quem) : null;
  const daPessoa = propria ? await d.estado.buscarImpressao(propria) : undefined;
  if (daPessoa) return { conhecida: daPessoa, onde: propria, propria };
  return { conhecida: await d.estado.buscarImpressao(compartilhada), onde: compartilhada, propria };
}

const BARRADO = espera => ({ espera });

function planoDe(conhecida, contexto) {
  if (conhecida?.faltaAPublica) return { gasto: { repeticao: false }, executar: d => completar(contexto, conhecida, d) };
  if (conhecida && !eNovoProblema(conhecida, contexto)) return { gasto: { repeticao: true }, executar: d => repetir(contexto, conhecida, d) };
  return null;
}

async function abrirNova(contexto, { conhecida, propria, compartilhada }, d) {
  const { relato, descricao } = contexto;
  const titulo = await d.titulador.titular({ publico: relato.publico, descricao });
  return criar({ ...contexto, impressao: conhecida ? propria : compartilhada, titulo }, d);
}

export async function relatar(relato, d, gastar) {
  const filtrada = filtrar(relato.descricao);
  const quem = await quemE(relato.instalacao);
  const compartilhada = await impressaoDe(relato, filtrada.texto, quem);
  const { conhecida, onde, propria } = await buscarConhecida(d, { relato, descricao: filtrada.texto, quem }, compartilhada);
  const contexto = { relato, descricao: filtrada.texto, tirouAlgo: filtrada.tirouAlgo, impressao: onde, quem };
  const plano = planoDe(conhecida, contexto);
  const espera = await gastar(plano?.gasto ?? { repeticao: false });
  if (espera !== null) return BARRADO(espera);
  return plano ? plano.executar(d) : abrirNova(contexto, { conhecida, propria, compartilhada }, d);
}
