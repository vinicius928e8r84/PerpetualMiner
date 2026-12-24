'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, Contexto, IDIOMAS, SituacaoDoEnvio, PedidoDoEnvio, AbrirOAnki } = raiz;
  const { elemento } = Veio;
  const { ESTADO } = SituacaoDoEnvio;

  const ETAPAS = [
    ['queued', 'naFila'],
    ['generate_cards', 'criandoCartoes'],
    ['extract_prompts', 'preparandoImagens'],
    ['generate_audio', 'gerandoAudio'],
    ['generate_images', 'escolhendoImagens'],
    ['wait_anki', 'esperandoOAnki'],
    ['send_to_anki', 'enviandoAoAnki'],
  ];
  const FORA_DAS_ETAPAS = {
    [ESTADO.CRIANDO]: ['ENV-24.pedindo', ''], [ESTADO.NAO_COMECOU]: ['ENV-07.naoComecou', 'erro'], [ESTADO.DESCONHECIDO]: ['ENV-23.etapa', 'erro'],
    [ESTADO.CONCLUIDO]: ['ENV-07.concluido', 'ok'], [ESTADO.EM_PARTE]: ['ENV-07.concluidoEmParte', 'erro'], [ESTADO.NAO_CONCLUIDO]: ['ENV-07.falhou', 'erro'],
    [ESTADO.APAGADO]: ['ENV-07.falhou', 'erro'],
  };
  const NAO_ANDOU = [ESTADO.CRIANDO, ESTADO.NAO_COMECOU, ESTADO.DESCONHECIDO];
  const IDIOMA_DO_LANG = { en: 'INGLES', ru: 'RUSSO' };

  function nomeDoIdioma(lang) {
    return IDIOMAS[IDIOMA_DO_LANG[lang]].toLowerCase();
  }

  const nomeDaEtapa = stage => ETAPAS.find(([etapa]) => etapa === stage)?.[1] || null;

  const GERENCIAR_USO = 'https://chatgpt.com/settings/usage';

  function irAoCardDaIA() {
    document.getElementById('modal-envio-fechar')?.click();
    location.hash = '#configuracoes/ia';
  }

  function escrever(paragrafo, partes) {
    if (typeof partes === 'string') return void (paragrafo.textContent = partes);
    paragrafo.replaceChildren(...partes.flatMap((parte, i) => {
      const frase = document.createElement('span');
      frase.textContent = parte.texto ?? parte;
      return [...(i ? [' '] : []), frase, ...(parte.acao ? [' ', AbrirOAnki.botaoDaFala(parte.acao)] : [])];
    }));
  }

  function ligacaoDeUso(rotulo, classe) {
    const link = elemento('a', classe, rotulo);
    Object.assign(link, { href: GERENCIAR_USO, target: '_blank', rel: 'noopener noreferrer' });
    return link;
  }

  function linhasDoMotivo(codigo) {
    const dito = PedidoDoEnvio.doMotivo(codigo);
    if (!dito) return [];
    const linha = elemento('p', 'envio-resumo__linha', dito.motivo);
    const uso = PedidoDoEnvio.gerenciarUso(dito.ajuda);
    if (uso) linha.append(' ', ligacaoDeUso(uso, 'veio-botao veio-botao--link'));
    const daChave = PedidoDoEnvio.ROTULO_DA_CHAVE[dito.ajuda];
    return daChave ? [linha, botao(textoDaVoz(daChave), 'usar-chave', PedidoDoEnvio.irAoCardDaChave)] : [linha];
  }

  function etapaDeSete({ indice }) {
    return textoDaVoz('ENV-08.etapa', { n: indice + 1, total: ETAPAS.length });
  }

  function montarEtapas(situacao, rotuladoPor) {
    const { indice, fracao, fim, semEtapas, tom, pct } = situacao;
    const etapas = elemento('div', `envio-cartao__etapas${tom ? ` envio-cartao__etapas--${tom}` : ''}`);
    etapas.setAttribute('role', 'progressbar');
    etapas.setAttribute('aria-labelledby', rotuladoPor);
    etapas.setAttribute('aria-valuemin', '0');
    etapas.setAttribute('aria-valuemax', '100');
    etapas.setAttribute('aria-valuenow', String(pct));
    if (indice != null) etapas.setAttribute('aria-valuetext', etapaDeSete(situacao));
    const etapaFeita = k => fim || k < indice;
    ETAPAS.forEach((_, k) => {
      const segmento = document.createElement('i');
      if (!semEtapas && etapaFeita(k)) segmento.className = 'feito';
      if (!fim && k === indice) {
        const enchendo = document.createElement('b');
        enchendo.style.width = `${Math.round(fracao * 100)}%`;
        segmento.append(enchendo);
      }
      etapas.append(segmento);
    });
    return etapas;
  }

  function botaoLink(rotulo, foco, aoUsar) {
    const no = elemento('button', 'veio-botao veio-botao--link envio-cartao__acao', rotulo);
    no.type = 'button';
    no.dataset.foco = foco;
    no.addEventListener('click', aoUsar);
    return no;
  }

  function botao(rotulo, foco, aoUsar) {
    const no = elemento('button', 'veio-botao veio-botao--secundario veio-botao--compacto', rotulo);
    no.type = 'button';
    no.dataset.foco = foco;
    no.addEventListener('click', aoUsar);
    return no;
  }

  function montarAcoes(acoes) {
    const lista = elemento('div', 'envio-cartao__acoes');
    for (const { rotulo, foco, href, principal, emAndamento, aoUsar } of acoes) {
      const no = href ? elemento('a', `veio-botao veio-botao--${principal ? 'primario' : 'secundario'} veio-botao--compacto`, rotulo) : botao(rotulo, foco, aoUsar);
      if (href) Object.assign(no, { href, target: '_blank', rel: 'noopener noreferrer' });
      no.dataset.foco = foco;
      if (emAndamento) no.setAttribute('aria-disabled', 'true');
      lista.append(no);
    }
    return lista;
  }

  function montarTitulo(envio) {
    const titulo = elemento('h3', 'envio-cartao__titulo', textoDaVoz('ENV-08.titulo', { idioma: nomeDoIdioma(envio.lang), n: envio.ids.length }));
    titulo.id = `envio-titulo-${envio.id}`;
    return titulo;
  }

  function montarTopo(titulo, retrato) {
    const rotuloDaEtapa = elemento('span', `envio-cartao__etapa${retrato.tom ? ` envio-cartao__etapa--${retrato.tom}` : ''}`, textoDaVoz(retrato.etapa));
    return elemento('div', 'envio-cartao__topo', titulo, rotuloDaEtapa);
  }

  function montarMotivo(texto) {
    const motivo = elemento('p', 'envio-cartao__motivo');
    escrever(motivo, texto);
    return motivo;
  }

  const temAcaoSolta = pedido => Boolean(pedido?.rotulo && !pedido.acoes);

  function montarAcaoSolta(pedido) {
    const acao = botaoLink(pedido.rotulo, pedido.foco, pedido.aoUsar);
    if (pedido.emAndamento) acao.setAttribute('aria-disabled', 'true');
    return pedido.ligacao ? [acao, ligacaoDeUso(pedido.ligacao, 'veio-botao veio-botao--link envio-cartao__acao')] : [acao];
  }

  function reportarAFalha(retrato) {
    if (!retrato.falhou) return [];
    const reportar = Veio.botaoDeReportar?.(retrato.etapa.split('.')[0], { classe: 'veio-botao veio-botao--link relato-no-aviso' });
    return reportar ? [reportar] : [];
  }

  function montarLinhaDeBaixo(pedido, retrato, atualizadoEm) {
    const atualizado = textoDaVoz('ENV-08.atualizado', { quando: Contexto.haQuanto(atualizadoEm) });
    const meta = elemento('div', 'envio-cartao__meta');
    if (temAcaoSolta(pedido)) meta.append(...montarAcaoSolta(pedido));
    meta.append(...reportarAFalha(retrato));
    meta.append(elemento('span', '', retrato.indice == null ? atualizado : `${etapaDeSete(retrato)} · ${atualizado}`));
    return meta;
  }

  const atualizadoEmDe = (estado, envio) => (estado?.updatedAt ? Date.parse(estado.updatedAt) : envio.criadoEm);

  function linhasDaCausa(envio, estado, atualizadoEm) {
    return [
      `${envio.jobId || envio.id} · lang=${envio.lang} · stage=${estado?.stage || 'queued'}`,
      `updatedAt ${estado?.updatedAt || new Date(atualizadoEm).toISOString()}`,
      estado?.lastError || '',
    ];
  }

  function causaDoCartao(envio, estado, atualizadoEm, falhas) {
    if (envio.falhaAoCriar) return envio.falhaAoCriar.causa;
    return [...linhasDaCausa(envio, estado, atualizadoEm), ...falhas].filter(Boolean).join('\n');
  }

  function montarMotivoEAcoes(pedido) {
    return [pedido?.motivo && montarMotivo(pedido.motivo), pedido?.acoes && montarAcoes(pedido.acoes)].filter(Boolean);
  }

  function assinaturaDoCartao(retrato, pedido, meta, causa) {
    return [retrato.etapa, retrato.pct, retrato.tom, pedido?.motivo || '', pedido?.acoes?.map(a => a.rotulo + a.emAndamento) || '', meta.textContent, causa].join('|');
  }

  function criar({ remessa }) {
    async function tentarDeNovo(envio) {
      if (await remessa.tentarDeNovo(envio)) Veio.mostrarToastDeSucesso(textoDaVoz('ENV-14.sucesso'));
    }

    async function usarAChave(envio) {
      if ((await remessa.usarAChave(envio))?.semChave) irAoCardDaIA();
    }

    async function gerarImagens(envio) {
      if ((await remessa.gerarImagens(envio))?.semChave) irAoCardDaIA();
    }

    async function abrirOAnki(envio) {
      const sucesso = await remessa.abrirOAnki(envio);
      if (sucesso) Veio.mostrarToastDeSucesso(sucesso);
    }

    const acoes = { esquecerOEnvio: envio => remessa.esquecerOEnvio(envio), tentarDeNovo, usarAChave, gerarImagens, abrirOAnki, abrirOPerfil: envio => remessa.abrirOPerfil(envio) };

    function retratoDe(situacao) {
      const fora = FORA_DAS_ETAPAS[situacao.estado];
      if (fora) {
        const andou = !NAO_ANDOU.includes(situacao.estado);
        return { etapa: fora[0], tom: fora[1], falhou: fora[1] === 'erro', fim: situacao.estado !== ESTADO.CRIANDO, semEtapas: !andou, pct: andou ? 100 : 0 };
      }
      const indice = Math.max(0, ETAPAS.findIndex(([stage]) => stage === situacao.etapa));
      const fracao = situacao.total > 0 ? Math.min(1, situacao.feitos / situacao.total) : 0;
      return { etapa: `ENV-07.${ETAPAS[indice][1]}`, indice, fracao, pct: Math.round(((indice + fracao) / ETAPAS.length) * 100), tom: '' };
    }

    function montarCartao({ envio, situacao, estado: doJob, falhaAoRetomar, espera }) {
      const estado = envio.jobId && situacao.estado !== ESTADO.DESCONHECIDO ? doJob || { status: 'queued', stage: 'queued' } : undefined;
      const atualizadoEm = atualizadoEmDe(estado, envio);
      const retrato = retratoDe(situacao);
      const pedido = PedidoDoEnvio.de({ envio, situacao, estado, falhou: Boolean(falhaAoRetomar), espera }, acoes);
      if (pedido) retrato.tom = 'calmo';
      const titulo = montarTitulo(envio);
      const cartao = elemento('section', 'envio-cartao');
      cartao.setAttribute('role', 'group');
      cartao.setAttribute('aria-labelledby', titulo.id);
      cartao.append(montarTopo(titulo, retrato), montarEtapas(retrato, titulo.id));
      cartao.append(...montarMotivoEAcoes(pedido));
      const meta = montarLinhaDeBaixo(pedido, retrato, atualizadoEm);
      cartao.append(meta);
      const causa = causaDoCartao(envio, estado, atualizadoEm, [falhaAoRetomar, espera.naoAbriu?.causa]);
      if (causa) cartao.append(Veio.montarDetalhes(causa));
      cartao.dataset.assinatura = assinaturaDoCartao(retrato, pedido, meta, causa);
      return cartao;
    }

    return { montarCartao, acoes };
  }

  function nomeDoBaralho({ lang, baralho }) {
    return raiz.AjustesDeEnvio.nomeDoBaralho(baralho || raiz.AjustesDeEnvio.atual()[lang].deckName);
  }

  function comOReportar(tentar, codigo) {
    const reportar = Veio.botaoDeReportar?.(codigo, { classe: 'veio-botao veio-botao--fantasma veio-botao--compacto relato-no-aviso' });
    return reportar ? elemento('div', 'relato-par', tentar, reportar) : tentar;
  }

  function montarBlocoDoResumo(idioma, aoTentar) {
    const bloco = elemento('section', 'envio-resumo__baralho');
    bloco.setAttribute('role', 'group');
    const titulo = elemento('h3', 'envio-resumo__idioma', IDIOMAS[IDIOMA_DO_LANG[idioma.lang]]);
    titulo.id = `envio-resumo-${idioma.lang}`;
    bloco.setAttribute('aria-labelledby', titulo.id);
    bloco.append(
      titulo,
      elemento('p', 'envio-resumo__cartoes', textoDaVoz('ENV-10.cartoes', { n: idioma.cartoes })),
    );
    const baralho = nomeDoBaralho(idioma);
    if (baralho) bloco.append(elemento('p', 'envio-resumo__nome', textoDaVoz('ENV-10.noBaralho', { baralho })));
    if (idioma.duplicadas.length) {
      bloco.append(elemento('p', 'envio-resumo__linha', textoDaVoz('ENV-10.jaEstavam', { n: idioma.duplicadas.length })));
    }
    if (idioma.falhas) {
      bloco.append(elemento('p', 'envio-resumo__linha envio-resumo__linha--erro', textoDaVoz('ENV-10.naoEntraram', { n: idioma.falhas })), ...linhasDoMotivo(idioma.codigo));
      const tentar = botao(textoDaVoz('ENV-10.tentarDeNovo'), 'tentar', () => aoTentar(idioma.lang));
      tentar.prepend(Veio.iconeVeio('atualizar'));
      bloco.append(comOReportar(tentar, 'ENV-10'));
    }
    return bloco;
  }

  raiz.CartaoDoEnvio = Object.freeze({ ETAPAS, nomeDoIdioma, nomeDaEtapa, botao, elemento, montarBlocoDoResumo, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
