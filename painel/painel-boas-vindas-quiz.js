'use strict';

(function (raiz) {
  const { elemento } = raiz.Veio;
  const { textoDaVoz, IDIOMAS } = raiz;
  const PAUSA_DA_RESPOSTA_MS = 1000;
  const SEQUENCIA_QUE_SE_DIZ = 2;
  const NOME_DO_IDIOMA = { en: IDIOMAS.INGLES, ru: IDIOMAS.RUSSO };
  const VOZ_DO_TIPO = { escuta: 'ONB-21.escuta', legenda: 'ONB-21.legenda', verso: 'ONB-21.verso' };
  const VOZ_DO_AUDIO = { falhou: 'ONB-21.semAudio' };

  const DESFECHO_DA_RESPOSTA = Object.freeze({ ACERTOU: 'acertou', PULOU: 'pulou', ERROU: 'errou' });
  const FALA_DO_DESFECHO = Object.freeze({
    [DESFECHO_DA_RESPOSTA.ACERTOU]: { voz: 'ONB-21.acertou', marcaAErrada: false },
    [DESFECHO_DA_RESPOSTA.PULOU]: { voz: 'ONB-21.naoSeiResposta', marcaAErrada: false },
    [DESFECHO_DA_RESPOSTA.ERROU]: { voz: 'ONB-21.errou', marcaAErrada: true },
  });

  const lidos = new Map();

  function frase(pergunta, lang) {
    const no = elemento('p', 'quiz__frase', pergunta.texto);
    no.setAttribute('lang', lang);
    return no;
  }

  function feedbackDaPergunta() {
    const no = elemento('p', 'quiz__feedback');
    no.setAttribute('role', 'status');
    return no;
  }

  function avisoDoAudio() {
    const no = elemento('p', 'bv-falha quiz__aviso');
    no.setAttribute('role', 'alert');
    no.hidden = true;
    return no;
  }

  function marcarAsAlternativas(vista, escolha, desfecho) {
    vista.alternativas[vista.certa].dataset.estado = 'certa';
    vista.alternativas[vista.certa].setAttribute('aria-current', 'true');
    if (FALA_DO_DESFECHO[desfecho].marcaAErrada) vista.alternativas[escolha].dataset.estado = 'errada';
  }

  function falaDoDesfecho(desfecho, sequencia) {
    const emSequencia = desfecho === DESFECHO_DA_RESPOSTA.ACERTOU && sequencia >= SEQUENCIA_QUE_SE_DIZ;
    return emSequencia ? textoDaVoz('ONB-21.acertouSeguidas', { n: sequencia }) : textoDaVoz(FALA_DO_DESFECHO[desfecho].voz);
  }

  function desfechoDaResposta({ acertou, naoSei }) {
    if (acertou) return DESFECHO_DA_RESPOSTA.ACERTOU;
    return naoSei ? DESFECHO_DA_RESPOSTA.PULOU : DESFECHO_DA_RESPOSTA.ERROU;
  }

  function botao(texto, classe, aoClicar) {
    const no = elemento('button', `veio-botao ${classe}`, texto);
    no.type = 'button';
    no.addEventListener('click', aoClicar);
    return no;
  }

  function ler(lang, texto) {
    const sotaque = raiz.AjustesDeEnvio.atual()[lang].ttsPhraseTld;
    const chave = `${lang}/${sotaque}/${texto}`;
    if (!lidos.has(chave)) {
      const leitura = pedir(lang, sotaque, texto);
      lidos.set(chave, leitura);
      leitura.then(({ erro }) => { if (erro) lidos.delete(chave); });
    }
    return lidos.get(chave);
  }

  const naoDependeDaConexao = (desfecho, { MOTIVO }) => [MOTIVO.SEM_RESPOSTA, MOTIVO.ANTIGA, MOTIVO.A_PAREAR].includes(desfecho.motivo);

  async function falarSemAConexao(lang, sotaque, texto) {
    const dito = await raiz.VozDoGoogle.falar({ lang, sotaque, texto });
    return dito.ok ? { audio: dito.audio } : { erro: VOZ_DO_AUDIO.falhou };
  }

  async function pedir(lang, sotaque, texto) {
    const { PedidoAoAnki, ConversaComOAnki } = raiz;
    const desfecho = await ConversaComOAnki.pedir(PedidoAoAnki.falarAFrase(lang, sotaque, texto), { formato: dados => typeof dados.audio === 'string' && dados.audio !== '' });
    if (desfecho.ok) return { audio: desfecho.dados.audio };
    return naoDependeDaConexao(desfecho, ConversaComOAnki) ? falarSemAConexao(lang, sotaque, texto) : { erro: VOZ_DO_AUDIO.falhou };
  }

  function montar({ lang, aoUsar, aoSair }) {
    const Quiz = raiz.QuizDeNivel;
    const idioma = NOME_DO_IDIOMA[lang].toLowerCase();
    const estado = { pontos: [], sessao: null, pausa: null, audio: null, vez: 0, placar: 0, desfechos: [], rodada: null, som: raiz.SomDoQuiz.criar() };

    const placar = raiz.PlacarDoQuiz.montar();
    const som = botao(textoDaVoz('ONB-21.som'), 'veio-botao--link quiz__som', () => som.setAttribute('aria-pressed', String(estado.som.alternar())));
    som.setAttribute('aria-pressed', 'true');
    const sair = botao(textoDaVoz('ONB-21.sair'), 'veio-botao--link', () => { parar(); aoSair(); });
    const cabecalho = elemento('div', 'quiz__cabecalho', placar.progresso, som, sair);
    const palco = elemento('div', 'quiz__palco');
    const no = elemento('section', 'quiz', cabecalho, placar.no, palco);
    no.setAttribute('aria-label', textoDaVoz('ONB-21.rotulo', { idioma }));

    function parar() {
      estado.vez++;
      clearTimeout(estado.pausa);
      estado.pausa = null;
      estado.audio?.pause();
      estado.audio = null;
      estado.ranking?.parar();
    }

    function mostrar(titulo, ...filhos) {
      const cabeca = elemento('h4', 'quiz__pergunta', titulo);
      cabeca.tabIndex = -1;
      palco.replaceChildren(cabeca, ...filhos);
      cabeca.focus();
      return cabeca;
    }

    function escreverOPlacar() {
      placar.mostrar({ ...estado.rodada, desfechos: estado.desfechos, sequencia: estado.sessao.sequencia(), pontos: estado.placar });
    }

    function mostrarOAlfabeto() {
      placar.esconder();
      mostrar(textoDaVoz('ONB-21.alfabeto'), elemento('div', 'quiz__opcoes',
        botao(textoDaVoz('ONB-21.jaLeio'), 'veio-botao--secundario quiz__opcao', () => mostrarOPerfil(0)),
        botao(textoDaVoz('ONB-21.aindaNao'), 'veio-botao--secundario quiz__opcao', () => mostrarOResultado({ nivel: Quiz.NIVEIS.INICIANTE, semAlfabeto: true }))));
    }

    function mostrarOPerfil(indice) {
      placar.esconder();
      const { pergunta, opcoes } = Quiz.PARTE_1[indice];
      mostrar(textoDaVoz(pergunta, { idioma }), elemento('div', 'quiz__opcoes', ...opcoes.map(([voz, pontos]) =>
        botao(textoDaVoz(voz, { idioma }), 'veio-botao--secundario quiz__opcao', () => {
          estado.pontos[indice] = pontos;
          if (indice + 1 < Quiz.PARTE_1.length) return mostrarOPerfil(indice + 1);
          estado.sessao = Quiz.iniciar(lang, Quiz.portaoInicial(estado.pontos));
          mostrarAPergunta();
        }))));
    }

    async function tocar(texto, aviso) {
      const vez = ++estado.vez;
      estado.audio?.pause();
      aviso.hidden = true;
      const lido = await ler(lang, texto);
      if (vez !== estado.vez) return;
      try {
        if (lido.erro) throw new Error(lido.erro);
        estado.audio = new Audio(`data:audio/mpeg;base64,${lido.audio}`);
        await estado.audio.play();
      } catch (erro) {
        if (vez !== estado.vez) return;
        aviso.textContent = textoDaVoz(lido.erro || VOZ_DO_AUDIO.falhou);
        aviso.hidden = false;
      }
    }

    function ouvirDeNovo(pergunta, aviso) {
      return botao(textoDaVoz('ONB-21.ouvirDeNovo'), 'veio-botao--secundario quiz__ouvir', () => tocar(pergunta.texto, aviso));
    }

    const PECAS_DO_TIPO = {
      escuta: (pergunta, aviso) => [ouvirDeNovo(pergunta, aviso)],
      legenda: pergunta => [frase(pergunta, lang)],
      verso: pergunta => [frase(pergunta, lang)],
    };
    const COMECA_TOCANDO = new Set(['escuta']);

    function festejarOAcerto(vista) {
      const sequencia = estado.sessao.sequencia();
      const ganho = raiz.FestaNaTela.acertou({ quiz: no, certa: vista.alternativas[vista.certa], sequencia });
      estado.som.acerto(ganho.nota, sequencia);
      estado.placar += ganho.pontos;
    }

    const DEPOIS_DA_RESPOSTA = {
      [DESFECHO_DA_RESPOSTA.ACERTOU]: festejarOAcerto,
      [DESFECHO_DA_RESPOSTA.PULOU]: () => estado.som.naoSei(),
      [DESFECHO_DA_RESPOSTA.ERROU]: () => {},
    };

    function responder(escolha, vista) {
      parar();
      for (const b of vista.botoes) b.disabled = true;
      const resposta = estado.sessao.responder(escolha);
      const desfecho = desfechoDaResposta(resposta);
      vista.certa = resposta.certa;
      estado.desfechos.push(desfecho);
      marcarAsAlternativas(vista, escolha, desfecho);
      vista.feedback.dataset.desfecho = desfecho;
      vista.feedback.textContent = falaDoDesfecho(desfecho, resposta.sequencia);
      DEPOIS_DA_RESPOSTA[desfecho](vista);
      escreverOPlacar();
      estado.pausa = setTimeout(mostrarAPergunta, PAUSA_DA_RESPOSTA_MS);
    }

    function montarAVista(pergunta) {
      const aviso = avisoDoAudio();
      const vista = { feedback: feedbackDaPergunta(), aviso, antes: PECAS_DO_TIPO[pergunta.tipo](pergunta, aviso), certa: null };
      vista.alternativas = pergunta.opcoes.map((texto, indice) => botao(texto, 'veio-botao--secundario quiz__opcao', () => responder(indice, vista)));
      vista.naoSei = botao(textoDaVoz('ONB-21.naoSei'), 'veio-botao--link quiz__nao-sei', () => responder(Quiz.NAO_SEI, vista));
      vista.botoes = [...vista.alternativas, vista.naoSei];
      vista.grupo = elemento('div', 'quiz__opcoes', ...vista.alternativas);
      vista.rodape = elemento('div', 'quiz__rodape', vista.naoSei, vista.feedback);
      return vista;
    }

    function mostrarAPergunta() {
      const pergunta = estado.sessao.pergunta();
      if (!pergunta) return mostrarOResultado(estado.sessao.resultado());
      estado.rodada = { numero: pergunta.numero, total: pergunta.total };
      escreverOPlacar();
      const vista = montarAVista(pergunta);
      const titulo = mostrar(textoDaVoz(VOZ_DO_TIPO[pergunta.tipo]), ...vista.antes, vista.grupo, vista.rodape, vista.aviso);
      vista.grupo.setAttribute('role', 'group');
      vista.grupo.setAttribute('aria-labelledby', (titulo.id = `quiz-${lang}-pergunta`));
      if (COMECA_TOCANDO.has(pergunta.tipo)) tocar(pergunta.texto, vista.aviso);
    }

    function mostrarOResultado({ nivel, semAlfabeto = false, acertos, perguntas, melhorSequencia, escuta }) {
      parar();
      estado.ranking = semAlfabeto ? null : raiz.RankingNaTela.montar({ lang, idioma, resultado: { nivel, acertos, perguntas, melhorSequencia } });
      placar.esconder();
      const rascunho = { nivel };
      const numeros = { acertos, perguntas, melhorSequencia, escuta, pontos: estado.placar };
      const usar = botao(textoDaVoz('ONB-22.usar'), 'veio-botao--primario', async () => {
        usar.disabled = true;
        const gravou = await aoUsar(rascunho.nivel);
        if (!gravou) usar.disabled = false;
      });
      const revelacao = semAlfabeto ? null : raiz.FestaNaTela.revelacao({ nivel, som: estado.som, quiz: no, numeros });
      const corpo = [
        ...(semAlfabeto ? [elemento('p', 'quiz__resumo', textoDaVoz('ONB-22.semAlfabeto'))] : raiz.FestaNaTela.resumo(numeros)),
        ...(estado.ranking ? [estado.ranking.no] : []),
        ...(semAlfabeto ? [] : [elemento('p', 'bv-nota', textoDaVoz('ONB-22.escutaNota'))]),
        elemento('p', 'bv-texto', textoDaVoz('ONB-22.trocar')),
        raiz.EstiloDoCartao.campo(lang, rascunho, { prefixo: 'bvq' }),
        elemento('div', 'quiz__acoes', usar),
        elemento('p', 'bv-nota', textoDaVoz('ONB-22.depois'))];
      mostrarAtrasDaRevelacao(textoDaVoz('ONB-22.titulo', { idioma }), revelacao, corpo);
      estado.ranking?.iniciar();
    }

    function mostrarAtrasDaRevelacao(titulo, revelacao, corpo) {
      if (!revelacao) return mostrar(titulo, ...corpo);
      revelacao.revelado.append(...corpo);
      return mostrar(titulo, revelacao.portas, revelacao.revelado);
    }

    function iniciar() {
      parar();
      estado.pontos = [];
      estado.placar = 0;
      estado.desfechos = [];
      estado.rodada = null;
      estado.sessao = null;
      estado.ranking = null;
      if (lang === 'ru') mostrarOAlfabeto();
      else mostrarOPerfil(0);
    }

    return { no, iniciar, parar };
  }

  raiz.QuizNaTela = Object.freeze({ montar, PAUSA_DA_RESPOSTA_MS });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
