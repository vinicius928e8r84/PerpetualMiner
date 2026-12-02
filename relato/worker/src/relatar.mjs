import { comentarioPrivado, comentarioPublico, corpoPrivado, corpoPublico } from './corpos.mjs';
import { filtrar } from './filtro.mjs';
import { impressaoDe } from './impressao.mjs';

export const ETIQUETAS_PUBLICAS = Object.freeze(['relato-do-usuario', 'needs-triage']);
export const ETIQUETA_DE_REVISAO = 'revisar-antes-de-publicar';

const CRIADO = 201;
const REPETIDO = 200;
const EM_REVISAO = 202;

const quantosAnexos = relato => relato.privado.anexos?.length ?? 0;
const desfechoDeRevisao = () => ({ status: EM_REVISAO, corpo: { emRevisao: true } });

async function publicar(contexto, privada, d) {
  const { relato, descricao, impressao, titulo, vezes = 1 } = contexto;
  const publica = await d.publico.abrir({
    titulo,
    corpo: corpoPublico({ publico: relato.publico, descricao, privada: { repo: d.nomeDoRepoPrivado, numero: privada.numero }, anexos: quantosAnexos(relato) }),
    etiquetas: [...ETIQUETAS_PUBLICAS],
  });
  await d.estado.guardarImpressao(impressao, { publica, privada: privada.numero, vezes });
  const corpo = corpoPrivado({ ...contexto, publica: { repo: d.repoPublico, ...publica } });
  await d.privado.reescrever(privada.numero, corpo);
  return { status: CRIADO, corpo: { issue: publica.numero, url: publica.url } };
}

const semAsImagens = relato => {
  const { captura, anexos, ...resto } = relato.privado;
  return { ...relato, privado: resto };
};

async function criar(contexto, d) {
  const { relato, tirouAlgo, impressao, titulo } = contexto;
  const imagens = await d.privado.guardarImagens(relato.privado, d.sortear());
  const completo = { ...contexto, imagens, publica: null };
  const privada = await d.privado.abrir({ titulo, corpo: corpoPrivado(completo), etiquetas: tirouAlgo ? [ETIQUETA_DE_REVISAO] : [] });
  if (tirouAlgo) {
    await d.estado.guardarImpressao(impressao, { publica: null, privada: privada.numero, vezes: 1 });
    return desfechoDeRevisao();
  }
  const faltaAPublica = { relato: semAsImagens(relato), descricao: contexto.descricao, titulo, imagens };
  await d.estado.guardarImpressao(impressao, { publica: null, privada: privada.numero, vezes: 1, faltaAPublica });
  return publicar(completo, privada, d);
}

async function completar({ impressao }, conhecida, d) {
  const { relato, descricao, titulo, imagens } = conhecida.faltaAPublica;
  const contexto = { relato, descricao, tirouAlgo: false, impressao, titulo, imagens, vezes: conhecida.vezes };
  return publicar(contexto, { numero: conhecida.privada }, d);
}

async function repetir({ relato, impressao }, conhecida, d) {
  const vezes = conhecida.vezes + 1;
  const imagens = await d.privado.guardarImagens(relato.privado, d.sortear());
  await d.privado.comentar(conhecida.privada, comentarioPrivado({ relato, imagens, vezes }));
  if (conhecida.publica) await d.publico.comentar(conhecida.publica.numero, comentarioPublico({ publico: relato.publico, vezes }));
  await d.estado.guardarImpressao(impressao, { ...conhecida, vezes });
  if (!conhecida.publica) return desfechoDeRevisao();
  return { status: REPETIDO, corpo: { issue: conhecida.publica.numero, url: conhecida.publica.url, repetido: true } };
}

export async function relatar(relato, d) {
  const filtrada = filtrar(relato.descricao);
  const impressao = await impressaoDe(relato, filtrada.texto);
  const conhecida = await d.estado.buscarImpressao(impressao);
  const contexto = { relato, descricao: filtrada.texto, tirouAlgo: filtrada.tirouAlgo, impressao };
  if (conhecida?.faltaAPublica) return completar(contexto, conhecida, d);
  if (conhecida) return repetir(contexto, conhecida, d);
  const titulo = await d.titulador.titular({ publico: relato.publico, descricao: filtrada.texto });
  return criar({ ...contexto, titulo }, d);
}
