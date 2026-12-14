'use strict';

(function (raiz) {
  const { textoDaVoz } = raiz;
  const { mostrarToastDeSucesso, montarAviso, elemento } = raiz.Veio;

  const GERENCIAR_USO = 'https://chatgpt.com/settings/usage';
  const AUTORIZAR = 'https://auth.openai.com/api/accounts/authorize?';
  const RELER_A_CADA_MS = 2000;
  const AVISADO = 'pm_plano_do_chatgpt_avisado';
  const BOTAO_DE_ABRIR = 'veio-botao veio-botao--contorno';

  const estado = { login: null, pedindo: false, erro: null, cancelado: false };
  const lugares = new Map();
  let releitura = null;
  let avisando = false;

  const pedir = pedido => raiz.ConversaComOAnki.pedir(pedido, { prazoMs: 5000 });

  const doPedido = ({ status, dados }) => ({ motivo: status === null ? 'sem_conexao' : status === 404 ? 'antiga' : 'chatgpt_login_failed',
    detalhes: status === null ? 'sem resposta' : `HTTP ${status}${dados?.error ? ` · ${dados.error}` : ''}` });

  async function ler() {
    clearTimeout(releitura);
    const resposta = await pedir(raiz.PedidoAoAnki.estadoDoChatGPT());
    const login = resposta.status === 200 && typeof resposta.dados?.conectada === 'boolean' ? resposta.dados : null;
    const pagava = quemPaga(estado.login);
    estado.login = login;
    if (pagava !== quemPaga(login)) raiz.ModeloDosCartoes.reler();
    if (login?.conectada) avisarDoPlano();
    if (entrando()) releitura = setTimeout(ler, RELER_A_CADA_MS);
    desenharTudo();
  }

  const entrando = () => Boolean(estado.login?.entrando) && !estado.cancelado;
  const quemPaga = login => (login?.conectada ? 'plano' : login?.acabou ? 'parado' : 'chave');

  function abrirOAvisoDoPlano() {
    const titulo = elemento('h2', 'veio-modal__titulo', textoDaVoz('CFG-35.planoTitulo'));
    const corpo = elemento('p', 'veio-modal__corpo', textoDaVoz('CFG-35.planoCorpo'));
    titulo.id = 'ia-plano-titulo';
    corpo.id = 'ia-plano-corpo';
    const entendi = botao('primario', textoDaVoz('CFG-35.planoEntendi'), () => modal.fechar());
    entendi.dataset.focoSeguro = '';
    const dialogo = elemento('div', 'veio-modal', titulo, corpo, elemento('div', 'veio-modal__acoes', entendi));
    dialogo.setAttribute('role', 'dialog');
    dialogo.setAttribute('aria-labelledby', titulo.id);
    dialogo.setAttribute('aria-describedby', corpo.id);
    const scrim = elemento('div', 'veio-scrim', dialogo);
    scrim.hidden = true;
    document.body.append(scrim);
    const modal = raiz.Veio.abrirModal(scrim, { aoFechar: () => { scrim.remove(); chrome.storage.local.set({ [AVISADO]: true }); } });
  }

  function avisarDoPlano() {
    if (avisando) return;
    avisando = true;
    chrome.storage.local.get({ [AVISADO]: false }, dados => {
      if (!dados[AVISADO]) abrirOAvisoDoPlano();
    });
  }

  async function entrar() {
    if (estado.pedindo || entrando()) return;
    estado.pedindo = true;
    estado.erro = null;
    estado.cancelado = false;
    desenharTudo();
    const resposta = await pedir(raiz.PedidoAoAnki.entrarComOChatGPT());
    estado.pedindo = false;
    const url = resposta.status === 200 ? resposta.dados?.url : null;
    if (typeof url === 'string' && url.startsWith(AUTORIZAR)) {
      chrome.tabs.create({ url });
      return ler();
    }
    estado.erro = doPedido(resposta);
    desenharTudo();
  }

  const saiu = ({ status, dados }) => status === 200 && dados?.ok === true;

  function anotarASaida({ revogada }, calado) {
    if (revogada !== true) estado.erro = { motivo: 'sem_revogar', detalhes: 'revogada: false' };
    else if (!calado) mostrarToastDeSucesso(textoDaVoz('CFG-35.chatgptSaiu'));
  }

  async function sair({ calado = false } = {}) {
    if (estado.pedindo) return;
    estado.pedindo = true;
    estado.erro = null;
    desenharTudo();
    const resposta = await pedir(raiz.PedidoAoAnki.sairDoChatGPT());
    estado.pedindo = false;
    if (!saiu(resposta)) {
      estado.erro = doPedido(resposta);
      return desenharTudo();
    }
    anotarASaida(resposta.dados, calado);
    return ler();
  }

  function erroDeAgora() {
    return estado.erro || falhaDoLogin(estado.login);
  }

  function falhaDoLogin(login) {
    if (!login) return null;
    if (login.entrando || login.conectada) return null;
    const motivo = login.acabou || login.falha;
    return motivo ? { motivo, detalhes: [login.acabou, login.falha].filter(Boolean).join(' · ') } : null;
  }

  async function usarAChave(lugar) {
    if (estado.login?.acabou) await sair({ calado: true });
    document.getElementById(`${lugar.prefixo}-ia-campo`)?.focus();
  }

  function linhaDoPlano() {
    const ponto = elemento('span', 'cfg-ponto');
    ponto.dataset.estado = 'ok';
    ponto.setAttribute('aria-hidden', 'true');
    const gerenciar = elemento('a', 'veio-botao veio-botao--link', textoDaVoz('CFG-35.chatgptGerenciar'));
    Object.assign(gerenciar, { href: GERENCIAR_USO, target: '_blank', rel: 'noopener noreferrer' });
    return elemento('p', 'cfg-status ia-chatgpt-plano', ponto, textoDaVoz('CFG-35.chatgptUsando'), ' · ', gerenciar);
  }

  function coluna(lugar) {
    const no = elemento('section', 'ia-coluna ia-coluna--chatgpt');
    no.setAttribute('aria-labelledby', `${lugar.prefixo}-ia-chatgpt-titulo`);
    const faixa = elemento('div', 'ia-chatgpt-faixa');
    lugares.set(lugar, { coluna: no, faixa });
    desenhar(lugar);
    return no;
  }

  const faixa = lugar => lugares.get(lugar)?.faixa || elemento('div', 'ia-chatgpt-faixa');

  function desenharTudo() {
    for (const lugar of lugares.keys()) desenhar(lugar);
  }

  const ESTADO_DA_COLUNA = Object.freeze({ NO_PLANO: 'no_plano', ENTRANDO: 'entrando', SEM_PLANO: 'sem_plano' });

  function estadoDaColuna() {
    if (estado.login?.conectada) return ESTADO_DA_COLUNA.NO_PLANO;
    return entrando() ? ESTADO_DA_COLUNA.ENTRANDO : ESTADO_DA_COLUNA.SEM_PLANO;
  }

  function pecasNoPlano() {
    const pecas = [linhaDoPlano(), elemento('div', 'cfg-acoes', botao('contorno', textoDaVoz('CFG-35.chatgptSair'), sair))];
    return raiz.CartaoDaIA.temChave() ? pecas : [...pecas, elemento('p', 'cfg-nota', textoDaVoz('CFG-35.semChave'))];
  }

  function cancelarAEspera() {
    estado.cancelado = true;
    clearTimeout(releitura);
    desenharTudo();
  }

  function pecasEntrando() {
    const esperando = botao('secundario', textoDaVoz('CFG-35.chatgptEsperando'), entrar);
    esperando.setAttribute('aria-disabled', 'true');
    const cancelar = botao('fantasma', textoDaVoz('CFG-35.chaveCancelar'), cancelarAEspera);
    return [elemento('div', 'cfg-acoes', esperando, cancelar), elemento('p', 'cfg-nota', textoDaVoz('CFG-35.chatgptEsperandoNota'))];
  }

  function pecasSemPlano() {
    const continuar = botao('secundario', textoDaVoz('CFG-35.chatgptBotao'), entrar);
    if (estado.pedindo) continuar.setAttribute('aria-disabled', 'true');
    return [elemento('div', 'cfg-acoes', continuar)];
  }

  const PECAS_DO_ESTADO = {
    [ESTADO_DA_COLUNA.NO_PLANO]: pecasNoPlano,
    [ESTADO_DA_COLUNA.ENTRANDO]: pecasEntrando,
    [ESTADO_DA_COLUNA.SEM_PLANO]: pecasSemPlano,
  };

  function tituloDaColuna(lugar) {
    const titulo = elemento('h3', 'ia-coluna__titulo', textoDaVoz('CFG-35.chatgptTitulo'),
      elemento('span', 'veio-selo', textoDaVoz('CFG-35.chatgptSelo')));
    titulo.id = `${lugar.prefixo}-ia-chatgpt-titulo`;
    return titulo;
  }

  function desenhar(lugar) {
    const { coluna: no, faixa: daFaixa } = lugares.get(lugar);
    no.replaceChildren(
      tituloDaColuna(lugar),
      elemento('p', 'cfg-nota', textoDaVoz('CFG-35.chatgptCorpo')),
      ...PECAS_DO_ESTADO[estadoDaColuna()](),
      elemento('p', 'cfg-nota', textoDaVoz('CFG-35.chatgptNota')),
    );
    const erro = erroDeAgora();
    daFaixa.replaceChildren(...(erro ? [faixaDoErro(lugar, erro)] : []));
  }

  function faixaDoErro(lugar, { motivo, detalhes }) {
    const tentar = { rotulo: textoDaVoz('CFG-35.erroTentarDeNovo'), aoUsar: entrar };
    const aChave = { rotulo: textoDaVoz('CFG-35.erroChatgptUsarChave'), aoUsar: () => usarAChave(lugar) };
    const cada = {
      chatgpt_signed_out: ['CFG-46.acabou', aChave],
      chatgpt_access_denied: ['CFG-35.erroChatgptSemPlano', tentar],
      chatgpt_plan_not_granted: ['CFG-35.erroChatgptSemPlano', tentar],
      chatgpt_not_eligible: ['CFG-35.erroChatgptNaoServe', aChave],
      sem_conexao: ['CFG-35.erroChatgptSemConexao', tentar],
      antiga: ['CFG-35.erroChatgptAntiga', { rotulo: textoDaVoz('CFG-35.erroAtualizar'), aoUsar: () => raiz.CartaoDaIA.baixarConexao() }],
      sem_revogar: ['CFG-35.erroChatgptSemRevogar', { rotulo: textoDaVoz('CFG-35.chatgptGerenciar'),
        aoUsar: () => window.open(GERENCIAR_USO, '_blank', 'noopener,noreferrer') }],
    }[motivo] || ['CFG-35.erroChatgptFalhou', tentar];
    const aviso = montarAviso({
      abertura: textoDaVoz('CFG-35.erroChatgptEntrada'), texto: textoDaVoz(cada[0]), icone: 'alerta', acao: cada[1], detalhes, fechavel: false,
    });
    aviso.id = `${lugar.prefixo}-ia-chatgpt-erro`;
    if (motivo === 'sem_conexao') raiz.AbrirOAnki.montarSeJaConectou(aviso.querySelector('.veio-aviso__acoes'), BOTAO_DE_ABRIR);
    return aviso;
  }

  function botao(variante, rotulo, aoUsar) {
    const b = elemento('button', `veio-botao veio-botao--${variante}`, rotulo);
    b.type = 'button';
    b.addEventListener('click', () => { if (b.getAttribute('aria-disabled') !== 'true') aoUsar(); });
    return b;
  }

  function aoMudarASituacao(situacao) {
    const { LIGADA, CONECTANDO } = raiz.ConexaoAnki.SITUACAO;
    if (situacao === LIGADA) {
      if (estado.erro?.motivo === 'sem_conexao') estado.erro = null;
      ler();
    } else if (situacao !== CONECTANDO && estado.login) {
      estado.login = null;
      desenharTudo();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    raiz.ConexaoAnki.acompanhar(aoMudarASituacao);
    window.addEventListener('focus', () => { if (entrando()) ler(); });
    window.addEventListener('hashchange', () => {
      if (/^#(configuracoes|boas-vindas)\/ia\b/.test(location.hash) && raiz.ConexaoAnki.situacao() === raiz.ConexaoAnki.SITUACAO.LIGADA) ler();
    });
  });

  raiz.ColunaDoChatGPT = { coluna, faixa, linhaDoPlano, GERENCIAR_USO };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
