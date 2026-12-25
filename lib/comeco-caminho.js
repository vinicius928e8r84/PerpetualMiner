'use strict';

(function (raiz) {
  const CHAVE = 'pm_comeco';
  const CHAVE_DOS_9_PASSOS = 'pm_boas_vindas';
  const TRANCA = 'pm-comeco';
  const ID_DO_CARTAO_PRONTO = 'perpetualminer-cartao-pronto';
  const NOTAS = Object.freeze([1, 2, 3, 4]);

  const PASSO = Object.freeze({
    CARTAO_PRONTO: 'cartao-pronto',
    NIVEL: 'nivel',
    ANKI: 'anki',
    CONEXAO: 'conexao',
    CARTAO_NO_ANKI: 'cartao-no-anki',
    IA: 'ia',
    MEU_CARTAO: 'meu-cartao',
  });
  const SITUACAO = Object.freeze({ FEITO: 'feito', AGORA_NAO: 'agora-nao', FALTA: 'falta', ESPERANDO: 'esperando' });
  const LEMBRETE = Object.freeze({ NENHUM: 'nenhum', ANKI: 'anki', IA: 'ia' });

  const simNaoOuNaoSei = valor => (typeof valor === 'boolean' ? valor : null);

  function conexaoLigada(estado) {
    const respondeu = simNaoOuNaoSei(estado.conexaoRespondeu);
    return respondeu === true ? simNaoOuNaoSei(estado.conexaoPareada) : respondeu;
  }

  function iaLigada(estado) {
    const saidas = [estado.planoAtivo, estado.chaveConferida].map(simNaoOuNaoSei);
    if (saidas.includes(true)) return true;
    return [...saidas, simNaoOuNaoSei(estado.conexaoRespondeu)].includes(null) ? null : false;
  }

  const PASSOS = Object.freeze([
    { id: PASSO.CARTAO_PRONTO, depoisDe: [], adiavel: false, real: (estado, comeco) => comeco.nota !== null || simNaoOuNaoSei(estado.cartaoRespondido) },
    { id: PASSO.NIVEL, depoisDe: [], adiavel: true, real: estado => simNaoOuNaoSei(estado.nivelEscolhido) },
    { id: PASSO.ANKI, depoisDe: [], adiavel: true, real: estado => simNaoOuNaoSei(estado.conexaoRespondeu),
      caiu: estado => estado.conexaoRespondeu === false },
    { id: PASSO.CONEXAO, depoisDe: [PASSO.ANKI], adiavel: true, real: conexaoLigada,
      caiu: estado => estado.conexaoRespondeu === true && estado.conexaoPareada === false },
    { id: PASSO.CARTAO_NO_ANKI, depoisDe: [PASSO.CONEXAO], adiavel: false, real: estado => simNaoOuNaoSei(estado.cartaoNoAnki) },
    { id: PASSO.IA, depoisDe: [PASSO.CONEXAO], adiavel: true, real: iaLigada,
      caiu: estado => iaLigada(estado) === false },
    { id: PASSO.MEU_CARTAO, depoisDe: [PASSO.CARTAO_NO_ANKI, PASSO.IA], adiavel: false, real: estado => simNaoOuNaoSei(estado.primeiroCartaoDaPessoa) },
  ]);

  const ORDEM = Object.freeze(PASSOS.map(passo => passo.id));
  const ADIAVEIS = Object.freeze(PASSOS.filter(passo => passo.adiavel).map(passo => passo.id));
  const ADIAVEIS_TRAZIDOS_DOS_9_PASSOS = Object.freeze([PASSO.NIVEL, PASSO.IA]);

  const objeto = valor => (valor && typeof valor === 'object' ? valor : {});
  const lista = valor => (Array.isArray(valor) ? valor : []);
  const soDe = (validos, valor) => [...new Set(lista(valor))].filter(item => validos.includes(item));

  function normalizar(gravado) {
    const { nota, vistos, agoraNao, jaFeitos, lembreteOculto, jaUsava } = objeto(gravado);
    return {
      nota: NOTAS.includes(nota) ? nota : null,
      vistos: soDe(ORDEM, vistos),
      agoraNao: soDe(ADIAVEIS, agoraNao),
      jaFeitos: soDe(ORDEM, jaFeitos),
      lembreteOculto: lembreteOculto === true,
      jaUsava: jaUsava === true,
    };
  }

  const comecou = comeco => comeco.nota !== null || comeco.vistos.length > 0 || comeco.agoraNao.length > 0;

  function jaUsa(comeco, guardado) {
    if (comeco.jaUsava) return true;
    if (comecou(comeco)) return false;
    const antigo = objeto(guardado[CHAVE_DOS_9_PASSOS]);
    return antigo.concluida === true
      || antigo.primeiroEnvio?.chegou === true
      || lista(guardado.frases).some(frase => Boolean(frase) && raiz.FiltroDasFrases.foiEnviadaAoAnki(frase));
  }

  function adiados(comeco, guardado) {
    const antigos = soDe(ADIAVEIS_TRAZIDOS_DOS_9_PASSOS, objeto(guardado[CHAVE_DOS_9_PASSOS]).agoraNao);
    return new Set([...comeco.agoraNao, ...antigos]);
  }

  function situacoes(estado, comeco, guardado) {
    const deixados = adiados(comeco, guardado);
    const situacao = {};
    for (const passo of PASSOS) {
      const real = passo.real(estado, comeco);
      if (real === true || comeco.jaFeitos.includes(passo.id)) situacao[passo.id] = SITUACAO.FEITO;
      else if (deixados.has(passo.id) || passo.depoisDe.some(antes => situacao[antes] === SITUACAO.AGORA_NAO)) situacao[passo.id] = SITUACAO.AGORA_NAO;
      else situacao[passo.id] = real === false ? SITUACAO.FALTA : SITUACAO.ESPERANDO;
    }
    return situacao;
  }

  const LIGACOES_DO_LEMBRETE = Object.freeze([
    { passo: PASSO.CONEXAO, lembrete: LEMBRETE.ANKI, ligada: conexaoLigada },
    { passo: PASSO.IA, lembrete: LEMBRETE.IA, ligada: iaLigada },
  ]);

  const mexeuNos9Passos = antigo => lista(antigo.agoraNao).length > 0 || Boolean(antigo.primeiroEnvio);

  function lembreteCalado(comeco, guardado) {
    const antigo = objeto(guardado[CHAVE_DOS_9_PASSOS]);
    const nuncaChegouAoComeco = !comecou(comeco) && !mexeuNos9Passos(antigo);
    const ocultado = [comeco, antigo].some(origem => origem.lembreteOculto === true);
    return nuncaChegouAoComeco || ocultado;
  }

  function lembreteQueCabe(estado, comeco, guardado, passos) {
    const falta = LIGACOES_DO_LEMBRETE.find(({ passo }) => passos[passo] !== SITUACAO.FEITO);
    if (!falta || lembreteCalado(comeco, guardado)) return LEMBRETE.NENHUM;
    return falta.ligada(estado) === false ? falta.lembrete : LEMBRETE.NENHUM;
  }

  function anteriorEntreOsVistos(passo, comeco) {
    const antes = ORDEM.slice(0, Math.max(ORDEM.indexOf(passo), 0));
    return antes.filter(id => comeco.vistos.includes(id)).at(-1) || null;
  }

  const passoAnterior = (passo, guardado) => anteriorEntreOsVistos(passo, normalizar(guardado[CHAVE]));

  function decidir(estado, guardado) {
    const comeco = normalizar(guardado[CHAVE]);
    const passos = situacoes(estado, comeco, guardado);
    if (jaUsa(comeco, guardado)) {
      return { mostrar: false, passos, abrirEm: null, esperando: false, anterior: null, caidos: [], lembrete: LEMBRETE.NENHUM };
    }
    const proximo = ORDEM.find(id => passos[id] === SITUACAO.FALTA || passos[id] === SITUACAO.ESPERANDO);
    const esperando = passos[proximo] === SITUACAO.ESPERANDO;
    const abrirEm = proximo && !esperando ? proximo : null;
    return {
      mostrar: true,
      passos,
      abrirEm,
      esperando,
      anterior: anteriorEntreOsVistos(abrirEm, comeco),
      caidos: PASSOS.filter(passo => comeco.jaFeitos.includes(passo.id) && passo.caiu?.(estado)).map(passo => passo.id),
      lembrete: lembreteQueCabe(estado, comeco, guardado, passos),
    };
  }

  function entregaDoCartaoPronto(estado, guardado) {
    const { mostrar, passos } = decidir(estado, guardado);
    const cabe = mostrar && conexaoLigada(estado) === true && passos[PASSO.CARTAO_NO_ANKI] !== SITUACAO.FEITO;
    return cabe ? { id: ID_DO_CARTAO_PRONTO } : null;
  }

  const acrescentar = (itens, novos) => [...new Set([...itens, ...novos])];

  function registrado(comeco, estado) {
    const feitos = PASSOS.filter(passo => passo.real(estado, comeco) === true).map(passo => passo.id);
    return { ...comeco, jaFeitos: acrescentar(comeco.jaFeitos, feitos) };
  }

  function criar({ armazenamento = chrome.storage.local, tranca = (nome, fazer) => navigator.locks.request(nome, fazer) } = {}) {
    const ler = () => armazenamento.get({ [CHAVE]: null, [CHAVE_DOS_9_PASSOS]: null, frases: [] });

    function mudar(mudanca) {
      return tranca(TRANCA, async () => {
        const guardado = await ler();
        const antes = normalizar(guardado[CHAVE]);
        const depois = normalizar({ ...mudanca(antes), jaUsava: jaUsa(antes, guardado) });
        if (JSON.stringify(depois) !== JSON.stringify(antes)) await armazenamento.set({ [CHAVE]: depois });
      });
    }

    return Object.freeze({
      ler,
      registrar: estado => mudar(comeco => registrado(comeco, estado)),
      darNota: nota => mudar(comeco => (NOTAS.includes(nota) ? { ...comeco, nota } : comeco)),
      ver: passo => mudar(comeco => ({ ...comeco, vistos: acrescentar(comeco.vistos, [passo]) })),
      agoraNao: passo => mudar(comeco => ({ ...comeco, agoraNao: acrescentar(comeco.agoraNao, [passo]) })),
      ocultarLembrete: () => mudar(comeco => ({ ...comeco, lembreteOculto: true })),
    });
  }

  raiz.ComecoCaminho = Object.freeze({
    CHAVE,
    ID_DO_CARTAO_PRONTO,
    PASSO,
    SITUACAO,
    LEMBRETE,
    decidir,
    passoAnterior,
    entregaDoCartaoPronto,
    criar,
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
