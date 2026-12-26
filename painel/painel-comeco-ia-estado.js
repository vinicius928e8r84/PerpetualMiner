'use strict';

(function (raiz) {
  const PRECOS = Object.freeze({ plus: 'US$ 20', creditoMinimo: 'US$ 5', conferidoEm: '2026-12-25' });
  const AUTORIZAR = 'https://auth.openai.com/api/accounts/authorize?';
  const RECUSA_SEM_MOTIVO = 'chatgpt_login_failed';
  const FALHAS_DO_LOGIN = Object.freeze(['chatgpt_plan_not_granted', 'chatgpt_access_denied', RECUSA_SEM_MOTIVO, 'chatgpt_not_eligible']);

  const ROTULOS = Object.freeze({
    continuar: 'COM-01.continuar', entrarDeNovo: 'COM-02.entrarDeNovo', usarChave: 'COM-02.usarChave',
    outraConta: 'COM-02.outraConta', seguirSem: 'COM-02.seguirSem', colarOutra: 'COM-02.colarOutra',
    abrirOpenAI: 'COM-02.abrirOpenAI', tentarDeNovo: 'COM-02.tentarDeNovo', baixar: 'COM-02.baixar',
    conectar: 'BRG-52.botao', verificarOrganizacao: 'CFG-35.erroVerificarOrganizacao',
  });

  const linha = (texto, ...botoes) => Object.freeze({ texto, botoes: Object.freeze(botoes) });
  const FALTOU_PERMITIR = linha('COM-02.faltouPermitir', 'entrarDeNovo');

  const LINHAS = Object.freeze({
    nao_terminou: linha('COM-02.naoTerminou', 'continuar'),
    chatgpt_plan_not_granted: FALTOU_PERMITIR,
    chatgpt_access_denied: FALTOU_PERMITIR,
    chatgpt_login_failed: Object.freeze({ ...linha('COM-02.naoEntrou', 'entrarDeNovo', 'usarChave'), destaque: 'COM-02.gratisOuGo' }),
    chatgpt_not_eligible: linha('COM-02.naoServe', 'outraConta', 'seguirSem'),
    chatgpt_signed_out: linha('COM-02.acabou', 'entrarDeNovo'),
    recusada: linha('COM-02.chaveRecusada', 'colarOutra'),
    sem_credito: linha('COM-02.semCredito', 'abrirOpenAI'),
    openai_fora_do_ar: linha('COM-02.semOpenAI', 'tentarDeNovo'),
    organizacao_nao_verificada: linha('CFG-35.erroOrganizacao', 'verificarOrganizacao'),
    sem_conexao: linha('COM-02.semAnki', 'tentarDeNovo'),
    antiga: linha('COM-02.conexaoAntiga', 'baixar'),
    a_parear: linha('BRG-52.chaveAParear', 'conectar'),
    nao_confirmada: linha('BRG-52.naoConfirmou', 'tentarDeNovo'),
    conexao_com_erro: linha('COM-02.conexaoComErro', 'tentarDeNovo'),
  });

  const linhaDoErro = erro => LINHAS[erro] || LINHAS.conexao_com_erro;

  const inicial = () => Object.freeze({ login: null, falhaDoPedido: null, tentou: false, desistiu: false });

  function motivoDoPedido({ motivo, codigo }) {
    const { MOTIVO } = raiz.ConversaComOAnki;
    if (motivo === MOTIVO.SEM_RESPOSTA) return codigo === 'sem_prova' ? 'nao_confirmada' : 'sem_conexao';
    if (motivo === MOTIVO.A_PAREAR) return 'a_parear';
    return motivo === MOTIVO.ANTIGA ? 'antiga' : 'conexao_com_erro';
  }

  const falhaDe = (desfecho, repetir) => Object.freeze({ erro: motivoDoPedido(desfecho), detalhes: desfecho.detalhes || '', repetir });
  const respostaForaDoFormato = repetir => Object.freeze({ erro: 'conexao_com_erro', detalhes: 'fora_do_formato', repetir });
  const temOLogin = dados => typeof dados?.conectada === 'boolean';

  function aposLer(estado, desfecho) {
    if (!desfecho.ok) return Object.freeze({ ...estado, falhaDoPedido: falhaDe(desfecho, 'ler') });
    if (!temOLogin(desfecho.dados)) return Object.freeze({ ...estado, falhaDoPedido: respostaForaDoFormato('ler') });
    const login = desfecho.dados;
    const desistiu = estado.desistiu && login.entrando === true;
    return Object.freeze({ login, falhaDoPedido: null, tentou: estado.tentou || login.entrando === true, desistiu });
  }

  function enderecoDoLogin(desfecho) {
    const url = desfecho.ok ? desfecho.dados?.url : null;
    return typeof url === 'string' && url.startsWith(AUTORIZAR) ? url : null;
  }

  function aposPedirEntrada(estado, desfecho) {
    if (enderecoDoLogin(desfecho)) {
      const login = Object.freeze({ conectada: false, falha: null, acabou: null, entrando: true });
      return Object.freeze({ login, falhaDoPedido: null, tentou: true, desistiu: false });
    }
    const falhaDoPedido = desfecho.ok ? respostaForaDoFormato('entrar') : falhaDe(desfecho, 'entrar');
    return Object.freeze({ ...estado, falhaDoPedido });
  }

  const aoDesistir = estado => Object.freeze({ ...estado, desistiu: true });

  const esperandoALogin = ({ login, desistiu }) => login.entrando === true && !desistiu;

  function erroDoLogin({ login, tentou }) {
    if (login.falha) return FALHAS_DO_LOGIN.includes(login.falha) ? login.falha : RECUSA_SEM_MOTIVO;
    if (login.acabou) return 'chatgpt_signed_out';
    return tentou ? 'nao_terminou' : null;
  }

  function retratoDoLogin(estado) {
    if (estado.login?.conectada) return { tela: 'conectada' };
    if (estado.falhaDoPedido) return { tela: 'erro', ...estado.falhaDoPedido };
    if (!estado.login) return { tela: 'lendo' };
    if (esperandoALogin(estado)) return { tela: 'esperando' };
    const erro = erroDoLogin(estado);
    if (!erro) return { tela: 'parada' };
    return { tela: 'erro', erro, detalhes: [estado.login.acabou, estado.login.falha].filter(Boolean).join(' · '), repetir: 'entrar' };
  }

  const devePerguntarDeNovo = ({ login }) => login?.entrando === true && !login.conectada;

  const ERRO_DA_CHAVE = Object.freeze({
    recusada: 'recusada', sem_credito: 'sem_credito', openai_fora_do_ar: 'openai_fora_do_ar',
    organizacao_nao_verificada: 'organizacao_nao_verificada', sem_conexao: 'sem_conexao', a_parear: 'a_parear', conexao_antiga: 'antiga',
  });

  const erroDaChave = ({ motivo, detalhes }) => ({ erro: ERRO_DA_CHAVE[motivo] || 'conexao_com_erro', detalhes: detalhes || '' });

  raiz.ComecoDaIAEstado = Object.freeze({
    PRECOS, ROTULOS, linhaDoErro, inicial, aposLer, aposPedirEntrada, aoDesistir, enderecoDoLogin, retratoDoLogin,
    devePerguntarDeNovo, erroDaChave,
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
