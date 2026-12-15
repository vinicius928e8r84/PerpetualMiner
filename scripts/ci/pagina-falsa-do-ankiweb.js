'use strict';

// A página do AnkiWeb de mentira que test_publicar_no_ankiweb.js entrega a enviarAoAnkiWeb no lugar do navegador.
const USUARIO = 'dona@exemplo.com';
const SENHA = 'senha-secreta-de-mentira';

function localizadorFalso(registro, nome, { semArquivo = false, quantos = 1, valor = '', texto = '' } = {}) {
  const este = {
    first: () => este,
    last: () => este,
    filter: () => este,
    or: outro => (quantos ? este : outro),
    async fill(preenchido) { registro.preenchidos.push([nome, preenchido]); },
    async click() { registro.cliques.push(nome); },
    async count() { return quantos; },
    async inputValue() { return valor; },
    async innerText() { return texto; },
    async waitFor() { if (semArquivo) throw new Error(`Timeout ao esperar o arquivo com ${SENHA}`); },
    async setInputFiles(caminho) { registro.arquivos.push(caminho); },
    async screenshot(opcoes) { registro.telas.push(opcoes); },
  };
  return este;
}

const RESPOSTA_DO_SAVE = { url: 'https://ankiweb.net/svc/shared/upload-addon', metodo: 'POST', status: 200 };
const PAGINA_DEPOIS_DO_SAVE = 'https://ankiweb.net/shared/info/1108882947?cb=123';

function localizadorDoCampo(rotulo, localizador, campos) {
  const achado = Object.entries(campos).find(([chave]) => rotulo.test(chave));
  return localizador(`rotulo:${rotulo}`, { quantos: achado ? 1 : 0, valor: achado ? achado[1] : '' });
}

function localizadorDaTela(seletor, localizador, { campos }) {
  if (seletor === 'form textarea') return localizador('textarea:Description', { quantos: 'textarea' in campos ? 1 : 0, valor: campos.textarea });
  return localizador(seletor);
}

function botaoDaTela(registro, localizador, { name, exact }) {
  const botao = localizador(`botao:${name}`);
  if (name !== 'Save') return botao;
  return { ...botao, async click() { registro.cliques.push(`botao:${name}${exact ? ':exato' : ''}`); registro.clicouNoSave = true; } };
}

function enderecoAtual(registro, { enderecoDepoisDoSave }) {
  return registro.clicouNoSave ? enderecoDepoisDoSave : 'https://ankiweb.net/';
}

async function esperarOEndereco(registro, opcoes, predicado, espera) {
  if (registro.clicouNoSave) registro.esperaPelaPagina = espera && espera.timeout;
  if (opcoes.loginRecusado) throw new Error(`Timeout com ${USUARIO}`);
  if (!predicado(enderecoAtual(registro, opcoes))) throw new Error(`Timeout com ${SENHA}`);
}

function esperarARespostaDoSave(registro, { respostas, fechado }, predicado, espera) {
  registro.esperaPelaResposta = espera && espera.timeout;
  return new Promise((resolver, rejeitar) => setTimeout(() => {
    const achada = registro.clicouNoSave && respostas.map(r => ({ url: () => r.url, status: () => r.status, request: () => ({ method: () => r.metodo }), text: async () => (typeof r.texto === 'function' ? r.texto() : r.texto || '') })).find(predicado);
    if (!achada) return rejeitar(new Error(`Timeout esperando a resposta com ${SENHA}`));
    registro.respostaEntregueComNavegadorAberto = !fechado.sim;
    registro.respostaConsumida = true;
    return resolver(achada);
  }, 20));
}

function paginaFalsa(registro, opcoes) {
  const localizador = (nome, extra) => localizadorFalso(registro, nome, { semArquivo: opcoes.semArquivo, ...extra });
  return {
    async goto(url) { registro.goto.push(url); },
    getByPlaceholder: nome => localizador(`placeholder:${nome}`),
    getByRole: (_papel, argumentos) => botaoDaTela(registro, localizador, argumentos),
    getByLabel: rotulo => localizadorDoCampo(rotulo, localizador, opcoes.campos),
    locator: seletor => localizadorDaTela(seletor, localizador, opcoes),
    url: () => enderecoAtual(registro, opcoes),
    waitForResponse: (predicado, espera) => esperarARespostaDoSave(registro, opcoes, predicado, espera),
    async screenshot(captura) {
      if (opcoes.telaDepoisFalha) throw new Error(`o print falhou com ${SENHA}`);
      registro.telasDepois.push(captura);
    },
    waitForURL: (predicado, espera) => esperarOEndereco(registro, opcoes, predicado, espera),
    async waitForLoadState() {},
  };
}

function umaPagina({ campos = { textarea: '' }, semArquivo = false, loginRecusado = false, respostas = [RESPOSTA_DO_SAVE], enderecoDepoisDoSave = PAGINA_DEPOIS_DO_SAVE, telaDepoisFalha = false } = {}) {
  const registro = { goto: [], preenchidos: [], arquivos: [], cliques: [], telas: [], telasDepois: [], clicouNoSave: false, respostaConsumida: false, respostaEntregueComNavegadorAberto: null };
  const fechado = { sim: false };
  const pagina = paginaFalsa(registro, { campos, semArquivo, loginRecusado, respostas, enderecoDepoisDoSave, fechado, telaDepoisFalha });
  const lancar = async () => ({ newContext: async () => ({ newPage: async () => pagina }), close: async () => { fechado.sim = true; } });
  return { registro, lancar, fechado };
}

module.exports = { USUARIO, SENHA, RESPOSTA_DO_SAVE, umaPagina };
