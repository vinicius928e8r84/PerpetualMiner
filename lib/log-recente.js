'use strict';

(function (raiz) {
  const LIMITE_DE_ERROS = 20;
  const LIMITE_DA_TRILHA = 30;
  const LIMITE_DA_MENSAGEM = 300;
  const JUNTA_DOS_PASSOS_MS = 1000;
  const TETO_DE_VEZES = 9999;
  const TETO_DA_LINHA = 10000000;
  const CHAVES = Object.freeze({ erros: 'pm_log_erros', trilha: 'pm_log_trilha' });
  const CONTEXTOS = Object.freeze(['service-worker', 'painel', 'popup', 'pagina', 'foto']);
  const TIPOS = Object.freeze(['tela', 'mensagem', 'acao']);

  const FORMAS = Object.freeze({
    id: /^e-[0-9a-f]{4}$/,
    nome: /^[A-Za-z][A-Za-z0-9]{0,39}$/,
    arquivo: /^[\w.-]+(?:\/[\w.-]+){0,4}$/,
    codigo: /^[\w/ .-]{1,60}$/,
  });
  const QUADRO_DA_EXTENSAO = /chrome-extension:\/\/([a-p]{32})\/([^\s:()?#]+)(?:[?#][^\s:()]*)?:(\d+):\d+/g;

  const comForma = (forma, valor) => (typeof valor === 'string' && forma.test(valor) ? valor : null);
  const dentroDe = (lista, valor) => (lista.includes(valor) ? valor : null);
  const inteiro = (valor, teto) => (Number.isFinite(valor) ? Math.min(teto, Math.max(0, Math.trunc(valor))) : null);

  const dadosDe = bruto => (bruto && typeof bruto === 'object' ? bruto : {});
  const contarVezes = valor => Math.max(1, inteiro(valor ?? 1, TETO_DE_VEZES) || 1);
  const recortar = valor => (typeof valor === 'string' ? valor.slice(0, LIMITE_DA_MENSAGEM) : '');

  function limparErro(bruto) {
    const dados = dadosDe(bruto);
    const contexto = dentroDe(CONTEXTOS, dados.contexto);
    const quando = inteiro(dados.quando, Number.MAX_SAFE_INTEGER);
    if (!contexto || quando === null) return null;
    return {
      contexto,
      nome: comForma(FORMAS.nome, dados.nome) || 'Error',
      arquivo: comForma(FORMAS.arquivo, dados.arquivo),
      linha: inteiro(dados.linha, TETO_DA_LINHA),
      mensagem: recortar(dados.mensagem),
      vezes: contarVezes(dados.vezes),
      quando,
    };
  }

  function limparPasso(bruto) {
    const dados = dadosDe(bruto);
    const tipo = dentroDe(TIPOS, dados.tipo);
    const codigo = comForma(FORMAS.codigo, dados.codigo);
    const quando = inteiro(dados.quando, Number.MAX_SAFE_INTEGER);
    const completo = [tipo, codigo, quando].every(parte => parte !== null);
    return completo ? { tipo, codigo, quando } : null;
  }

  const chaveDoErro = ({ contexto, nome, arquivo, linha }) => [contexto, nome, arquivo, linha].join('|');

  function resumoDe(texto) {
    let resumo = 0x811c9dc5;
    for (const letra of texto) resumo = Math.imul(resumo ^ letra.codePointAt(0), 0x01000193) >>> 0;
    return resumo;
  }

  function idLivre(chave, usados) {
    for (let tentativa = 0; ; tentativa += 1) {
      const id = `e-${(resumoDe(`${chave}#${tentativa}`) & 0xffff).toString(16).padStart(4, '0')}`;
      if (!usados.has(id)) return id;
    }
  }

  function somarErro(anel, bruto) {
    const erro = limparErro(bruto);
    if (!erro) return anel;
    const chave = chaveDoErro(erro);
    const antigo = anel.find(item => chaveDoErro(item) === chave);
    const resto = anel.filter(item => item !== antigo);
    const id = antigo?.id || idLivre(chave, new Set(resto.map(item => item.id)));
    return [...resto, { id, ...erro, vezes: Math.min(TETO_DE_VEZES, erro.vezes + (antigo?.vezes || 0)) }].slice(-LIMITE_DE_ERROS);
  }

  function somarPasso(trilha, bruto) {
    const passo = limparPasso(bruto);
    if (!passo) return trilha;
    const ultimo = trilha.at(-1);
    const repetido = ultimo && ultimo.tipo === passo.tipo && ultimo.codigo === passo.codigo
      && passo.quando >= ultimo.quando && passo.quando - ultimo.quando < JUNTA_DOS_PASSOS_MS;
    if (repetido) return [...trilha.slice(0, -1), passo];
    return [...trilha, passo].sort((a, b) => a.quando - b.quando).slice(-LIMITE_DA_TRILHA);
  }

  const listaDe = valor => (Array.isArray(valor) ? valor : []);

  function lerAnel(gravado) {
    return listaDe(gravado).reduce((anel, item) => {
      const erro = limparErro(item);
      const id = comForma(FORMAS.id, item?.id);
      return erro && id ? [...anel, { id, ...erro }] : anel;
    }, []).slice(-LIMITE_DE_ERROS);
  }

  function lerTrilha(gravado) {
    return listaDe(gravado).map(limparPasso).filter(Boolean).slice(-LIMITE_DA_TRILHA);
  }

  function aplicar({ erros, trilha }, lote) {
    return {
      erros: listaDe(lote?.erros).slice(-LIMITE_DE_ERROS).reduce(somarErro, erros),
      trilha: listaDe(lote?.trilha).slice(-LIMITE_DA_TRILHA).reduce(somarPasso, trilha),
    };
  }

  function quadroDoPacote(texto, idDaExtensao) {
    for (const [, id, arquivo, linha] of String(texto || '').matchAll(QUADRO_DA_EXTENSAO)) {
      if (id === idDaExtensao) return { arquivo, linha: Number(linha) };
    }
    return null;
  }

  const causaDe = evento => (evento.type === 'unhandledrejection' ? evento.reason : evento.error);
  const ehTexto = valor => typeof valor === 'string';
  const nomeDaCausa = causa => (ehTexto(causa?.name) ? causa.name : 'Error');
  const mensagemDe = (causa, evento) => [causa?.message, causa, evento.message].find(ehTexto) ?? '';

  function quadroDoEvento(evento, causa, idDaExtensao) {
    const endereco = evento.filename ? `${evento.filename}:${evento.lineno}:${evento.colno}` : '';
    return quadroDoPacote(causa?.stack, idDaExtensao) || quadroDoPacote(endereco, idDaExtensao);
  }

  function doEvento(evento, { contexto, idDaExtensao, soDaExtensao, agora }) {
    const causa = causaDe(evento);
    const quadro = quadroDoEvento(evento, causa, idDaExtensao);
    if (soDaExtensao && !quadro) return null;
    const { arquivo = null, linha = null } = quadro ?? {};
    return { contexto, nome: nomeDaCausa(causa), arquivo, linha, mensagem: mensagemDe(causa, evento), quando: agora };
  }

  raiz.LogRecente = Object.freeze({
    LIMITE_DE_ERROS, LIMITE_DA_TRILHA, LIMITE_DA_MENSAGEM, JUNTA_DOS_PASSOS_MS, CHAVES, CONTEXTOS, TIPOS,
    somarErro, somarPasso, lerAnel, lerTrilha, aplicar, doEvento,
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
