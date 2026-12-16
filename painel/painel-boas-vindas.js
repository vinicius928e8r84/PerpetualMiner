'use strict';

(function (raiz) {
  const { textoDaVoz, Atalhos, Veio, IDIOMAS, Configuracao, ConexaoAnki, Conta, PassosDaConexao, MineracaoAutomatica, MineracaoDoDia, PassoDoNivel, PassoDeMinerar, PassoDoPrimeiroEnvio, AjustesDeEnvio } = raiz;
  const { elemento } = Veio;
  const { SITUACAO: CONEXAO } = ConexaoAnki;

  const ABERTURA = 'abertura';
  const PRONTO = 'pronto';
  const ESPERA_DO_PASSO4_MS = 1500;
  const ONDE_CRIAR_A_CHAVE_DO_GEMINI = 'https://aistudio.google.com/apikey';

  const DESTA_PAGINA = {
    minerar: {
      valor: e => textoDaVoz('PAI-05', { n: e.totalDeFrases }),
      montar: () => { passoDeMinerar = PassoDeMinerar.montar({ aoDefinirAtalho: () => irPara('atalho') }); return passoDeMinerar.no; },
    },
    atalho: {
      valor: e => Atalhos.rotuloDoAtalho(e.atalhoDeSelecao),
      montar: montarPasso2,
    },
    conta: {
      valor: e => e.conta.displayName || textoDaVoz('CFG-10'),
      montar: montarPasso3,
    },
    anki: {
      valor: () => textoDaVoz('ONB-13.ligada'),
      montar: montarPasso4,
    },
    ia: {
      valor: () => textoDaVoz('ONB-13.salva'),
      montar: montarPassoDaIA,
    },
    automatica: {
      valor: e => [e.automatica.en && IDIOMAS.INGLES, e.automatica.ru && IDIOMAS.RUSSO]
        .filter(Boolean).join(' · '),
      montar: montarPasso6,
    },
    nivel: {
      valor: e => PassoDoNivel.valorDoResumo(e),
      montar: () => { passoDoNivel = PassoDoNivel.montar({ aoLigar: () => irPara('automatica') }); return passoDoNivel.no; },
    },
    chave: {
      valor: () => textoDaVoz('ONB-13.salva'),
      montar: montarPassoDaChave,
    },
    envio: {
      valor: () => textoDaVoz('ONB-13.enviado'),
      montar: () => {
        passoDoEnvio = PassoDoPrimeiroEnvio.montar({
          linhaDaFrase: frase => { keywords[frase.id] ??= frase.keywords; return linhaParaOAnki(frase); },
          aoTrocarAChave: () => irPara('ia'),
          aoConcluir: () => irPara(PRONTO),
        });
        return passoDoEnvio.no;
      },
    },
  };
  const PASSOS = Configuracao.PASSOS.map(passo => ({ ...passo, ...DESTA_PAGINA[passo.id] }));
  const TELAS = [ABERTURA, ...PASSOS.map(p => p.id), PRONTO];
  const passoDa = tela => PASSOS.find(p => p.id === tela);

  const { SITUACAO } = Configuracao;
  const TEXTO_DA_SITUACAO = {
    [SITUACAO.FEITO]: 'ONB-13.feito',
    [SITUACAO.AGORA_NAO]: 'ONB-13.agoraNao',
    [SITUACAO.FALTA]: 'ONB-13.falta',
  };

  const estado = {
    tela: ABERTURA,
    atalhos: { ...Atalhos.ATALHOS_PADRAO },
    configuracao: null,
    automatica: null,
  };

  const IDIOMAS_DA_MINERACAO = [
    { chave: 'en', idioma: IDIOMAS.INGLES },
    { chave: 'ru', idioma: IDIOMAS.RUSSO },
  ];

  const porId = id => document.getElementById(id);
  const itensDaLista = new Map();
  const telas = new Map();
  let passoDeMinerar = null;
  let rodapeDesenhadoPara = null;
  let passo4 = null;
  let seguiuSozinhoDoPasso4 = false;
  let passo6 = null;
  let ondeConseguirAChave = null;
  let passoDoNivel = null;
  let passoDoEnvio = null;

  function iniciarBoasVindas() {
    montarLista();
    montarTelas();
    Configuracao.acompanhar(retrato => {
      estado.configuracao = retrato;
      desenhar();
    });
    Atalhos.acompanharAtalhos(atalhos => {
      estado.atalhos = atalhos;
      desenhar();
    });
    ConexaoAnki.acompanhar(desenharPasso6);
    AjustesDeEnvio.acompanhar(() => desenhar());
    lerMineracaoAutomatica();
    window.addEventListener('hashchange', () => mostrarTelaDoEndereco({ focar: true }));
    mostrarTelaDoEndereco({ focar: false });
  }

  function mostrarTelaDoEndereco({ focar }) {
    const [area, parte] = location.hash.replace(/^#/, '').split('/');
    if (area !== 'boas-vindas') return;
    estado.tela = TELAS.includes(parte) ? parte : ABERTURA;
    desenhar();
    window.scrollTo(0, 0);
    if (focar) porId('bv-titulo').focus();
  }

  function irPara(tela) {
    location.hash = tela === ABERTURA ? '#boas-vindas' : `#boas-vindas/${tela}`;
  }

  const situacaoDo = passo => (estado.configuracao ? estado.configuracao.situacaoDo(passo.id) : SITUACAO.FALTA);

  const tituloDaTela = tela => (tela === PRONTO ? textoDaVoz('ONB-12.titulo') : textoDaVoz(`ONB-03.${tela}`));

  function montarLista() {
    const nav = porId('bv-lista');
    nav.setAttribute('aria-label', textoDaVoz('ONB-03.lista'));
    const ol = elemento('ol', 'bv-lista__itens');
    TELAS.forEach((tela, i) => {
      const marca = montarMarca(tela === ABERTURA ? '·' : tela === PRONTO ? '✓' : String(i));
      const situacao = elemento('span', 'veio-so-leitor');
      const botao = elemento('button', 'bv-lista__item', marca,
        elemento('span', 'bv-lista__rotulo', tela === ABERTURA ? textoDaVoz('ONB-03.abertura') : tituloDaTela(tela)),
        situacao);
      botao.type = 'button';
      botao.addEventListener('click', () => irPara(tela));
      itensDaLista.set(tela, { botao, marca, situacao });
      ol.append(elemento('li', null, botao));
    });
    nav.append(ol);
  }

  function desenharLista() {
    for (const [tela, { botao, marca, situacao }] of itensDaLista) {
      const atual = tela === estado.tela;
      if (atual) botao.setAttribute('aria-current', 'step');
      else botao.removeAttribute('aria-current');

      const passo = passoDa(tela);
      const agora = passo ? situacaoDo(passo) : null;
      desenharMarca(marca, agora, atual);
      situacao.textContent = agora && agora !== SITUACAO.FALTA ? `, ${textoDaVoz(TEXTO_DA_SITUACAO[agora])}` : '';
    }
  }

  function montarMarca(numero) {
    const marca = elemento('span', 'bv-marca');
    marca.setAttribute('aria-hidden', 'true');
    marca.dataset.numero = numero;
    return marca;
  }

  function desenharMarca(marca, situacao, atual) {
    marca.dataset.situacao = situacao || '';
    marca.classList.toggle('bv-marca--atual', atual);
    marca.replaceChildren(...(situacao === SITUACAO.FEITO ? [Veio.iconeVeio('certo')] : []));
  }

  function montarTelas() {
    const lugar = porId('bv-telas');
    const montarPronto = () => elemento('div', null,
      elemento('p', 'bv-texto', textoDaVoz('ONB-12.corpo')),
      elemento('ul', 'bv-resumo'));
    for (const tela of TELAS) {
      const corpo = tela === ABERTURA ? montarAbertura() : tela === PRONTO ? montarPronto() : passoDa(tela).montar();
      corpo.hidden = true;
      telas.set(tela, corpo);
      lugar.append(corpo);
    }
  }

  function montarAbertura() {
    const lista = elemento('ul', 'bv-resumo', ...PASSOS.map(({ id, opcional }, i) => {
      const item = elemento('li', 'bv-resumo__item', montarMarca(String(i + 1)), elemento('span', null, tituloDaTela(id)));
      if (opcional) item.append(elemento('span', 'veio-selo bv-resumo__lado', textoDaVoz('ONB-03.opcional')));
      return item;
    }));
    return elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('ONB-01.corpo')), lista);
  }

  function montarPasso2() {
    const controle = elemento('div', 'bv-controle bv-controle--atalhos');
    const tela = elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('ONB-06')), controle);
    raiz.GravadorDeAtalhos.montar(controle, { prefixo: 'bv', lugar: tela });
    return tela;
  }

  function montarPasso3() {
    const cartao = elemento('div', 'cfg-corpo bv-cartao');
    Conta.montarCartao(cartao);
    return elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('ONB-07')), elemento('div', 'bv-controle', cartao));
  }

  function seguirSozinhoDoPasso4() {
    if (seguiuSozinhoDoPasso4 || estado.tela !== 'anki') return;
    seguiuSozinhoDoPasso4 = true;
    setTimeout(() => { if (estado.tela === 'anki') irPara(TELAS[TELAS.indexOf('anki') + 1]); }, ESPERA_DO_PASSO4_MS);
  }

  function montarPasso4() {
    const lugar = elemento('div', 'bv-controle');
    passo4 = PassosDaConexao.montar(lugar, {
      prefixo: 'bv4', navegacao: false, empilhado: true, apressar: true, aoLigar: seguirSozinhoDoPasso4,
      aoSairOBotao: () => porId('bv-titulo'),
    });
    const vagaDoPareamento = elemento('div');
    vagaDoPareamento.id = 'bv4-pareamento';
    return elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('ONB-08.corpo')), vagaDoPareamento, lugar);
  }

  function montarPasso6() {
    const nota = elemento('p', 'bv-nota bv-nota--conexao', elemento('span', 'bv-ponto'), textoDaVoz('ONB-10'));
    nota.firstChild.dataset.estado = CONEXAO.DESLIGADA;
    nota.firstChild.setAttribute('aria-hidden', 'true');
    nota.hidden = true;

    const linhas = new Map(IDIOMAS_DA_MINERACAO.map(({ chave, idioma }) => [chave, montarLinhaDaAutomatica(chave, idioma)]));
    const falha = elemento('div', 'bv-automatica__falha');
    falha.setAttribute('role', 'alert');
    const controle = elemento('div', 'bv-controle bv-automatica', ...linhas.values(), falha);
    controle.setAttribute('aria-busy', 'true');

    passo6 = { nota, linhas, falha, controle };
    return elemento('div', null,
      elemento('p', 'bv-texto', textoDaVoz('ONB-09.corpo')),
      nota,
      controle,
      elemento('p', 'bv-nota bv-nota--depois', textoDaVoz('ONB-09.popup')));
  }

  function montarLinhaDaAutomatica(chave, idioma) {
    const idiomaNaFrase = idioma.toLowerCase();

    const caixa = elemento('input');
    caixa.type = 'checkbox';
    caixa.disabled = true;
    caixa.setAttribute('role', 'switch');
    caixa.setAttribute('aria-label', textoDaVoz('POP-14.ligar', { idioma: idiomaNaFrase }));
    caixa.addEventListener('change', () => salvarMineracaoAutomatica({ [chave]: { enabled: caixa.checked } }));
    const nome = elemento('span', 'bv-automatica__idioma', idioma);
    nome.setAttribute('aria-hidden', 'true');
    const ligar = elemento('label', 'bv-automatica__ligar',
      elemento('span', 'veio-toggle', caixa, elemento('span', 'veio-toggle__trilho')), nome);

    const campo = elemento('input');
    MineracaoAutomatica.ligarCampoDoLimite(campo, {
      limiteGravado: () => estado.automatica?.settings?.[chave]?.dailyLimit,
      gravar: valor => salvarMineracaoAutomatica({ [chave]: { dailyLimit: valor } }),
    });
    campo.disabled = true;
    campo.setAttribute('aria-label', textoDaVoz('POP-14.limiteDoIdioma', { idioma: idiomaNaFrase }));
    const antes = elemento('span', null, textoDaVoz('POP-14.limite'));
    const depois = elemento('span', null, textoDaVoz('POP-14.dia'));
    antes.setAttribute('aria-hidden', 'true');
    depois.setAttribute('aria-hidden', 'true');

    return elemento('div', 'bv-automatica__linha', ligar, elemento('div', 'bv-automatica__limite', antes, campo, depois));
  }

  function lerMineracaoAutomatica() {
    MineracaoAutomatica.lerEstado().then(
      novo => { if (!estado.automatica) mostrarMineracaoAutomatica(novo); },
      () => { if (!estado.automatica) mostrarFalhaDaAutomatica('POP-16.leitura'); });
    chrome.storage.onChanged.addListener((mudancas, area) => {
      const publicado = area === 'local' && mudancas[MineracaoDoDia.CHAVES.estadoPublicado]?.newValue;
      if (publicado) mostrarMineracaoAutomatica(publicado);
    });
  }

  function salvarMineracaoAutomatica(mudanca) {
    return MineracaoAutomatica.salvarAjustes(mudanca).then(mostrarMineracaoAutomatica, () => {
      if (estado.automatica) mostrarMineracaoAutomatica(estado.automatica);
      mostrarFalhaDaAutomatica('POP-16.gravacao');
    });
  }

  function mostrarMineracaoAutomatica(novo) {
    estado.automatica = novo;
    passo6.controle.removeAttribute('aria-busy');
    passo6.falha.replaceChildren();
    for (const [chave, linha] of passo6.linhas) {
      const ajustes = novo.settings?.[chave] || {};
      const caixa = linha.querySelector('input[type="checkbox"]');
      const campo = linha.querySelector('input[type="number"]');
      caixa.disabled = false;
      campo.disabled = false;
      caixa.checked = Boolean(ajustes.enabled);
      if (document.activeElement !== campo) campo.value = String(ajustes.dailyLimit);
    }
  }

  function desenharPasso6() {
    passo6.nota.hidden = ConexaoAnki.ultimaResposta() !== CONEXAO.DESLIGADA;
  }

  function mostrarFalhaDaAutomatica(id) {
    passo6.controle.removeAttribute('aria-busy');
    const falha = elemento('p', 'bv-falha', Veio.iconeVeio('alerta'), textoDaVoz(id));
    passo6.falha.replaceChildren(falha);
    Veio.reportarNoFimDaFrase?.(falha);
  }

  function montarPassoDaChave() {
    const cartao = elemento('div', 'cfg-corpo bv-cartao');
    raiz.ChaveDoGemini.montar(cartao, { prefixo: 'bv' });
    const abrirPagina = elemento('a', 'veio-botao veio-botao--contorno veio-botao--compacto', textoDaVoz('ONB-11.abrirPagina'));
    Object.assign(abrirPagina, { href: ONDE_CRIAR_A_CHAVE_DO_GEMINI, target: '_blank', rel: 'noopener noreferrer' });
    ondeConseguirAChave = elemento('div', 'bv-onde', elemento('p', null, textoDaVoz('ONB-11.detalhes')), abrirPagina);
    ondeConseguirAChave.hidden = true;
    const controle = elemento('div', 'bv-controle', cartao, ondeConseguirAChave);
    return elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('ONB-11.corpo')), controle);
  }

  function montarPassoDaIA() {
    const cartao = elemento('div', 'cfg-corpo bv-cartao');
    raiz.CartaoDaIA.montar(cartao, { prefixo: 'bv' });
    return elemento('div', null, elemento('p', 'bv-texto', textoDaVoz('CFG-35.passo')), elemento('div', 'bv-controle', cartao));
  }

  function desenharResumo() {
    const lista = telas.get(PRONTO).querySelector('.bv-resumo');
    lista.replaceChildren(...PASSOS.map((passo, i) => {
      const situacao = situacaoDo(passo);
      const marca = montarMarca(String(i + 1));
      desenharMarca(marca, situacao, false);
      const lado = situacao === SITUACAO.FEITO
        ? elemento('span', 'bv-resumo__lado', elemento('span', 'veio-so-leitor', `${textoDaVoz(TEXTO_DA_SITUACAO[situacao])}: `), passo.valor(estado.configuracao.estado))
        : elemento('span', 'bv-resumo__lado', textoDaVoz(TEXTO_DA_SITUACAO[situacao]));
      return elemento('li', 'bv-resumo__item', marca, elemento('span', null, tituloDaTela(passo.id)), lado);
    }));
  }

  function desenhar() {
    const { tela } = estado;
    const passo = passoDa(tela);

    porId('bv-sobretitulo').textContent = sobretituloDa(tela, passo);
    porId('bv-titulo').textContent = tela === ABERTURA ? textoDaVoz('ONB-01.titulo') : tituloDaTela(tela);
    for (const [nome, corpo] of telas) corpo.hidden = nome !== tela;
    porId('boas-vindas').dataset.tela = tela;

    desenharLista();
    passo4.mostrar(tela === 'anki' && !porId('boas-vindas').hidden);
    passoDeMinerar.desenhar(estado.atalhos);
    passoDoNivel.desenhar(estado.configuracao?.estado);
    passoDoEnvio.desenhar(estado.configuracao, tela === 'envio' && !porId('boas-vindas').hidden);
    ondeConseguirAChave.hidden = !estado.configuracao || Boolean(estado.configuracao.estado.chave);
    desenharResumo();
    desenharRodape(tela, passo);
  }

  function sobretituloDa(tela, passo) {
    if (tela === ABERTURA) return textoDaVoz('ONB-03.abertura');
    if (tela === PRONTO) return textoDaVoz('ONB-12.sobretitulo');
    const n = PASSOS.indexOf(passo) + 1;
    return textoDaVoz(passo.opcional ? 'ONB-03.passoOpcional' : 'ONB-03.passo', { n, total: PASSOS.length });
  }

  function desenharRodape(tela, passo) {
    const comAgoraNao = Boolean(passo?.opcional && situacaoDo(passo) !== SITUACAO.FEITO);
    const desenhoDoRodape = `${tela}|${comAgoraNao}`;
    if (desenhoDoRodape === rodapeDesenhadoPara) return;
    rodapeDesenhadoPara = desenhoDoRodape;
    const rodape = porId('bv-rodape');
    const espaco = elemento('span', 'bv-rodape__espaco');
    const anterior = TELAS[TELAS.indexOf(tela) - 1];
    const seguinte = TELAS[TELAS.indexOf(tela) + 1];

    if (tela === ABERTURA) {
      rodape.replaceChildren(
        botaoDoRodape('ONB-02.pular', 'fantasma', () => { location.hash = '#frases'; }),
        espaco,
        botaoDoRodape('ONB-02.comecar', 'primario', () => irPara(seguinte)));
      return;
    }

    const voltar = botaoDoRodape('ONB-04.voltar', 'secundario', () => irPara(anterior));
    if (tela === PRONTO) {
      rodape.replaceChildren(voltar, espaco, botaoDoRodape('ONB-12.abrirPainel', 'primario', () => {
        Configuracao.concluir();
        location.hash = '#frases';
      }));
      return;
    }

    const botoes = [voltar, espaco];
    if (comAgoraNao) {
      botoes.push(botaoDoRodape('ONB-04.agoraNao', 'fantasma', () => {
        Configuracao.marcarAgoraNao(passo.id);
        irPara(seguinte);
      }));
    }
    if (tela !== 'envio') botoes.push(botaoDoRodape('ONB-04.continuar', 'primario', () => irPara(seguinte)));
    rodape.replaceChildren(...botoes);
  }

  function botaoDoRodape(id, variante, aoClicar) {
    const botao = elemento('button', `veio-botao veio-botao--${variante}`, textoDaVoz(id));
    botao.type = 'button';
    botao.addEventListener('click', aoClicar);
    return botao;
  }

  document.addEventListener('DOMContentLoaded', iniciarBoasVindas);

  raiz.BoasVindas = Object.freeze({
    telaDaFrente: () => ({ numero: TELAS.indexOf(estado.tela), corpo: telas.get(estado.tela) }),
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
