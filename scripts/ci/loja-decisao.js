'use strict';

const PREFIXO_DA_TAG = 'extensao/v';

const numerosDa = versao => versao.split('.').map(Number);

function compararVersoes(a, b) {
  const [x, y] = [numerosDa(a), numerosDa(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const diferenca = (x[i] ?? 0) - (y[i] ?? 0);
    if (diferenca) return diferenca;
  }
  return 0;
}

const maiorVersao = versoes => versoes.filter(Boolean).reduce((maior, versao) => (compararVersoes(versao, maior) > 0 ? versao : maior));

function proximaVersao(versoes) {
  const numeros = numerosDa(maiorVersao(versoes));
  numeros[numeros.length - 1] += 1;
  return numeros.join('.');
}

const nomeDaTag = versao => `${PREFIXO_DA_TAG}${versao}`;

const versaoDaTag = tag => (tag.startsWith(PREFIXO_DA_TAG) ? tag.slice(PREFIXO_DA_TAG.length) : null);

function ultimaEnviada(tags) {
  const enviadas = tags.filter(({ nome }) => /^\d+(\.\d+){0,3}$/.test(versaoDaTag(nome) ?? ''));
  if (!enviadas.length) return null;
  const maior = enviadas.reduce((acima, tag) => (compararVersoes(versaoDaTag(tag.nome), versaoDaTag(acima.nome)) > 0 ? tag : acima));
  return { versao: versaoDaTag(maior.nome), sha: maior.sha };
}

function decidir({ headSha, verde, ultima, emRevisao }) {
  if (ultima && ultima.sha === headSha) return { publicar: false, motivo: `a main não mudou desde a versão ${ultima.versao} enviada à loja (${headSha.slice(0, 7)})` };
  if (!verde.ok) return { publicar: false, motivo: `a main não está verde, então nada foi enviado: ${verde.mensagem}` };
  if (emRevisao) return { publicar: false, motivo: 'já há uma versão em revisão na loja (ou aprovada e esperando a publicação); nada foi enviado, e o envio espera a próxima rodada (outro Commit verde ou o cron das 08:30) sem reenviar enquanto houver envio pendente' };
  return { publicar: true, motivo: ultima ? `a main mudou desde a versão ${ultima.versao}` : 'nenhuma versão foi enviada por este fluxo ainda' };
}

module.exports = { PREFIXO_DA_TAG, compararVersoes, maiorVersao, proximaVersao, nomeDaTag, ultimaEnviada, decidir };
