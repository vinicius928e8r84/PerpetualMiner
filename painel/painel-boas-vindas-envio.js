'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, AjustesDeEnvio, ConversaComOAnki, PedidoAoAnki, Configuracao, EnvioAcompanhado, ehRussa } = raiz;
  const { elemento } = Veio;
  const ESPERA_DA_LEITURA_MS = 1000;
  const ESPERA_DO_PERFIL_MS = 1000;
  const LIMITE_DA_ESPERA_DO_PERFIL_MS = 60 * 1000;
  const CONTEXTO_DA_FRASE_DE_TESTE = '[Contexto: Teste - Boas-vindas - Primeiro cartão]';
  const FRASES_DE_TESTE = {
    en: `give up : She gave up smoking last year. ${CONTEXTO_DA_FRASE_DE_TESTE}`,
    ru: `приходила : Она приходила вчера. ${CONTEXTO_DA_FRASE_DE_TESTE}`,
  };
  const { ESTADO, ESPERA, doCodigo, terminou } = raiz.SituacaoDoEnvio;
  const DA_CONEXAO = { fala: 'ONB-23.motivoConexao', chave: false, abrirOAnki: true };
  const OUTRO = doCodigo(null);

  function botao(variante, id, aoClicar) {
    const no = elemento('button', `veio-botao veio-botao--${variante}`, textoDaVoz(id));
    no.type = 'button';
    no.addEventListener('click', aoClicar);
    return no;
  }

  function motivoDoEnvio(estado) {
    const doCartao = Object.values(estado.cards || {}).find(cartao => cartao.status === 'failed' && cartao.error)?.error;
    return doCodigo(doCartao || estado.lastError);
  }

  const cartoesDe = lido => Object.values(lido.cards || {});
  const guidDoCartao = lido => cartoesDe(lido).find(cartao => cartao.guid)?.guid || null;
  const falhouSemMotivoNoCartao = lido => lido.lastError === 'cards_failed' && !cartoesDe(lido).some(cartao => cartao.error);
  const foiDaConexao = desfecho => desfecho.semResposta || desfecho.status >= 500;

  const temPalavra = frase => ehRussa(frase) || (frase.keywords || []).some(palavra => palavra !== '|');
  const viraCartao = frase => frase?.texto && temPalavra(frase);
  const ehMaisNova = (frase, mais) => !mais || Number(frase.id) > Number(mais.id);
  const maisNova = (mais, frase) => (ehMaisNova(frase, mais) ? frase : mais);
  const fraseMinerada = frases => frases.filter(viraCartao).reduce(maisNova, null);

  function idiomaDoEnvio(minerada, automatica) {
    if (minerada) return ehRussa(minerada) ? 'ru' : 'en';
    return !automatica.en && automatica.ru ? 'ru' : 'en';
  }

  function entradaDoEnvio(minerada, lang, linhaDaFrase) {
    if (minerada) return { phraseId: Number(minerada.id), line: linhaDaFrase(minerada) };
    return { phraseId: Date.now(), line: FRASES_DE_TESTE[lang] };
  }

  async function montarCorpo(retrato, linhaDaFrase) {
    const { frases = [] } = await chrome.storage.local.get({ frases: [] });
    const minerada = fraseMinerada(frases);
    const lang = idiomaDoEnvio(minerada, retrato.estado.automatica);
    const ajustes = (await AjustesDeEnvio.ler())[lang];
    const conta = await raiz.ChaveDaOpenAI.contaAtual();
    return {
      jobId: crypto.randomUUID(),
      lang,
      deckName: ajustes.deckName,
      imageSource: ajustes.imageSource,
      ...AjustesDeEnvio.vozENivel(ajustes),
      ...(!minerada && { teste: true }),
      ...(conta && { conta }),
      entries: [entradaDoEnvio(minerada, lang, linhaDaFrase)],
    };
  }

  function acoesDaFalha({ fala, chave, abrirOAnki }, { aoTentar, aoTrocarAChave, aoAbrirOAnki }) {
    const acoes = elemento('div', 'bv-envio__acoes', botao('primario', 'ONB-23.tentarDeNovo', aoTentar));
    if (chave) acoes.append(botao('secundario', 'ONB-23.trocarAChave', aoTrocarAChave));
    if (abrirOAnki) {
      const tentarSeResponde = desfecho => { if (raiz.AbrirOAnki.conexaoRespondeu(desfecho)) aoAbrirOAnki(); };
      raiz.AbrirOAnki.montarSeJaConectou(acoes, 'veio-botao veio-botao--secundario', tentarSeResponde);
    }
    const reportar = Veio.botaoDeReportar?.(fala.split('.')[0]);
    if (reportar) acoes.append(reportar);
    return acoes;
  }

  function noDaFalha(motivo, aoFalhar) {
    const titulo = elemento('h3', 'bv-envio__titulo', Veio.iconeVeio('alerta'), textoDaVoz('ONB-23.falhou'));
    const falha = elemento('div', 'bv-envio__falha', titulo, elemento('p', 'bv-texto', textoDaVoz(motivo.fala)), acoesDaFalha(motivo, aoFalhar));
    falha.setAttribute('role', 'alert');
    return falha;
  }

  function noSemFotos(naoDeu, aoGerar) {
    const textos = [textoDaVoz('ENV-25.acabaram'), textoDaVoz(naoDeu ? 'ENV-14.falha' : 'ENV-25.continua')];
    const acoes = elemento('div', 'bv-envio__acoes', botao('secundario', 'ENV-25.gerar', aoGerar));
    return elemento('div', 'bv-envio__texto', ...textos.map(texto => elemento('p', 'bv-texto', texto)), acoes);
  }

  const { MOTIVO } = ConversaComOAnki;
  const pedirANota = guid => ConversaComOAnki.pedir(PedidoAoAnki.abrirNoAnki(guid));

  async function pedirANotaComOPerfilAbrindo(guid, vale) {
    const fim = Date.now() + LIMITE_DA_ESPERA_DO_PERFIL_MS;
    let resposta = await pedirANota(guid);
    while (resposta.motivo === MOTIVO.ANKI_OCUPADO) {
      await new Promise(resolver => setTimeout(resolver, ESPERA_DO_PERFIL_MS));
      if (!vale() || Date.now() >= fim) return resposta;
      resposta = await pedirANota(guid);
    }
    return resposta;
  }

  const aindaVale = ({ vale, pedidos }) => {
    const { feitos } = pedidos;
    return () => vale() && feitos === pedidos.feitos;
  };

  function esconderOErro({ erro }) {
    erro.hidden = true;
    erro.replaceChildren();
  }

  function mostrarQueNaoAbriu({ motivo }, alvo) {
    const { erro } = alvo;
    const semResposta = motivo === MOTIVO.SEM_RESPOSTA;
    erro.replaceChildren(Veio.iconeVeio('alerta'), textoDaVoz(semResposta ? DA_CONEXAO.fala : 'ONB-23.naoAbriu'));
    erro.hidden = false;
    Veio.reportarNoFimDaFrase?.(erro);
    if (!semResposta) return;
    const vale = aindaVale(alvo);
    raiz.AbrirOAnki.montarSeJaConectou(erro, 'veio-botao veio-botao--secundario', desfecho => (
      raiz.AbrirOAnki.conexaoRespondeu(desfecho) && vale() ? abrirNoAnki(alvo, pedirANotaComOPerfilAbrindo) : undefined));
  }

  async function abrirNoAnki(alvo, pedir = pedirANota) {
    alvo.pedidos.feitos += 1;
    const vale = aindaVale(alvo);
    const resposta = await pedir(alvo.guid, vale);
    if (resposta.ok) {
      alvo.pedidos.feitos += 1;
      esconderOErro(alvo);
    } else if (vale()) mostrarQueNaoAbriu(resposta, alvo);
  }

  const estaAbrindoOAnki = ({ erro }) => Boolean(erro.querySelector('[aria-disabled="true"]'));

  function aoClicarEmAbrirNoAnki(alvo) {
    if (estaAbrindoOAnki(alvo)) return;
    esconderOErro(alvo);
    abrirNoAnki(alvo);
  }

  function noDoErroAoAbrir() {
    const erro = elemento('p', 'bv-falha');
    erro.setAttribute('role', 'alert');
    erro.hidden = true;
    return erro;
  }

  function acoesDoPronto({ guid, erroAoAbrir, aoConcluir, vale }) {
    const acoes = elemento('div', 'bv-envio__acoes');
    const alvo = { guid, erro: erroAoAbrir, vale, pedidos: { feitos: 0 } };
    if (guid) acoes.append(botao('secundario', 'ONB-23.abrirNoAnki', () => aoClicarEmAbrirNoAnki(alvo)));
    acoes.append(botao('primario', 'ONB-23.concluir', aoConcluir));
    return acoes;
  }

  function partesDoPronto({ corpo, guid, aoConcluir, vale }) {
    const chip = elemento('span', 'veio-selo bv-envio__baralho', AjustesDeEnvio.nomeDoBaralho(corpo.deckName));
    const erroAoAbrir = noDoErroAoAbrir();
    const acoes = acoesDoPronto({ guid, erroAoAbrir, aoConcluir, vale });
    const ok = elemento('p', 'bv-envio__ok', Veio.iconeVeio('certo'), textoDaVoz('ONB-23.enviado'), chip);
    return { chip, erroAoAbrir, acoes, ok };
  }

  async function notaDoTeste() {
    const { frases = [] } = await chrome.storage.local.get({ frases: [] });
    const jaMinerou = frases.some(frase => frase?.texto);
    return [elemento('p', 'bv-nota', textoDaVoz(jaMinerou ? 'ONB-23.testeSemPalavra' : 'ONB-23.teste'))];
  }

  async function nivelDoEnvio(lang) {
    return (await AjustesDeEnvio.ler().catch(() => null))?.[lang]?.nivel || 'iniciante';
  }

  async function preencherAPrevia(vale, { previa, chip, guid, lang }) {
    const nivel = await nivelDoEnvio(lang);
    if (!vale()) return;
    const mostrada = await (guid ? previa.mostrarNota(guid) : previa.mostrar(nivel));
    const deck = mostrada?.previa?.deck;
    if (vale() && deck) chip.textContent = AjustesDeEnvio.nomeDoBaralho(deck);
  }

  function montar({ linhaDaFrase, aoTrocarAChave, aoConcluir }) {
    const lugar = elemento('div', 'bv-envio');
    lugar.setAttribute('aria-live', 'polite');
    const no = elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('ONB-23.corpo')), lugar);
    const previas = new Map();
    const andamento = { retrato: null, vez: 0, acompanhado: null, comecou: false };
    const seForAVez = (minha, fazer) => (minha === andamento.vez ? fazer() : undefined);

    function largarOEnvio() {
      andamento.acompanhado?.largar();
      andamento.acompanhado = null;
    }

    function mostrar(estado, ...filhos) {
      lugar.replaceChildren(...filhos);
      lugar.dataset.estado = estado;
    }

    function mostrarEnviando() {
      const ponto = elemento('span', 'anki-ponto');
      ponto.setAttribute('aria-hidden', 'true');
      const esqueleto = elemento('div', 'veio-esqueleto bv-envio__esqueleto');
      esqueleto.setAttribute('aria-hidden', 'true');
      mostrar('enviando',
        elemento('div', 'bv-envio__texto', elemento('p', 'bv-envio__enviando', ponto, textoDaVoz('ONB-23.enviando')), elemento('p', 'bv-nota', textoDaVoz('ONB-23.enviandoAjuda'))),
        esqueleto);
    }
    const tentarDepoisDeAbrir = () => { if (andamento.comecou) executar(); };
    const mostrarFalha = motivo => mostrar('falhou', noDaFalha(motivo, { aoTentar: executar, aoTrocarAChave, aoAbrirOAnki: tentarDepoisDeAbrir }));

    function previaDe(lang) {
      if (!previas.has(lang)) previas.set(lang, raiz.PreviaDoCartao.montar({ prefixo: 'bv-envio', lang }));
      return previas.get(lang);
    }

    async function mostrarPronto({ corpo, guid }) {
      const minha = andamento.vez;
      const vale = () => minha === andamento.vez;
      const { lang } = corpo;
      const previa = previaDe(lang);
      const partes = partesDoPronto({ corpo, guid, aoConcluir, vale });
      const nota = corpo.teste ? await notaDoTeste() : [];
      mostrar('enviado', elemento('div', 'bv-envio__texto', partes.ok, ...nota, partes.erroAoAbrir, partes.acoes), previa.no);
      await preencherAPrevia(vale, { previa, chip: partes.chip, guid, lang });
    }

    async function concluir(minha, corpo, lido) {
      const guid = guidDoCartao(lido);
      await Configuracao.guardarPrimeiroEnvio(() => ({ chegou: true, guid }));
      return seForAVez(minha, () => mostrarPronto({ corpo, guid }));
    }

    async function terminar(minha, corpo, situacao, lido) {
      if (situacao.estado === ESTADO.CONCLUIDO) return concluir(minha, corpo, lido);
      if (situacao.estado === ESTADO.DESCONHECIDO) return mostrarFalha(DA_CONEXAO);
      if (falhouSemMotivoNoCartao(lido)) await Configuracao.guardarPrimeiroEnvio(() => ({ corpo: null }));
      return seForAVez(minha, () => mostrarFalha(motivoDoEnvio(lido)));
    }

    async function corpoNovo() {
      try {
        const corpo = await montarCorpo(andamento.retrato, linhaDaFrase);
        await Configuracao.guardarPrimeiroEnvio(() => ({ corpo }));
        return corpo;
      } catch {
        return null;
      }
    }

    function aoNaoLer(minha) {
      if (minha !== andamento.vez) return;
      largarOEnvio();
      mostrarFalha(DA_CONEXAO);
    }

    async function aoFalharAoCriar(minha, desfecho) {
      if (!desfecho.apagado) return mostrarFalha(foiDaConexao(desfecho) ? DA_CONEXAO : OUTRO);
      await Configuracao.guardarPrimeiroEnvio(() => ({ corpo: null }));
      return seForAVez(minha, () => mostrarFalha(OUTRO));
    }

    async function gerarImagens(minha, envio) {
      mostrarEnviando();
      const desfecho = await envio.gerarImagens();
      if (minha !== andamento.vez || desfecho.ok) return;
      if (desfecho.semChave) aoTrocarAChave();
      if (envio.situacao()?.espera === ESPERA.FOTOS) mostrarSemFotos(minha, envio, !desfecho.semChave);
    }

    const mostrarSemFotos = (minha, envio, naoDeu) => mostrar('sem-fotos', noSemFotos(naoDeu, () => gerarImagens(minha, envio)));

    function mostrarOAndamento(minha, envio, situacao) {
      if (situacao.espera === ESPERA.FOTOS) mostrarSemFotos(minha, envio, false);
      else if (lugar.dataset.estado === 'sem-fotos') mostrarEnviando();
    }

    async function acompanhar(minha, corpo) {
      const envio = EnvioAcompanhado.acompanhar(corpo, { intervaloMs: ESPERA_DA_LEITURA_MS });
      andamento.acompanhado = envio;
      envio.aoNaoLer(() => aoNaoLer(minha));
      envio.aoMudar((situacao, lido) => seForAVez(minha, () => (terminou(situacao) ? terminar(minha, corpo, situacao, lido) : mostrarOAndamento(minha, envio, situacao))));
      const desfecho = await envio.criar();
      if (minha !== andamento.vez || desfecho.ok) return undefined;
      return aoFalharAoCriar(minha, desfecho);
    }

    async function executar() {
      const minha = ++andamento.vez;
      largarOEnvio();
      mostrarEnviando();
      const primeiro = andamento.retrato.estado.progresso?.primeiroEnvio;
      if (primeiro?.chegou) return mostrarPronto(primeiro);
      const corpo = primeiro?.corpo || await corpoNovo();
      if (!corpo) return seForAVez(minha, () => mostrarFalha(OUTRO));
      return acompanhar(minha, corpo);
    }

    function sairDeVista() {
      if (!andamento.comecou) return;
      andamento.vez += 1;
      largarOEnvio();
      andamento.comecou = false;
    }

    function desenhar(novoRetrato, aVista) {
      andamento.retrato = novoRetrato;
      if (!aVista) return sairDeVista();
      if (andamento.comecou) return undefined;
      if (!novoRetrato) return lugar.dataset.estado ? undefined : mostrarEnviando();
      andamento.comecou = true;
      return executar();
    }

    return { no, desenhar };
  }

  raiz.PassoDoPrimeiroEnvio = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
