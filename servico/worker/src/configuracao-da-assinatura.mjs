const DIA_EM_MS = 86_400_000;

const seCasar = formato => valor => (formato.test(valor ?? '') ? valor : null);
const umEndereco = valor => (URL.canParse(valor) && new URL(valor).protocol === 'https:' ? valor : null);
const umPrazo = valor => (/^[1-9]\d{0,2}$/.test(valor ?? '') ? Number(valor) * DIA_EM_MS : null);

const CONFIGURACAO = {
  chave: ['STRIPE_CHAVE', seCasar(/^[rs]k_(?:test|live)_\w+$/)],
  segredoDoAviso: ['STRIPE_SEGREDO_DO_AVISO', seCasar(/^whsec_\S+$/)],
  preco: ['STRIPE_PRECO', seCasar(/^price_\w+$/)],
  moeda: ['STRIPE_MOEDA', seCasar(/^[a-z]{3}$/)],
  plano: ['ASSINATURA_PLANO', (valor, planos) => (planos.get(valor)?.pago ? valor : null)],
  prazoDaFalta: ['FALTA_DE_PAGAMENTO_EM_DIAS', umPrazo],
  voltaDeQuemAssinou: ['VOLTA_DE_QUEM_ASSINOU', umEndereco],
  voltaDeQuemDesistiu: ['VOLTA_DE_QUEM_DESISTIU', umEndereco],
  voltaDoPortal: ['VOLTA_DO_PORTAL', umEndereco],
};

export function lerAConfiguracaoDaAssinatura(env, planos) {
  const lida = Object.fromEntries(Object.entries(CONFIGURACAO).map(([campo, [nome, ler]]) => [campo, ler(env[nome], planos)]));
  return Object.values(lida).every(Boolean) ? lida : null;
}
