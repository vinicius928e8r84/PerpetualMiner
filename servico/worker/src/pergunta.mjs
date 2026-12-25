const contextoNaLinha = ({ contexto }) => (contexto ? ` [Contexto: ${contexto}]` : '');
const linhaDoTermo = pedido => `${pedido.termo} : ${pedido.frase}${contextoNaLinha(pedido)}`;

const doTermoSecundario = pedido => [
  'This run is for a SECONDARY keyword.',
  `Target keyword for this card: ${pedido.termo}`,
  `Original full phrase: ${pedido.frase}`,
  'Treat the supplied line as coming from a multi-keyword entry where this keyword was NOT the first one.',
  'You MUST follow the Secondary Keywords rule from the system prompt.',
  'Create a brand-new short natural sentence for the Front using the target keyword.',
  'Preserve the same sense, domain, tone, and universe implied by the original phrase and context.',
  'Do not repeat the original phrase.',
  '',
  'Input Format:',
  linhaDoTermo(pedido),
].join('\n');

const pedirFraseNova = ({ termo, frase, contexto }) => `Write a new example sentence using the word or phrase '${termo}'.${contexto ? ` Context: ${contexto}.` : ''} (Original sentence for reference: "${frase}")`;

const CORRECOES = {
  termo_errado: ({ termo }) => [
    'Regenerate the card because the previous response focused on only part of the target keyword.',
    `Exact target keyword/expression: ${termo}`,
    `The Back field MUST start with exactly "${termo}" before the IPA.`,
    `The Front field MUST highlight the full expression as "*${termo}*", or in the form of its words exactly as it is written in the phrase (for example *turned down* when the phrase says turned down), not a subword inside it.`,
    'Never rewrite the phrase to make the expression fit.',
    'Do not create a card for a subword inside the target expression.',
  ].join('\n'),
  frase_alterada: ({ frase }) => [
    'Regenerate the card because the previous Front dropped or changed words of the original phrase.',
    `The Front field MUST be exactly this phrase, every word, with only the keyword between asterisks: ${frase}`,
  ].join('\n'),
};

const MENSAGENS = {
  en: pedido => (pedido.termo_secundario ? doTermoSecundario(pedido) : linhaDoTermo(pedido)),
  ru: pedido => `${pedido.termo_secundario ? pedirFraseNova(pedido) : pedido.frase}${pedido.contexto ? `\n[Context: ${pedido.contexto}]` : ''}`,
};

function comACorrecao(mensagem, pedido) {
  return pedido.correcao ? `${mensagem}\n\n${CORRECOES[pedido.correcao](pedido)}` : mensagem;
}

export function montarAPergunta(pedido, instrucoes) {
  return { instrucao: instrucoes[`${pedido.idioma}_${pedido.nivel}`], mensagem: comACorrecao(MENSAGENS[pedido.idioma](pedido), pedido) };
}
