'use strict';

(function (raiz) {
  const INTERVALO_MS = 2000;
  const { FaseDaRemessa, SituacaoDoEnvio, DesfechoDoEnvio, EnvioGravado, EnvioAcompanhado, PedidoAoAnki, ConversaComOAnki, ehRussa } = raiz;
  const { FASE, EVENTO } = FaseDaRemessa;
  const { MOTIVO } = ConversaComOAnki;
  const MUDANCA = Object.freeze({ MUDOU: 'mudou', ABRIR: 'abrir', ENCERROU: 'encerrou' });
  const NA_FILA = Object.freeze({ status: 'queued', stage: 'queued' });
  const DE_NOVO_NA_FILA = Object.freeze({ ...NA_FILA, progress: {}, lastError: null, ankiError: null });
  const SEM_LEITURA = Object.freeze({ estado: null, desconhecido: false });

  const temEnvioParaRetomar = guardada => Boolean(guardada?.envios?.some(e => e.jobId || e.corpo));
  const faltaCriar = envio => !envio.jobId && !envio.falhaAoCriar && envio.corpo;
  const semRespostaAoCriar = envio => !envio.jobId && Boolean(envio.falhaAoCriar?.semResposta);
  const apagouTudoDeFora = nova => Boolean(nova?.apagarFrases) && !nova.envios?.length;
  const apagouNoLocal = (mudancas, area) => area === 'local' && apagouTudoDeFora(mudancas[EnvioGravado.CHAVE]?.newValue);
  const paraGravar = envios => envios.filter(e => e.jobId || e.falhaAoCriar || e.corpo);
  const semOEnvio = (envios, envio) => envios.filter(e => e !== envio);
  const leitura = (jobId, estado) => ({ jobId, status: estado.status, state: estado });

  function falhaDeAjustes(erro) {
    return { motivo: 'ENV-03.motivoAjustes', causa: String(erro.message || erro) };
  }

  function falhaDoPedido(desfecho) {
    if (desfecho.motivo === MOTIVO.SEM_RESPOSTA) return { semResposta: true, causa: `POST /jobs → ${desfecho.detalhes}` };
    return { semResposta: false, causa: `POST /jobs → HTTP ${desfecho.status} · ${desfecho.dados?.error || ''}`.trim() };
  }

  function pendenteDe(envio, situacao, falhouAoRetomar) {
    if (envio.falhaAoCriar) return true;
    return Boolean(envio.jobId) && (falhouAoRetomar || SituacaoDoEnvio.foraDoResumo(situacao));
  }

  function itemDe(envio, { situacaoDe, estadoDoJob, falhaAoRetomar, esperaDe }) {
    const situacao = situacaoDe(envio);
    const estado = estadoDoJob(envio);
    const falha = falhaAoRetomar(envio.jobId);
    return Object.freeze({
      envio,
      situacao,
      estado,
      desfecho: DesfechoDoEnvio.de(envio, estado),
      falhaAoRetomar: falha,
      espera: esperaDe(envio.jobId),
      terminou: SituacaoDoEnvio.terminou(situacao),
      foraDoResumo: SituacaoDoEnvio.foraDoResumo(situacao),
      pendente: pendenteDe(envio, situacao, Boolean(falha)),
    });
  }

  function retratar({ fase, lote, semNoticia, progressoAberto, desistiuDasPendencias }, leitor) {
    const itens = (lote?.envios || []).map(envio => itemDe(envio, leitor));
    const pronto = fase === FASE.ACOMPANHANDO && itens.some(i => i.envio.jobId && !i.foraDoResumo) && itens.every(i => i.terminou);
    return Object.freeze({
      fase,
      ativa: Boolean(lote),
      envios: itens,
      idiomas: lote ? SituacaoDoEnvio.contagemPorIdioma(lote.envios, leitor.situacaoDe, leitor.estadoDoJob) : [],
      semNoticia,
      progressoAberto,
      desistiuDasPendencias,
      pronto,
      algumForaDoResumo: itens.some(i => i.foraDoResumo),
      todosTerminaram: itens.every(i => i.terminou),
      algumPendente: itens.some(i => i.pendente),
    });
  }

  function criarOLeitor({ conversa, conexao, relogio, falhasAoRetomar, espera }) {
    const acompanhados = new Map();

    function acompanhadoDe({ jobId }) {
      if (!acompanhados.has(jobId)) acompanhados.set(jobId, EnvioAcompanhado.acompanhar({ jobId }, { conversa, lerSozinho: false }));
      return acompanhados.get(jobId);
    }

    const lidoDe = envio => (envio.jobId ? acompanhadoDe(envio).lido() : SEM_LEITURA);

    function situacaoDe(envio) {
      const { estado, desconhecido } = lidoDe(envio);
      const ankiFechado = conexao.desligada() && conexao.jaConectou();
      return SituacaoDoEnvio.situacaoDoEnvio(envio, estado, { desconhecido, ankiFechado, agora: relogio.agora() });
    }

    function largar(envio) {
      acompanhados.get(envio.jobId)?.largar();
      acompanhados.delete(envio.jobId);
    }

    function largarTodos() {
      for (const acompanhado of acompanhados.values()) acompanhado.largar();
      acompanhados.clear();
    }

    const terminou = envio => SituacaoDoEnvio.terminou(situacaoDe(envio));

    return {
      acompanhadoDe,
      situacaoDe,
      terminou,
      largar,
      largarTodos,
      estadoDoJob: envio => lidoDe(envio).estado,
      falhaAoRetomar: jobId => falhasAoRetomar.get(jobId),
      esperaDe: jobId => espera.de(jobId),
      foraDoResumo: envio => SituacaoDoEnvio.foraDoResumo(situacaoDe(envio)),
      terminouSemRetomada: envio => terminou(envio) && !SituacaoDoEnvio.retomavel(situacaoDe(envio)),
    };
  }

  function criarOApagar({ gravado, conversa }) {
    let apagando = null;

    async function seOEnvioPediu() {
      if (!(await gravado.ler())?.apagarFrases) return true;
      if (!(await conversa.pedir(PedidoAoAnki.apagarFrasesDosEnvios())).ok) return false;
      await gravado.mudar(EnvioGravado.EVENTO.CONFIRMOU);
      return true;
    }

    return () => {
      if (!apagando) apagando = seOEnvioPediu().finally(() => { apagando = null; });
      return apagando;
    };
  }

  function criarOMontador({ ajustes, relogio, doPainel, novoId }) {
    function novoEnvio(lang, ids) {
      return { id: novoId(), lang, ids, jobId: null, criadoEm: relogio.agora(), falhaAoCriar: null };
    }

    function enviosPorIdioma(novas) {
      const porLang = { en: [], ru: [] };
      for (const frase of novas) porLang[ehRussa(frase) ? 'ru' : 'en'].push(frase.id);
      return ['en', 'ru'].filter(lang => porLang[lang].length).map(lang => novoEnvio(lang, porLang[lang]));
    }

    function frasesQueAindaExistem(ids) {
      const daTela = doPainel.frasesPorId(ids);
      return doPainel.queExistem(daTela).catch(() => daTela);
    }

    function corpoDe(envio, preset, frases) {
      const contaDaPessoa = doPainel.conta();
      return {
        jobId: envio.id,
        lang: envio.lang,
        deckName: preset.deckName,
        imageSource: preset.imageSource,
        ...ajustes.vozENivel(preset),
        ...(contaDaPessoa && { conta: contaDaPessoa }),
        entries: frases.map(frase => ({ phraseId: frase.id, line: doPainel.linha(frase) })),
      };
    }

    async function montarOCorpo(envio) {
      envio.criadoEm = relogio.agora();
      let preset;
      try {
        preset = (await ajustes.ler())[envio.lang];
      } catch (erro) {
        envio.falhaAoCriar = falhaDeAjustes(erro);
        return;
      }
      const frases = await frasesQueAindaExistem(envio.ids);
      envio.ids = frases.map(frase => frase.id);
      if (!frases.length) return;
      envio.baralho = preset.deckName;
      envio.corpo = corpoDe(envio, preset, frases);
    }

    return { novoEnvio, enviosPorIdioma, montarOCorpo };
  }

  const criouOEnvio = desfecho => desfecho.ok && Boolean(desfecho.dados.jobId);

  function criar({ conversa, armazenamento, relogio, ajustes, conexao, doPainel, abridor = raiz.AbrirOAnki, aoCriar = () => {}, novoId = () => globalThis.crypto.randomUUID() }) {
    const gravado = EnvioGravado.criar(armazenamento);
    const apagarAsFrases = criarOApagar({ gravado, conversa });
    const montador = criarOMontador({ ajustes, relogio, doPainel, novoId });
    const ouvintes = new Set();
    const [falhasAoRetomar, retomando] = [new Map(), new Set()];
    let lote = null;
    let fase = FASE.PARADA;
    let [progressoAberto, desistiuDasPendencias] = [false, false];
    let semNoticia = false;
    let aguardandoOAbridor = null;
    let pararDeLer = null;

    const pedir = (pedido, formato) => conversa.pedir(pedido, { prazoMs: FaseDaRemessa.PRAZO_DO_PEDIDO_MS, formato });
    const conversaDosEnvios = { pedir: (pedido, { formato } = {}) => pedir(pedido, formato) };
    const despachar = (tipo, dados) => { fase = FaseDaRemessa.proxima(fase, { tipo, ...dados }); };

    function avisar(mudanca = MUDANCA.MUDOU) {
      const retrato = foto();
      for (const ouvinte of [...ouvintes]) ouvinte(retrato, mudanca);
    }

    const espera = raiz.EsperaDaRemessa.criar({ conversa, abridor, avisar: () => avisar(), usarAChaveDe: envio => acompanhadoDe(envio).usarAChave() });
    const leitor = criarOLeitor({ conversa: conversaDosEnvios, conexao, relogio, falhasAoRetomar, espera });
    const { acompanhadoDe, estadoDoJob, situacaoDe, terminou, foraDoResumo, terminouSemRetomada } = leitor;
    const foto = () => retratar({ fase, lote, semNoticia, progressoAberto, desistiuDasPendencias }, leitor);
    const pendente = envio => itemDe(envio, leitor).pendente;

    function aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    }

    async function gravar() {
      const esteLote = lote;
      if (!esteLote) return;
      await gravado.mudar(EnvioGravado.EVENTO.ACOMPANHAR, { envios: paraGravar(esteLote.envios), seAinda: () => lote === esteLote });
    }

    function pararDeAcompanhar() {
      pararDeLer?.();
      pararDeLer = null;
    }

    function largar() {
      lote = null;
      desistiuDasPendencias = false;
      falhasAoRetomar.clear();
      leitor.largarTodos();
      espera.soltarTodas();
      pararDeAcompanhar();
    }

    function soltar() {
      largar();
      return gravado.mudar(EnvioGravado.EVENTO.ESQUECER);
    }

    function encerrar() {
      despachar(EVENTO.APAGAR_TUDO);
      largar();
      avisar(MUDANCA.ENCERROU);
    }

    async function esquecer() {
      encerrar();
      await gravado.mudar(EnvioGravado.EVENTO.APAGAR_TUDO);
    }

    async function apagarTudo() {
      await esquecer();
      return apagarAsFrases();
    }

    function aoMudarOArmazenamento(mudancas, area) {
      if (lote && apagouNoLocal(mudancas, area)) encerrar();
    }

    async function lerEnvios() {
      const desfecho = await pedir(PedidoAoAnki.listarEnvios(), dados => !dados.jobs || Array.isArray(dados.jobs));
      semNoticia = !desfecho.ok;
      if (semNoticia) return;
      const porJob = new Map((desfecho.dados.jobs || []).map(job => [job.jobId, job]));
      for (const envio of (lote?.envios || []).filter(e => e.jobId)) {
        acompanhadoDe(envio).receber(porJob.get(envio.jobId));
        espera.aoLer(envio, estadoDoJob(envio));
      }
    }

    async function conferirEnvios() {
      if (!lote) return pararDeAcompanhar();
      if (lote.envios.some(e => e.jobId && !terminou(e))) {
        await lerEnvios();
        doPainel.atualizarOTeto();
        if (semNoticia || conexao.desligada()) conexao.conferir();
      }
      avisar();
    }

    function acompanhar() {
      if (pararDeLer) return;
      conferirEnvios();
      pararDeLer = relogio.repetir(conferirEnvios, INTERVALO_MS);
    }

    function anotarOQueOAnkiRespondeu(envio, desfecho) {
      aoCriar(criouOEnvio(desfecho));
      if (!criouOEnvio(desfecho)) {
        envio.falhaAoCriar = falhaDoPedido(desfecho);
        return;
      }
      envio.jobId = desfecho.dados.jobId;
      acompanhadoDe(envio).receber(leitura(envio.jobId, NA_FILA));
    }

    async function encerrarOLoteVazio() {
      await progressoFechou();
      avisar(MUDANCA.ENCERROU);
    }

    async function prepararOPedido(envio) {
      const esteLote = lote;
      await montador.montarOCorpo(envio);
      if (!envio.ids.length) esteLote.envios = semOEnvio(esteLote.envios, envio);
      if (!envio.corpo) return false;
      await gravar();
      return true;
    }

    async function criarEnvio(envio) {
      const esteLote = lote;
      envio.falhaAoCriar = null;
      if (!envio.corpo && !await prepararOPedido(envio)) return;
      if (lote !== esteLote) return;
      const desfecho = await pedir(PedidoAoAnki.criarEnvio(envio.corpo));
      if (lote === esteLote) anotarOQueOAnkiRespondeu(envio, desfecho);
    }

    async function criarOsEnvios(envios, sobrou = () => true) {
      const esteLote = lote;
      despachar(EVENTO.CRIAR);
      try {
        for (const envio of envios) {
          if (lote !== esteLote) break;
          await criarEnvio(envio);
          await gravar();
        }
      } finally {
        if (lote === esteLote) despachar(EVENTO.CRIOU, { sobrou: sobrou() });
      }
      return lote === esteLote;
    }

    async function retomar() {
      const guardada = await gravado.ler();
      if (lote || !temEnvioParaRetomar(guardada)) return;
      lote = guardada;
      await criarOsEnvios(lote.envios.filter(faltaCriar));
      acompanhar();
    }

    async function ankiFechadoSemResposta(envio) {
      if (!semRespostaAoCriar(envio)) return false;
      return await conexao.conferir() && conexao.jaConectou();
    }

    async function pedirOAnkiFechado(envio) {
      if (!await ankiFechadoSemResposta(envio)) return false;
      if (lote?.envios.includes(envio)) {
        aguardandoOAbridor = envio;
        await conexao.pedirOAnki(envio.ids);
      }
      return true;
    }

    function frasesNovas(frases) {
      const acompanhadas = new Set((lote?.envios || []).flatMap(e => e.ids));
      return frases.filter(f => !acompanhadas.has(f.id));
    }

    async function enviarAsNovas(novas) {
      const envios = montador.enviosPorIdioma(novas);
      desistiuDasPendencias = false;
      lote = lote || { envios: [] };
      lote.envios.push(...envios);
      avisar(MUDANCA.ABRIR);
      if (!await criarOsEnvios(envios, () => progressoAberto || lote.envios.some(e => e.jobId))) return;
      if (fase === FASE.PARADA) return soltar();
      if (!lote.envios.length) return encerrarOLoteVazio();
      const semResposta = envios.find(semRespostaAoCriar);
      if (semResposta) await pedirOAnkiFechado(semResposta);
      avisar();
      acompanhar();
    }

    async function enviar(pedidas) {
      const frases = await doPainel.queExistem(pedidas);
      if (!FaseDaRemessa.aceita(fase, EVENTO.CRIAR)) return;
      const novas = frasesNovas(frases);
      if (conexao.desligada() && novas.length) return conexao.jaConectou() ? conexao.pedirOAnki(novas.map(f => f.id)) : undefined;
      if (novas.length) return enviarAsNovas(novas);
      if (lote) avisar(MUDANCA.ABRIR);
    }

    async function recomecar(passo) {
      if (!FaseDaRemessa.aceita(fase, EVENTO.CRIAR)) return;
      const esteLote = lote;
      despachar(EVENTO.CRIAR);
      desistiuDasPendencias = false;
      try {
        await passo();
      } finally {
        if (lote === esteLote) despachar(EVENTO.CRIOU, { sobrou: true });
      }
      if (lote?.envios.length === 0) return encerrarOLoteVazio();
      await gravar();
      avisar();
      acompanhar();
    }

    function aoLigarOAnki(ids) {
      const envio = aguardandoOAbridor;
      aguardandoOAbridor = null;
      if (envio?.ids === ids && lote?.envios.includes(envio)) return recomecar(() => criarEnvio(envio));
      return enviar(doPainel.frasesPorId(ids));
    }

    async function retomarOEnvio(envio) {
      const { jobId } = envio;
      const acompanhado = acompanhadoDe(envio);
      const desfecho = await acompanhado.tentarDeNovo();
      const { estado } = acompanhado.lido();
      if (desfecho.falha) {
        falhasAoRetomar.set(jobId, desfecho.falha);
        return false;
      }
      falhasAoRetomar.delete(jobId);
      if (desfecho.apagado) {
        acompanhado.receber({ jobId, state: { ...estado, wiped: true } });
        return false;
      }
      if (SituacaoDoEnvio.retomavel(situacaoDe(envio))) acompanhado.receber(leitura(jobId, { ...estado, ...DE_NOVO_NA_FILA }));
      return true;
    }

    async function continuarOEnvio(envio) {
      if (retomando.has(envio.jobId)) return false;
      retomando.add(envio.jobId);
      desistiuDasPendencias = false;
      const ok = await retomarOEnvio(envio).finally(() => retomando.delete(envio.jobId));
      avisar();
      acompanhar();
      return ok;
    }

    async function criarDeNovoOEnvio(envio) {
      if (!FaseDaRemessa.aceita(fase, EVENTO.CRIAR)) return false;
      if (await pedirOAnkiFechado(envio)) return false;
      await recomecar(() => criarEnvio(envio));
      return false;
    }

    function tentarDeNovo(envio) {
      return envio.jobId ? continuarOEnvio(envio) : criarDeNovoOEnvio(envio);
    }


    async function recriarOQueNaoEntrou(envio) {
      const resto = DesfechoDoEnvio.de(envio, estadoDoJob(envio)).frases.naoEntraram;
      if (!resto.length) return;
      const novo = montador.novoEnvio(envio.lang, resto);
      envio.ids = envio.ids.filter(id => !resto.includes(id));
      lote.envios.push(novo);
      await criarEnvio(novo);
    }

    async function refazerOEnvio(envio) {
      if (!envio.jobId) await criarEnvio(envio);
      else if (SituacaoDoEnvio.retomavel(situacaoDe(envio))) await retomarOEnvio(envio);
      if (estadoDoJob(envio) && terminouSemRetomada(envio)) await recriarOQueNaoEntrou(envio);
    }

    function tentarDeNovoOIdioma(lang) {
      avisar(MUDANCA.ABRIR);
      return recomecar(async () => {
        for (const envio of [...lote.envios]) {
          if (envio.lang === lang && !foraDoResumo(envio)) await refazerOEnvio(envio);
        }
      });
    }

    function resumir() {
      despachar(EVENTO.RESUMIR);
    }

    async function fecharOResumo(lang) {
      despachar(EVENTO.RESPONDER, { tentar: Boolean(lang) });
      if (lang) return tentarDeNovoOIdioma(lang);
      await soltar();
    }

    function progressoAbriu() {
      progressoAberto = true;
    }

    function progressoFechou() {
      progressoAberto = false;
      if (!lote || fase !== FASE.ACOMPANHANDO) return undefined;
      if (!lote.envios.some(e => e.jobId)) {
        despachar(EVENTO.ESQUECER);
        return soltar();
      }
      if (lote.envios.every(terminou) && lote.envios.some(pendente)) {
        desistiuDasPendencias = true;
        relogio.depois(() => avisar(), 0);
      }
      return undefined;
    }

    async function esquecerOEnvio(envio) {
      if (!lote) return;
      lote.envios = semOEnvio(lote.envios, envio);
      leitor.largar(envio);
      espera.soltar(envio.jobId);
      if (lote.envios.length) {
        await gravar();
        avisar();
        return;
      }
      await encerrarOLoteVazio();
    }

    const mostrarOProgresso = () => avisar(MUDANCA.ABRIR);

    return Object.freeze({
      retomar, enviar, aoLigarOAnki, tentarDeNovo, esquecerOEnvio, esquecer, apagarTudo, apagarAsFrases, foto, aoMudar, aoMudarOArmazenamento,
      usarAChave: espera.usarAChave, abrirOAnki: espera.abrirOAnki, abrirOPerfil: espera.abrirOPerfil,
      progressoAbriu, progressoFechou, mostrarOProgresso, resumir, fecharOResumo,
    });
  }

  raiz.Remessa = Object.freeze({ MUDANCA, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
