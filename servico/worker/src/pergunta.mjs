const MENSAGENS = {
  en: ({ termo, frase, contexto }) => `${termo} : ${frase}${contexto ? ` [Contexto: ${contexto}]` : ''}`,
  ru: ({ frase, contexto }) => `${frase}${contexto ? `\n[Context: ${contexto}]` : ''}`,
};

export function montarAPergunta(pedido, instrucoes) {
  return { instrucao: instrucoes[`${pedido.idioma}_${pedido.nivel}`], mensagem: MENSAGENS[pedido.idioma](pedido) };
}
