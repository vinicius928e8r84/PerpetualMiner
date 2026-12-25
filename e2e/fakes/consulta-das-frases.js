'use strict';

const CONSULTA_DAS_FRASES = /^\/usuarios\/[^/]+:runQuery$/;
const HORA_DA_LEITURA = '2026-11-06T00:00:00Z';

const ehConsultaDasFrases = (metodo, caminhoCompleto) => metodo === 'POST' && CONSULTA_DAS_FRASES.test(caminhoCompleto);

function respostaDaConsulta(documentosDe, caminho, { from: [{ collectionId }], where: { fieldFilter: { field, value } }, limit }) {
  const pedido = JSON.stringify(value);
  const achados = documentosDe(`${caminho.replace(/:runQuery$/, '')}/${collectionId}`)
    .filter(({ fields }) => JSON.stringify(fields[field.fieldPath]) === pedido)
    .slice(0, limit)
    .map(document => ({ document, readTime: HORA_DA_LEITURA }));
  return achados.length ? achados : [{ readTime: HORA_DA_LEITURA }];
}

module.exports = { ehConsultaDasFrases, respostaDaConsulta };
