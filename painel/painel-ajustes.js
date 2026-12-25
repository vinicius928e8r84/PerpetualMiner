'use strict';

(function (raiz) {
  const { textoDaVoz, Veio, AjustesDeEnvio, IDIOMAS, Shell, ConexaoAnki } = raiz;
  const { elemento } = Veio;
  const { IMAGENS, SOTAQUES } = AjustesDeEnvio;
  const NOME_DO_IDIOMA = { en: IDIOMAS.INGLES, ru: IDIOMAS.RUSSO };
  const CODIGO_DO_IDIOMA = { en: 'BRG-28.codigoEn', ru: 'BRG-28.codigoRu' };
  const CAMPOS = ['deckName', 'imageSource', 'nivel', 'frente', 'tipoProprio', 'ttsWordTld', 'ttsPhraseTld', 'ttsReserva'];
  const VOZ_DA_RESERVA = { openai: 'BRG-07.reservaOpenai', nenhuma: 'BRG-07.reservaNenhuma' };
  const ROTULO_DA_VOZ = { ttsWordTld: 'BRG-07.sotaquePalavra', ttsPhraseTld: 'BRG-07.sotaqueFrase', ttsReserva: 'BRG-07.reserva' };
  const porId = id => document.getElementById(id);

  const estado = {
    aberto: 'en',
    gravados: null,
    lidos: { en: null, ru: null },
    rascunhos: { en: null, ru: null },
    erros: { en: false, ru: false },
    baralhos: null,
    ultimaLeituraDeBaralhos: 0,
    salvando: null,
    erroDeOuvir: {},
    audio: null,
  };

  function iniciar() {
    montarCartoes();
    AjustesDeEnvio.acompanhar(aoMudarOGravado);
    let conexaoAnterior;
    ConexaoAnki.acompanhar(situacao => {
      if (situacao === ConexaoAnki.SITUACAO.LIGADA && conexaoAnterior !== situacao) lerBaralhos();
      if (situacao === ConexaoAnki.SITUACAO.DESLIGADA) esquecerOsBaralhos();
      conexaoAnterior = situacao;
    });
    Shell.aoEntrarNaArea('anki', lerBaralhos);
  }

  function copia(ajustesDoIdioma) {
    return Object.fromEntries(CAMPOS.map(campo => [campo, ajustesDoIdioma[campo]]));
  }

  function temRascunho(lang) {
    const lido = estado.lidos[lang];
    const rascunho = estado.rascunhos[lang];
    return Boolean(lido && rascunho) && CAMPOS.some(campo => rascunho[campo] !== lido[campo]);
  }

  function adotarGravado(lang) {
    estado.lidos[lang] = estado.gravados[lang];
    estado.rascunhos[lang] = copia(estado.gravados[lang]);
    estado.erros[lang] = false;
  }

  function aoMudarOGravado(ajustes) {
    estado.gravados = ajustes;
    for (const lang of AjustesDeEnvio.IDIOMAS_DO_ENVIO) {
      if (!temRascunho(lang) && estado.salvando !== lang) adotarGravado(lang);
    }
    desenhar();
  }

  function comNivelVazio(nome) {
    const texto = String(nome || '').trim();
    return texto !== '' && texto.split('::').some(parte => !parte.trim());
  }

  async function lerBaralhos() {
    const leitura = ++estado.ultimaLeituraDeBaralhos;
    const desfecho = await raiz.ConversaComOAnki.pedir(raiz.PedidoAoAnki.baralhos(), { formato: dados => Array.isArray(dados.decks) });
    const baralhos = desfecho.ok ? { aOferecer: desfecho.dados.decks.map(String), filtrados: (desfecho.dados.filtered || []).map(String) } : null;
    if (leitura !== estado.ultimaLeituraDeBaralhos) return;
    if (baralhos) await avisarOsBaralhosTrocados(baralhos);
    if (JSON.stringify(baralhos) === JSON.stringify(estado.baralhos)) return;
    estado.baralhos = baralhos;
    desenhar();
  }

  async function avisarOsBaralhosTrocados(baralhos) {
    const trocados = await AjustesDeEnvio.trocarOPadraoAntigo([...baralhos.aOferecer, ...baralhos.filtrados]).catch(() => []);
    for (const lang of trocados) {
      Veio.mostrarToastDeSucesso(textoDaVoz('BRG-07.baralhoTrocado', {
        idioma: NOME_DO_IDIOMA[lang], de: AjustesDeEnvio.PADRAO_ANTIGO[lang], para: AjustesDeEnvio.nomeDoBaralho(AjustesDeEnvio.baralhoPadrao(lang)),
      }));
    }
  }

  function esquecerOsBaralhos() {
    estado.ultimaLeituraDeBaralhos++;
    if (!estado.baralhos) return;
    estado.baralhos = null;
    desenhar();
  }

  function rotuloDoBaralho(nome) {
    const baralho = AjustesDeEnvio.nomeDoBaralho(nome);
    if (estado.baralhos.aOferecer.includes(nome)) return baralho;
    return textoDaVoz(estado.baralhos.filtrados.includes(nome) ? 'BRG-07.baralhoFiltrado' : 'BRG-07.baralhoForaDoAnki', { baralho });
  }

  function opcoesDeBaralho(lang) {
    const escolhido = estado.rascunhos[lang].deckName;
    const padrao = AjustesDeEnvio.baralhoPadrao(lang);
    const nomes = [...estado.baralhos.aOferecer];
    for (const nome of [escolhido, padrao]) {
      if (nome && !nomes.includes(nome)) nomes.push(nome);
    }
    return nomes.map(nome => opcao(nome, rotuloDoBaralho(nome)));
  }

  async function salvar(lang) {
    if (estado.salvando || !estado.gravados) return;
    if (recusouOBaralhoComNivelVazio(lang)) return;
    estado.erros[lang] = false;
    const enviados = copia(estado.rascunhos[lang]);
    const gravacao = await gravarOsAjustes(lang, enviados);
    if (!gravacao) return;
    const { resultado, falhaDaFrente } = gravacao;
    estado.gravados = resultado.ajustes;
    if (!resultado.ok) {
      mostrarAviso({ texto: textoDaVoz('BRG-07.desatualizada'), acao: { rotulo: textoDaVoz('BRG-07.mostrarNovos'), aoUsar: () => mostrarOsNovos(lang) } });
      desenhar();
      return;
    }
    if (CAMPOS.some(campo => estado.rascunhos[lang][campo] !== enviados[campo])) {
      estado.lidos[lang] = estado.gravados[lang];
    } else adotarGravado(lang);
    desenhar();
    if (falhaDaFrente) return mostrarAviso(raiz.EstiloDoCartao.avisoDaFrente(lang, falhaDaFrente, () => salvar(lang)));
    fecharAviso();
    Veio.mostrarToastDeSucesso(textoDaVoz('BRG-07.salvo'));
  }

  function recusouOBaralhoComNivelVazio(lang) {
    if (estado.baralhos || !comNivelVazio(estado.rascunhos[lang].deckName)) return false;
    estado.erros[lang] = true;
    desenhar();
    porId(`ajustes-baralho-${lang}`)?.focus();
    return true;
  }

  async function gravarOsAjustes(lang, enviados) {
    estado.salvando = lang;
    try {
      let falhaDaFrente;
      ({ frente: enviados.frente, falha: falhaDaFrente } = await raiz.EstiloDoCartao.trocarSeMudou(lang, enviados.frente, estado.gravados[lang].frente));
      const resultado = await AjustesDeEnvio.salvar(lang, enviados, estado.lidos[lang].versao);
      return { resultado, falhaDaFrente };
    } catch (erro) {
      mostrarAviso({ texto: textoDaVoz('BRG-07.naoSalvou'), detalhes: String(erro?.message || erro) });
      return null;
    } finally {
      estado.salvando = null;
    }
  }

  function mostrarOsNovos(lang) {
    adotarGravado(lang);
    fecharAviso();
    estado.aberto = lang;
    desenhar();
    (porId(`ajustes-baralho-${lang}`) || porId(`ajustes-cabeca-${lang}`))?.focus();
  }

  function mostrarAviso({ texto, acao, detalhes }) {
    const aviso = Veio.montarAviso({ texto, acao, detalhes, rotuloDeFechar: textoDaVoz('PAI-34'), aoFechar: fecharAviso });
    porId('ajustes-aviso').replaceChildren(aviso);
  }

  function fecharAviso() {
    porId('ajustes-aviso').replaceChildren();
  }

  function alternar(lang) {
    estado.aberto = estado.aberto === lang ? null : lang;
    desenhar();
    porId(`ajustes-cabeca-${lang}`)?.focus();
  }

  function montarCartoes() {
    porId('ajustes-cards').replaceChildren(...AjustesDeEnvio.IDIOMAS_DO_ENVIO.map(lang => {
      const alternador = elemento('button', 'cfg-alternar', NOME_DO_IDIOMA[lang]);
      alternador.type = 'button';
      alternador.id = `ajustes-cabeca-${lang}`;
      alternador.setAttribute('aria-controls', `ajustes-corpo-${lang}`);
      alternador.addEventListener('click', evento => { evento.stopPropagation(); alternar(lang); });

      const cabeca = elemento('div', 'cfg-cabeca',
        elemento('span', 'cfg-icone', elemento('span', 'ajustes-codigo', textoDaVoz(CODIGO_DO_IDIOMA[lang]))),
        elemento('div', 'cfg-titulos',
          elemento('h2', 'shell-card__titulo', alternador),
          elemento('p', 'cfg-descricao', textoDaVoz('BRG-07.descricao', { idioma: NOME_DO_IDIOMA[lang].toLowerCase() }))),
        elemento('span', 'cfg-resumo', elemento('span', 'ajustes-resumo')),
        elemento('span', 'cfg-chevron', Veio.iconeVeio('abrir')));
      cabeca.addEventListener('click', () => alternar(lang));

      const corpo = elemento('form', 'cfg-corpo ajustes-form');
      corpo.id = `ajustes-corpo-${lang}`;
      corpo.noValidate = true;
      corpo.hidden = true;
      corpo.setAttribute('aria-label', textoDaVoz('BRG-07.formulario', { idioma: NOME_DO_IDIOMA[lang] }));
      corpo.addEventListener('submit', evento => { evento.preventDefault(); salvar(lang); });
      corpo.addEventListener('input', () => aoEditar(lang));
      corpo.addEventListener('change', () => aoEditar(lang));

      const cartao = elemento('section', 'shell-card cfg-card ajustes-card', cabeca, corpo);
      cartao.dataset.idioma = lang;
      return cartao;
    }));
  }

  function desenhar() {
    if (!estado.gravados) return;
    const foco = document.activeElement?.id;
    for (const cartao of porId('ajustes-cards').children) {
      const lang = cartao.dataset.idioma;
      const gravado = estado.gravados[lang];
      const aberto = estado.aberto === lang;
      cartao.classList.toggle('cfg-card--aberto', aberto);
      cartao.querySelector('.cfg-alternar').setAttribute('aria-expanded', String(aberto));
      cartao.querySelector('.ajustes-resumo').textContent = [AjustesDeEnvio.nomeDoBaralho(gravado.deckName),
        textoDaVoz(gravado.imageSource === IMAGENS.GERADA_POR_IA ? 'BRG-07.azulejoGeradaPorIa' : 'BRG-07.azulejoFotoReal')].join(' ');
      const corpo = cartao.querySelector('.ajustes-form');
      corpo.hidden = !aberto;
      if (aberto) corpo.replaceChildren(...formulario(lang));
    }
    if (foco) porId(foco)?.focus();
  }

  function formulario(lang) {
    return [campoDoBaralho(lang), campoDasImagens(lang), raiz.EstiloDoCartao.campo(lang, estado.rascunhos[lang]),
      raiz.EstiloDoCartao.campoDaFrente(lang, estado.rascunhos[lang]), avancado(lang), acoes(lang)];
  }

  function campoDoBaralho(lang) {
    const rascunho = estado.rascunhos[lang];
    const id = `ajustes-baralho-${lang}`;
    const rotulo = elemento('label', 'ajustes-campo__rotulo', textoDaVoz('BRG-07.baralho'));
    rotulo.htmlFor = id;
    if (estado.baralhos) {
      const escolha = elemento('select', 'veio-campo', ...opcoesDeBaralho(lang));
      escolha.id = id;
      escolha.value = rascunho.deckName;
      escolha.addEventListener('change', () => { rascunho.deckName = escolha.value; });
      return elemento('div', 'ajustes-campo', rotulo, elemento('span', 'veio-select', escolha));
    }
    const campo = elemento('input', 'veio-campo');
    campo.id = id;
    campo.type = 'text';
    campo.autocomplete = 'off';
    campo.spellcheck = false;
    campo.value = rascunho.deckName;
    campo.placeholder = AjustesDeEnvio.baralhoPadrao(lang);
    campo.addEventListener('input', () => {
      rascunho.deckName = campo.value;
      if (estado.erros[lang]) {
        estado.erros[lang] = false;
        campo.removeAttribute('aria-invalid');
        porId(`${id}-ajuda`).replaceWith(ajudaDoBaralho(lang, id));
      }
    });
    const erro = estado.erros[lang];
    if (erro) campo.setAttribute('aria-invalid', 'true');
    campo.setAttribute('aria-describedby', `${id}-ajuda`);
    return elemento('div', 'ajustes-campo', rotulo, campo, ajudaDoBaralho(lang, id));
  }

  function ajudaDoBaralho(lang, id) {
    const ajuda = estado.erros[lang]
      ? elemento('p', 'veio-campo-erro', textoDaVoz('BRG-07.nivelVazio'))
      : elemento('span', 'ajustes-campo__ajuda',
        textoDaVoz('BRG-07.baralhoEmBranco', { baralho: AjustesDeEnvio.baralhoPadrao(lang) }));
    ajuda.id = `${id}-ajuda`;
    return ajuda;
  }

  function campoDasImagens(lang) {
    const rascunho = estado.rascunhos[lang];
    const rotulo = elemento('span', 'ajustes-campo__rotulo', textoDaVoz('BRG-07.imagens'));
    rotulo.id = `ajustes-imagens-${lang}-rotulo`;
    const grupo = elemento('div', 'veio-segmentado', ...[
      [IMAGENS.FOTO_REAL, 'BRG-07.fotoReal'],
      [IMAGENS.GERADA_POR_IA, 'BRG-07.geradaPorIa'],
    ].map(([valor, voz]) => {
      const radio = elemento('input');
      radio.type = 'radio';
      radio.name = `ajustes-imagens-${lang}`;
      radio.value = valor;
      radio.checked = rascunho.imageSource === valor;
      radio.addEventListener('change', () => {
        rascunho.imageSource = valor;
        porId(`ajustes-imagens-${lang}-nota`).textContent = notaDasImagens(lang);
      });
      return elemento('label', 'veio-segmentado__opcao', radio, elemento('span', '', textoDaVoz(voz)));
    }));
    grupo.setAttribute('role', 'radiogroup');
    grupo.setAttribute('aria-labelledby', rotulo.id);
    grupo.setAttribute('aria-describedby', `ajustes-imagens-${lang}-nota`);
    const nota = elemento('span', 'ajustes-campo__ajuda', notaDasImagens(lang));
    nota.id = `ajustes-imagens-${lang}-nota`;
    return elemento('div', 'ajustes-campo', rotulo, grupo, nota);
  }

  function notaDasImagens(lang) {
    return textoDaVoz(estado.rascunhos[lang].imageSource === IMAGENS.GERADA_POR_IA ? 'BRG-07.notaGeradaPorIa' : 'BRG-07.notaFotoReal');
  }

  function avancado(lang) {
    const aberto = estado.avancadoAberto?.[lang] === true;
    const detalhes = elemento('details', 'anki-avancado',
      elemento('summary', '',
        textoDaVoz('BRG-32.titulo'), ' ', elemento('small', '', `· ${textoDaVoz('BRG-07.avancado')}`)),
      elemento('div', 'anki-avancado__corpo',
        elemento('p', 'ajustes-sotaque-idioma', NOME_DO_IDIOMA[lang]),
        elemento('p', 'anki-apoio', textoDaVoz('BRG-07.sotaque')),
        elemento('div', 'ajustes-sotaques',
          campoDoSotaque(lang, 'ttsWordTld'),
          campoDoSotaque(lang, 'ttsPhraseTld'),
          campoDaReserva(lang))));
    detalhes.id = `ajustes-avancado-${lang}`;
    detalhes.open = aberto;
    detalhes.addEventListener('toggle', () => {
      estado.avancadoAberto = { ...estado.avancadoAberto, [lang]: detalhes.open };
    });
    return detalhes;
  }

  function campoDoSotaque(lang, campo) {
    const rascunho = estado.rascunhos[lang];
    const dominio = rascunho[campo];
    const opcoes = SOTAQUES[lang].map(([valor, voz]) => opcao(valor, textoDaVoz(voz)));
    if (!SOTAQUES[lang].some(([valor]) => valor === dominio)) opcoes.push(opcao(dominio, dominio));
    const escolha = elemento('select', 'veio-campo', ...opcoes);
    escolha.id = `ajustes-${campo}-${lang}`;
    escolha.value = dominio;
    escolha.addEventListener('change', () => { rascunho[campo] = escolha.value; });
    return comOuvir(lang, campo, escolha);
  }

  function campoDaReserva(lang) {
    const rascunho = estado.rascunhos[lang];
    const escolha = elemento('select', 'veio-campo', ...AjustesDeEnvio.RESERVAS.map(valor => opcao(valor, textoDaVoz(VOZ_DA_RESERVA[valor]))));
    escolha.id = `ajustes-ttsReserva-${lang}`;
    escolha.value = rascunho.ttsReserva;
    const nota = elemento('span', 'ajustes-campo__ajuda', notaDaReserva(lang));
    nota.id = `${escolha.id}-nota`;
    escolha.setAttribute('aria-describedby', nota.id);
    escolha.addEventListener('change', () => {
      rascunho.ttsReserva = escolha.value;
      nota.textContent = notaDaReserva(lang);
      porId(`ajustes-ouvir-ttsReserva-${lang}`).disabled = semVozParaOuvir(lang, 'ttsReserva');
    });
    return comOuvir(lang, 'ttsReserva', escolha, nota);
  }

  const notaDaReserva = lang => textoDaVoz(estado.rascunhos[lang].ttsReserva === 'nenhuma' ? 'BRG-07.reservaNotaNenhuma' : 'BRG-07.reservaNotaOpenai');
  const semVozParaOuvir = (lang, campo) => campo === 'ttsReserva' && estado.rascunhos[lang].ttsReserva === 'nenhuma';

  function comOuvir(lang, campo, escolha, ...embaixo) {
    const rotulo = elemento('label', 'ajustes-campo__rotulo', textoDaVoz(ROTULO_DA_VOZ[campo]));
    rotulo.htmlFor = escolha.id;
    const botao = elemento('button', 'veio-botao veio-botao--secundario', textoDaVoz('BRG-07.ouvir'));
    botao.type = 'button';
    botao.id = `ajustes-ouvir-${campo}-${lang}`;
    botao.disabled = semVozParaOuvir(lang, campo);
    botao.setAttribute('aria-label', textoDaVoz('BRG-07.ouvirCampo', { campo: rotulo.textContent }));
    botao.addEventListener('click', () => ouvir(lang, campo));
    const erro = elemento('p', 'veio-campo-erro');
    erro.id = `${botao.id}-erro`;
    erro.setAttribute('role', 'alert');
    const falhou = estado.erroDeOuvir[`${lang}:${campo}`];
    [erro.textContent, erro.hidden] = [falhou ? textoDaVoz(falhou) : '', !falhou];
    escolha.addEventListener('change', () => mostrarOErroDeOuvir(lang, campo, null));
    return elemento('div', 'ajustes-campo', rotulo, elemento('div', 'ajustes-acoes', elemento('span', 'veio-select', escolha), botao), ...embaixo, erro);
  }

  function mostrarOErroDeOuvir(lang, campo, voz) {
    estado.erroDeOuvir[`${lang}:${campo}`] = voz;
    const erro = porId(`ajustes-ouvir-${campo}-${lang}-erro`);
    if (erro) [erro.textContent, erro.hidden] = [voz ? textoDaVoz(voz) : '', !voz];
  }

  async function ouvir(lang, campo) {
    const rascunho = estado.rascunhos[lang];
    const botao = porId(`ajustes-ouvir-${campo}-${lang}`);
    estado.audio?.pause();
    mostrarOErroDeOuvir(lang, campo, null);
    botao.disabled = true;
    const { PedidoAoAnki } = raiz;
    const pedido = campo === 'ttsReserva' ? PedidoAoAnki.ouvirAVoz(lang, rascunho.ttsReserva) : PedidoAoAnki.ouvirAVoz(lang, 'google', rascunho[campo]);
    mostrarOErroDeOuvir(lang, campo, await tocarAAmostra(pedido));
    botao.disabled = semVozParaOuvir(lang, campo);
  }

  async function tocarAAmostra(pedido) {
    const desfecho = await raiz.ConversaComOAnki.pedir(pedido);
    if (desfecho.motivo === raiz.ConversaComOAnki.MOTIVO.SEM_RESPOSTA) return 'BRG-07.ouvirSemConexao';
    if (!desfecho.ok) return desfecho.codigo === 'openai_key_missing' ? 'BRG-07.ouvirSemChave' : 'BRG-07.ouvirFalhou';
    try {
      estado.audio = new Audio(`data:audio/mpeg;base64,${desfecho.dados.audio}`);
      await estado.audio.play();
    } catch {
      return 'BRG-07.ouvirFalhou';
    }
    return null;
  }

  function acoes(lang) {
    const salvar = elemento('button', 'veio-botao', textoDaVoz('BRG-07.salvar'));
    salvar.type = 'submit';
    salvar.id = `ajustes-salvar-${lang}`;
    const situacao = elemento('span', 'cfg-status');
    situacao.id = `ajustes-situacao-${lang}`;
    situacao.setAttribute('role', 'status');
    mostrarSituacao(lang, salvar, situacao);
    return elemento('div', 'ajustes-acoes', salvar, situacao);
  }

  function mostrarSituacao(lang, salvar = porId(`ajustes-salvar-${lang}`), situacao = porId(`ajustes-situacao-${lang}`)) {
    if (!salvar || !situacao) return;
    const sujo = temRascunho(lang);
    salvar.classList.toggle('veio-botao--primario', sujo);
    salvar.classList.toggle('veio-botao--secundario', !sujo);
    const ponto = elemento('span', 'cfg-ponto');
    if (!sujo) ponto.dataset.estado = 'ok';
    ponto.setAttribute('aria-hidden', 'true');
    situacao.replaceChildren(ponto, textoDaVoz(sujo ? 'BRG-07.estadoNaoSalvo' : 'BRG-07.estadoSalvo'));
  }

  function aoEditar(lang) {
    mostrarSituacao(lang);
  }

  function opcao(valor, texto) {
    const no = elemento('option', '', texto);
    no.value = valor;
    return no;
  }

  document.addEventListener('DOMContentLoaded', iniciar);
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
