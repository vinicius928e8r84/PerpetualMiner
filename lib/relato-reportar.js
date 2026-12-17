'use strict';

(function (raiz) {
  const POR_SITE_SEM_SUPORTE = 'site-sem-suporte';
  const POR_LUGAR_FIXO = 'lugar-fixo';

  const daPagina = () => ({
    janela: { largura: window.innerWidth, altura: window.innerHeight },
    tema: document.documentElement.getAttribute('data-tema'),
  });

  function criar(dependencias = {}) {
    const { RelatoGravado, RelatoMontagem, RelatoFila, RelatoCaptura, RelatoAviso, LogRecenteDoContexto, CaixinhaDeRelato, Veio, textoDaVoz } = raiz;
    const {
      armazenamento = chrome.storage.local,
      aoFundo = pedido => chrome.runtime.sendMessage(pedido),
      aoMudarOArmazenamento = ouvinte => chrome.storage.onChanged.addListener(ouvinte),
      gravado = RelatoGravado.criar(armazenamento),
      pedirCaptura = () => RelatoCaptura.pedir(),
      lerLog = () => LogRecenteDoContexto.ler(),
      caixinha = CaixinhaDeRelato,
      avisar = (titulo, opcoes) => Veio.mostrarToastDeSucesso(titulo, opcoes),
      ambiente = daPagina,
      agora = () => Date.now(),
    } = dependencias;

    async function pedirAoFundo(pedido) {
      try {
        const resposta = await aoFundo(pedido);
        return resposta?.ok === true ? resposta : null;
      } catch {
        return null;
      }
    }

    async function montarORelato(descricao, { tela, por, codigo, campos, fontes, anexos, captura, cliqueEm }) {
      const lido = await armazenamento.get(RelatoMontagem.CHAVES_DO_ARMAZENAMENTO);
      return RelatoMontagem.montar({
        instalacao: await gravado.instalacao(),
        descricao,
        origem: { tela: typeof tela === 'function' ? tela() : tela, por, codigo },
        ambiente: RelatoMontagem.ambienteDoContexto(ambiente()),
        fontes: { armazenamento: lido, ...(await fontes?.(lido)), log: await lerLog() },
        ...campos,
        anexos,
        captura,
        agora: agora(),
        cliqueEm,
      });
    }

    async function enviar(descricao, deOnde) {
      let resposta = null;
      try {
        resposta = await pedirAoFundo({ type: RelatoFila.MENSAGEM.ENVIAR, relato: await montarORelato(descricao, deOnde) });
      } catch {
        resposta = null;
      }
      const { falhou, titulo, ligacao } = RelatoAviso.daResposta(resposta, textoDaVoz);
      avisar(titulo, falhou ? { tom: 'erro' } : { ligacao });
    }

    async function abrirDepois({ tela, por = POR_LUGAR_FIXO, codigo = null, captura = false, campos, fontes }) {
      const cliqueEm = agora();
      const imagem = captura ? await pedirCaptura() : null;
      const doClique = campos?.() ?? {};
      caixinha.abrir({
        textos: por === POR_SITE_SEM_SUPORTE ? caixinha.textosDoSiteSemSuporte(textoDaVoz) : caixinha.textosDaVoz(textoDaVoz),
        consentido: await gravado.consentiu(),
        aoConsentir: () => gravado.consentir(),
        aoEnviar: (descricao, anexos) => enviar(descricao, { tela, por, codigo, campos: doClique, fontes, anexos, captura: imagem, cliqueEm }),
      });
    }

    const umPorVez = RelatoCaptura.umPedidoPorVez(abrirDepois);
    const abrir = pedido => (pedido.captura ? umPorVez(pedido) : abrirDepois(pedido));

    const tentarAgora = () => pedirAoFundo({ type: RelatoFila.MENSAGEM.TENTAR_AGORA });

    function acompanharAFila(aoMudar) {
      let guardados = 0;
      const guardar = valor => {
        const novo = RelatoFila.quantos(valor);
        if (novo === guardados) return;
        guardados = novo;
        aoMudar(guardados);
      };
      armazenamento.get({ [RelatoFila.CHAVE]: null }).then(lido => guardar(lido[RelatoFila.CHAVE]));
      aoMudarOArmazenamento((mudancas, area) => {
        if (area === 'local' && RelatoFila.CHAVE in mudancas) guardar(mudancas[RelatoFila.CHAVE].newValue);
      });
    }

    return { abrir, tentarAgora, acompanharAFila };
  }

  raiz.Reportar = Object.freeze({ POR_SITE_SEM_SUPORTE, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
