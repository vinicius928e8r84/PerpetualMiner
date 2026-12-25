'use strict';

(function (raiz) {
  const LIGADO = false;
  const ENDERECO = 'https://funil.invalid/contar';
  const CHAVE = 'pm_funil_primeiro_cartao';
  const CHAVE_DO_ACEITE = 'pm_funil_aceite';
  const TRANCA = 'pm-funil';
  const PRAZO_DE_ENTREGA_EM_MS = 3 * 24 * 60 * 60 * 1000;
  const FORMATO = 1;
  const ORIGENS = Object.freeze(['loja', 'landing', 'ankiweb', 'github', 'youtube', 'reddit', 'indicacao', 'outra', 'desconhecida']);
  const ESTADO = Object.freeze({ ESPERANDO: 'esperando', ENTREGANDO: 'entregando', ENCERRADO: 'encerrado' });
  const SEM_ACEITE = 'sem_aceite';
  const DESLIGADO = 'desligado';

  const origemConhecida = origem => (ORIGENS.includes(origem) ? origem : 'desconhecida');
  const naoAdiantaRepetir = resposta => resposta.ok || resposta.status === 400;

  function criar(storage, { ligado = LIGADO, endereco = ENDERECO, tranca = navigator.locks, buscar = (...pedido) => fetch(...pedido), sortear = () => crypto.randomUUID(), agora = Date.now } = {}) {
    const ler = async chave => (await storage.get(chave))[chave];
    const gravar = situacao => storage.set({ [CHAVE]: situacao });
    const encerrar = () => gravar({ estado: ESTADO.ENCERRADO });
    const umPorVez = passo => (ligado ? tranca.request(TRANCA, passo) : Promise.resolve(DESLIGADO));

    async function mandar({ bilhete, origem }) {
      try {
        return naoAdiantaRepetir(await buscar(endereco, {
          method: 'POST',
          body: JSON.stringify({ formato: FORMATO, etapa: 'primeiro_cartao', origem, bilhete }),
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          cache: 'no-store',
        }));
      } catch {
        return false;
      }
    }

    async function entregar(situacao) {
      const venceu = agora() - situacao.desde > PRAZO_DE_ENTREGA_EM_MS;
      if (venceu || await mandar(situacao)) {
        await encerrar();
        return ESTADO.ENCERRADO;
      }
      return ESTADO.ENTREGANDO;
    }

    const temAceite = async () => await ler(CHAVE_DO_ACEITE) === true;

    async function comecarAEntrega(origem) {
      const situacao = { estado: ESTADO.ENTREGANDO, bilhete: sortear(), origem: origemConhecida(origem), desde: agora() };
      await gravar(situacao);
      return entregar(situacao);
    }

    async function encerrarSemAceite() {
      await encerrar();
      return SEM_ACEITE;
    }

    const prepararNaInstalacao = () => umPorVez(async () => {
      if (await ler(CHAVE) === undefined) await gravar({ estado: ESTADO.ESPERANDO });
      return ESTADO.ESPERANDO;
    });

    const contar = ({ cartoesCriados, origem } = {}) => umPorVez(async () => {
      const situacao = await ler(CHAVE);
      if (situacao?.estado !== ESTADO.ESPERANDO || !(cartoesCriados > 0)) return situacao?.estado ?? null;
      return await temAceite() ? comecarAEntrega(origem) : encerrarSemAceite();
    });

    const tentarDeNovo = () => umPorVez(async () => {
      const situacao = await ler(CHAVE);
      if (situacao?.estado !== ESTADO.ENTREGANDO) return situacao?.estado ?? null;
      return await temAceite() ? entregar(situacao) : encerrarSemAceite();
    });

    return Object.freeze({ prepararNaInstalacao, contar, tentarDeNovo });
  }

  raiz.FunilDoPrimeiroCartao = Object.freeze({ CHAVE, CHAVE_DO_ACEITE, LIGADO, ORIGENS, PRAZO_DE_ENTREGA_EM_MS, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
