'use strict';

(function (raiz) {
  const ONDE_CRIAR_A_CHAVE = 'https://platform.openai.com/api-keys';
  const ONDE_ADICIONAR_CREDITO = 'https://platform.openai.com/settings/organization/billing/overview';
  const ONDE_VERIFICAR_A_ORGANIZACAO = 'https://platform.openai.com/settings/organization/general';
  const RELER_A_CADA_MS = 2000;

  const texto = (id, valores) => raiz.textoDaVoz(id, valores);
  const elemento = (...partes) => raiz.Veio.elemento(...partes);
  const nota = (id, valores) => elemento('p', 'comeco-ia__nota', texto(id, valores));
  const abrir = url => () => window.open(url, '_blank', 'noopener,noreferrer');

  const ACOES_DA_CONEXAO = Object.freeze({
    baixar: () => raiz.CartaoDaIA.baixarConexao(),
    conectar: () => raiz.ConexaoVersao.conectar(),
  });

  function botao(variante, id, aoUsar) {
    const b = elemento('button', `veio-botao veio-botao--${variante}`, texto(id));
    b.type = 'button';
    b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') aoUsar(); });
    return b;
  }

  function avisoDoErro({ erro, detalhes }, acoes) {
    const { ComecoDaIAEstado: E, Veio } = raiz;
    const linha = E.linhaDoErro(erro);
    const [primeira, ...outras] = linha.botoes;
    const no = Veio.montarAviso({
      texto: texto(linha.texto), icone: 'alerta', detalhes: detalhes || undefined, fechavel: false,
      acao: { rotulo: texto(E.ROTULOS[primeira]), aoUsar: acoes[primeira] },
    });
    if (linha.destaque) no.querySelector('.veio-aviso__texto').append(' ', elemento('strong', '', texto(linha.destaque)));
    no.querySelector('.veio-aviso__acoes button').after(...outras.map(acao => botao('fantasma', E.ROTULOS[acao], acoes[acao])));
    return no;
  }

  function campoDaChave() {
    const campo = elemento('input', 'veio-campo comeco-ia__campo');
    Object.assign(campo, { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: texto('CFG-35.chaveCampo') });
    campo.setAttribute('aria-label', texto('CFG-35.chaveTitulo'));
    const vazia = elemento('p', 'veio-campo-erro', texto('CFG-35.chaveVazia'));
    vazia.id = 'comeco-ia-vazia';
    vazia.hidden = true;

    function marcarVazia(sim) {
      vazia.hidden = !sim;
      if (!sim) {
        campo.removeAttribute('aria-invalid');
        campo.removeAttribute('aria-describedby');
        return;
      }
      campo.setAttribute('aria-invalid', 'true');
      campo.setAttribute('aria-describedby', vazia.id);
    }

    return { campo, vazia, marcarVazia };
  }

  function formularioDaChave() {
    const { campo, vazia, marcarVazia } = campoDaChave();
    const conferir = elemento('button', 'veio-botao veio-botao--secundario', texto('CFG-35.chaveConferir'));
    conferir.type = 'submit';
    const no = elemento('form', 'comeco-ia__form', campo, vazia, conferir);
    no.noValidate = true;

    function mostrarAConferencia(sim) {
      campo.readOnly = sim;
      conferir.setAttribute('aria-disabled', String(sim));
      conferir.textContent = texto(sim ? 'CFG-35.chaveConferindo' : 'CFG-35.chaveConferir');
      no.setAttribute('aria-busy', String(sim));
    }

    return { no, campo, marcarVazia, mostrarAConferencia };
  }

  function linkDaChave() {
    const onde = elemento('a', 'veio-botao veio-botao--link', texto('CFG-35.chaveOnde'));
    Object.assign(onde, { href: ONDE_CRIAR_A_CHAVE, target: '_blank', rel: 'noopener noreferrer' });
    return onde;
  }

  async function confirmarNaConexao(chave) {
    try {
      return await raiz.ChaveDaOpenAI.confirmar(chave);
    } catch (erro) {
      return raiz.RetratoDaChave.falhaAoConfirmar(erro);
    }
  }

  function criarAChave({ aoAceitar }) {
    const { PRECOS, erroDaChave } = raiz.ComecoDaIAEstado;
    const formulario = formularioDaChave();
    const { campo, marcarVazia, mostrarAConferencia } = formulario;
    const falha = elemento('div', 'comeco-ia__erro-da-chave');
    const no = elemento('div', 'comeco-ia__chave', nota('COM-01.semAssinatura', { credito: PRECOS.creditoMinimo }),
      formulario.no, falha, nota('COM-01.recarga'), linkDaChave());
    no.id = 'comeco-ia-chave';
    no.hidden = true;
    let conferindo = false;
    let parada = false;

    const acoes = {
      ...ACOES_DA_CONEXAO,
      colarOutra: () => { falha.replaceChildren(); campo.value = ''; campo.focus(); },
      abrirOpenAI: abrir(ONDE_ADICIONAR_CREDITO),
      verificarOrganizacao: abrir(ONDE_VERIFICAR_A_ORGANIZACAO),
      tentarDeNovo: () => enviar(),
    };

    function mostrarODesfecho(resultado) {
      conferindo = false;
      mostrarAConferencia(false);
      if (resultado.ok) return aoAceitar();
      falha.replaceChildren(avisoDoErro(erroDaChave(resultado), acoes));
      campo.focus();
    }

    async function enviar() {
      if (conferindo || parada) return;
      const chave = campo.value.trim();
      marcarVazia(!chave);
      if (!chave) return campo.focus();
      falha.replaceChildren();
      conferindo = true;
      mostrarAConferencia(true);
      const resultado = await confirmarNaConexao(chave);
      if (!parada) mostrarODesfecho(resultado);
    }

    formulario.no.addEventListener('submit', evento => { evento.preventDefault(); enviar(); });
    campo.addEventListener('input', () => { marcarVazia(false); falha.replaceChildren(); });

    return {
      no,
      abrir: () => { no.hidden = false; campo.focus(); },
      parar: () => { parada = true; campo.value = ''; },
    };
  }

  const pedir = pedido => raiz.ConversaComOAnki.pedir(pedido, { prazoMs: 5000 });

  function criarAEntrada({ aoMudar, aoConectar }) {
    const E = raiz.ComecoDaIAEstado;
    let estado = E.inicial();
    let pedindo = false;
    let parada = false;
    let relogio = null;
    let rodada = 0;
    let abaDoLogin = null;

    const avisar = () => aoMudar(E.retratoDoLogin(estado), pedindo);

    async function ler() {
      if (parada) return;
      clearTimeout(relogio);
      const minha = ++rodada;
      const desfecho = await pedir(raiz.PedidoAoAnki.estadoDoChatGPT());
      if (parada || minha !== rodada) return;
      estado = E.aposLer(estado, desfecho);
      if (E.retratoDoLogin(estado).tela === 'conectada') return aoConectar();
      if (E.devePerguntarDeNovo(estado)) relogio = setTimeout(ler, RELER_A_CADA_MS);
      avisar();
    }

    async function abrirAAba(url) {
      abaDoLogin = (await chrome.tabs.create({ url })).id;
      await ler();
    }

    async function entrar() {
      if (pedindo || parada) return;
      pedindo = true;
      avisar();
      const desfecho = await pedir(raiz.PedidoAoAnki.entrarComOChatGPT());
      pedindo = false;
      if (parada) return;
      rodada += 1;
      estado = E.aposPedirEntrada(estado, desfecho);
      avisar();
      const url = E.enderecoDoLogin(desfecho);
      if (url) await abrirAAba(url);
    }

    function desistir() {
      estado = E.aoDesistir(estado);
      avisar();
    }

    async function aoFecharUmaAba(id) {
      if (id !== abaDoLogin) return;
      abaDoLogin = null;
      await ler();
      if (!parada) desistir();
    }

    function aoVoltar() {
      if (!pedindo) ler();
    }

    function parar() {
      parada = true;
      clearTimeout(relogio);
      window.removeEventListener('focus', aoVoltar);
      chrome.tabs.onRemoved.removeListener(aoFecharUmaAba);
    }

    function comecar() {
      window.addEventListener('focus', aoVoltar);
      chrome.tabs.onRemoved.addListener(aoFecharUmaAba);
      avisar();
      ler();
    }

    return { comecar, parar, ler, entrar, desistir };
  }

  function pecasParada(retrato, { entrada, pedindo }) {
    const continuar = botao('primario', 'COM-01.continuar', entrada.entrar);
    if (pedindo || retrato.tela === 'lendo') continuar.setAttribute('aria-disabled', 'true');
    return [continuar];
  }

  function pecasEsperando(retrato, { entrada }) {
    const esperando = botao('secundario', 'COM-01.esperando', entrada.entrar);
    esperando.setAttribute('aria-disabled', 'true');
    const cancelar = botao('fantasma', 'CFG-35.chaveCancelar', entrada.desistir);
    return [elemento('div', 'comeco-ia__acoes', esperando, cancelar), nota('CFG-35.chatgptEsperandoNota')];
  }

  function pecasDoErro(retrato, { entrada, usarChave, seguirSem }) {
    return [avisoDoErro(retrato, {
      ...ACOES_DA_CONEXAO, usarChave, seguirSem,
      continuar: entrada.entrar, entrarDeNovo: entrada.entrar, outraConta: entrada.entrar,
      tentarDeNovo: retrato.repetir === 'ler' ? entrada.ler : entrada.entrar,
    })];
  }

  const PECAS = Object.freeze({
    lendo: pecasParada, parada: pecasParada, esperando: pecasEsperando, erro: pecasDoErro,
  });

  function criarOQuadroDoLogin() {
    const no = elemento('div', 'comeco-ia__login');
    let desenhado = '';

    function desenhar(retrato, contexto) {
      const assinatura = JSON.stringify([retrato, contexto.pedindo]);
      if (assinatura === desenhado) return;
      desenhado = assinatura;
      const tinhaFoco = no.contains(document.activeElement);
      const preco = nota('COM-01.preco', { plus: raiz.ComecoDaIAEstado.PRECOS.plus });
      no.replaceChildren(...PECAS[retrato.tela](retrato, contexto), preco);
      if (tinhaFoco) no.querySelector('button')?.focus();
    }

    return { no, desenhar };
  }

  function criarAsSaidas({ usarChave, seguirSem, painelDaChave }) {
    const tenhoChave = botao('contorno', 'COM-01.tenhoChave', usarChave);
    tenhoChave.setAttribute('aria-controls', painelDaChave.id);
    const semPagar = elemento('div', 'comeco-ia__saida',
      botao('fantasma', 'COM-01.naoPago', seguirSem), nota('COM-01.naoPagoNota'));

    function desenhar(retrato) {
      const doErro = retrato.tela === 'erro' ? raiz.ComecoDaIAEstado.linhaDoErro(retrato.erro).botoes : [];
      tenhoChave.hidden = !painelDaChave.hidden || doErro.includes('usarChave');
      tenhoChave.setAttribute('aria-expanded', String(!painelDaChave.hidden));
      semPagar.hidden = doErro.includes('seguirSem');
    }

    return { tenhoChave, semPagar, desenhar };
  }

  function criarATela(lugar, partes) {
    const titulo = elemento('h2', 'comeco-ia__titulo', texto('COM-01.titulo'));
    titulo.id = 'comeco-ia-titulo';
    const corpo = elemento('section', 'comeco-ia', titulo, nota('COM-01.frase'), ...partes);
    corpo.setAttribute('aria-labelledby', titulo.id);
    lugar.replaceChildren(corpo);
    return () => corpo.replaceChildren(titulo);
  }

  function montar(lugar, { aoLigar, aoSeguirSem }) {
    const seguirSem = () => aoSeguirSem();
    const chave = criarAChave({ aoAceitar: () => ligar('chave') });
    const quadro = criarOQuadroDoLogin();
    let retratoDeAgora = { tela: 'lendo' };

    function usarChave() {
      chave.abrir();
      saidas.desenhar(retratoDeAgora);
    }

    function desenhar(retrato, pedindo) {
      retratoDeAgora = retrato;
      saidas.desenhar(retrato);
      quadro.desenhar(retrato, { entrada, pedindo, usarChave, seguirSem });
    }

    const entrada = criarAEntrada({ aoMudar: desenhar, aoConectar: () => ligar('plano') });
    const saidas = criarAsSaidas({ usarChave, seguirSem, painelDaChave: chave.no });
    const esvaziar = criarATela(lugar, [quadro.no, saidas.tenhoChave, chave.no, saidas.semPagar]);

    function parar() {
      entrada.parar();
      chave.parar();
    }

    function ligar(qual) {
      parar();
      esvaziar();
      aoLigar(qual);
    }

    function desmontar() {
      parar();
      lugar.replaceChildren();
    }

    entrada.comecar();
    return Object.freeze({ desmontar });
  }

  raiz.ComecoDaIA = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
