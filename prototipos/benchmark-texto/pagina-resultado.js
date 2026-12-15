'use strict';

(() => {
  const { D, NOME_DO_IDIOMA, configuracaoDe, fraseDe, el, nomeDaConfiguracao, dolar, porcento } = window.Pagina;
  const DITO = { ganhou: 'ganhou', empatou: 'empatou', perdeu: 'perdeu' };
  const NOME_DO_JUIZ = Object.fromEntries(D.juizes.map(juiz => [juiz.id, juiz.nome]));
  const NOME_DE_QUEM = { ...NOME_DO_JUIZ, dono: 'Você (os votos já dados)' };
  const DA_REGUA = D.juizes_da_regua;
  const CONTROLE = 'controle';

  function resultadoDoDono(linha) {
    return linha.erro_do_candidato ? 'perdeu' : linha.resultado;
  }

  function naoPerdeu(resultado) {
    return resultado !== 'perdeu';
  }

  function vereditoDe(juiz, linha) {
    return D.vereditos_dos_juizes[linha.par]?.[juiz];
  }

  function contaComOJuiz(juiz, linhas) {
    const comuns = linhas.filter(linha => vereditoDe(juiz.id, linha));
    const igual = medida => comuns.filter(linha => medida(resultadoDoDono(linha)) === medida(vereditoDe(juiz.id, linha).resultado)).length;
    return { juiz: juiz.id, pares: comuns.length, mesmo_resultado: igual(resultado => resultado), mesmo_lado_da_regua: igual(naoPerdeu) };
  }

  function contasComOsJuizes(linhas) {
    return D.juizes.map(juiz => contaComOJuiz(juiz, linhas));
  }

  function tabela(colunas, linhas) {
    return el('table', {}, [
      el('thead', {}, el('tr', {}, colunas.map(nome => el('th', {}, nome)))),
      el('tbody', {}, linhas.map(celulas => el('tr', {}, celulas.map(celula => el('td', {}, celula))))),
    ]);
  }

  function deTantos(quantos, total) {
    return total ? `${quantos} de ${total} (${porcento(quantos / total)})` : '—';
  }

  function voceEOsJuizes(linhas) {
    const contas = contasComOsJuizes(linhas);
    const no = el('div', { className: 'resultado' }, [
      el('h3', {}, 'Você e os juízes'),
      el('p', {}, `Nos ${linhas.length} pares que você julgou (os ${D.ja_votados.length} de antes contam), quantas vezes cada juiz disse o mesmo que você. "Mesmo lado da régua" junta ganhou e empatou: é o que a régua conta (o finalista perdeu ou não perdeu). Erro grave marcado no finalista conta como perdeu.`),
      tabela(['Juiz', 'Pares que os dois julgaram', 'Mesmo resultado', 'Mesmo lado da régua'], contas.map(conta => [NOME_DO_JUIZ[conta.juiz], String(conta.pares), deTantos(conta.mesmo_resultado, conta.pares), deTantos(conta.mesmo_lado_da_regua, conta.pares)])),
    ]);
    no.dataset.quadro = 'voce-e-os-juizes';
    return no;
  }

  function ditoDoJuiz(juiz, linha) {
    const visto = vereditoDe(juiz.id, linha);
    if (!visto) return `${juiz.nome}: não julgou este par`;
    const erro = visto.erro ? `, erro de ${visto.erro}` : '';
    return `${juiz.nome}: ${DITO[visto.resultado] ?? visto.resultado}${erro}. ${visto.motivo ?? ''}`;
  }

  function quemEraOCandidato(linha) {
    return linha.tipo === CONTROLE ? 'controle (gpt-4o contra ele mesmo)' : nomeDaConfiguracao(linha.config);
  }

  function linhaDoPar(linha) {
    const seu = `você: ${DITO[resultadoDoDono(linha)]}${linha.erro_do_candidato ? ', com erro grave' : ''}`;
    const no = el('li', {}, [
      el('b', {}, `${linha.frase} (${fraseDe[linha.frase].termo}) · ${quemEraOCandidato(linha)}, no lado ${linha.candidato} · ${seu}`),
      el('ul', {}, D.juizes.map(juiz => el('li', {}, ditoDoJuiz(juiz, linha)))),
    ]);
    no.dataset.parJulgado = linha.par;
    return no;
  }

  function parAPar(linhas) {
    return el('div', { className: 'resultado' }, [
      el('h3', {}, 'Par a par: o que era cada lado e o que cada juiz disse'),
      el('p', {}, '"Ganhou", "empatou" e "perdeu" falam sempre do finalista contra o Cartão de hoje.'),
      el('ul', {}, linhas.map(linhaDoPar)),
    ]);
  }

  function custoNoIdioma(config, idioma) {
    return configuracaoDe[config]?.medido[idioma]?.pago_usd ?? Infinity;
  }

  function vezesMaisBarato(config, idioma) {
    const medido = configuracaoDe[config]?.medido[idioma];
    const hoje = D.configuracoes.find(linha => linha.base).medido[idioma];
    if (!medido || !hoje) return '—';
    return `${dolar(medido.pago_usd * 100, 4)} (${dolar(hoje.pago_usd / medido.pago_usd, 0)}×)`;
  }

  function celulaDoPlacar(placar) {
    if (!placar || placar.nao_perdeu == null) return '—';
    const [baixo, alto] = placar.intervalo;
    const soNumaOrdem = placar.numa_ordem_so;
    return `${porcento(placar.nao_perdeu)} [${porcento(baixo)}–${porcento(alto)}] de ${placar.pares} · graves ${placar.erros_graves} (hoje ${placar.erros_graves_da_base}) · numa ordem só ${soNumaOrdem.candidato} (hoje ${soNumaOrdem.base})`;
  }

  function ditoDaRegua(placares, campo) {
    const passou = DA_REGUA.filter(juiz => placares[juiz]?.[campo]).length;
    if (passou === DA_REGUA.length) return 'passou';
    return passou ? `passou só em ${passou} de ${DA_REGUA.length}` : 'não passou';
  }

  function ditoContraOControle(placares) {
    const abaixo = DA_REGUA.filter(juiz => placares[juiz]?.abaixo_do_controle).length;
    return abaixo ? `abaixo do controle em ${abaixo} de ${DA_REGUA.length}` : 'no páreo do controle';
  }

  function linhaDaRegua(config, idioma) {
    const placares = D.regua_dos_juizes[idioma][config];
    const eControle = config === CONTROLE;
    const nome = eControle ? 'Controle: gpt-4o contra ele mesmo' : nomeDaConfiguracao(config);
    const fim = eControle ? ['—', '—', '—', '—'] : [vezesMaisBarato(config, idioma), ditoDaRegua(placares, 'passou'), ditoDaRegua(placares, 'passou_pela_letra'), ditoContraOControle(placares)];
    return [nome, ...DA_REGUA.map(juiz => celulaDoPlacar(placares[juiz])), ...fim];
  }

  function configuracoesDaRegua(idioma) {
    const todas = Object.keys(D.regua_dos_juizes[idioma]);
    const finalistas = todas.filter(config => config !== CONTROLE).sort((um, outro) => custoNoIdioma(um, idioma) - custoNoIdioma(outro, idioma));
    return [...finalistas, ...todas.filter(config => config === CONTROLE)];
  }

  function reguaDoIdioma(idioma) {
    const colunas = ['Finalista', ...DA_REGUA.map(juiz => `${NOME_DO_JUIZ[juiz]}: não perdeu · erros graves`), 'US$ por 100 Cartões', `Régua (${porcento(D.limite_para_passar)} e não mais erros graves que o de hoje)`, 'Pela letra antiga (nenhum erro grave)', 'Contra o controle'];
    const no = el('div', {}, [el('h2', {}, `${NOME_DO_IDIOMA[idioma]}: a régua pelos juízes IA, do mais barato ao mais caro`), tabela(colunas, configuracoesDaRegua(idioma).map(config => linhaDaRegua(config, idioma)))]);
    no.dataset.regua = idioma;
    return no;
  }

  function linhaDaConcordancia(dupla) {
    const kappa = dupla.kappa_da_regua == null ? '—' : dolar(dupla.kappa_da_regua, 2);
    return [`${NOME_DE_QUEM[dupla.um]} × ${NOME_DE_QUEM[dupla.outro]}`, String(dupla.pares), deTantos(dupla.mesmo_resultado, dupla.pares), deTantos(dupla.mesmo_lado_da_regua, dupla.pares), kappa];
  }

  function firmezaDe(juiz) {
    const firmeza = juiz.firmeza_dos_lados;
    return `${juiz.nome}: mesmo resultado nas duas ordens em ${firmeza.mesmo_resultado} de ${firmeza.pares} pares; votou pela posição em ${firmeza.votou_no_mesmo_lado}.`;
  }

  function osJuizesEntreSi() {
    return [
      el('h2', {}, 'Os juízes entre si'),
      el('p', { className: 'nota' }, `Sobre os ${D.pares.length} pares que os juízes IA julgaram, cada par perguntado duas vezes com os lados trocados. O juiz forte só julgou as Frases da amostra dele, por isso tem menos pares em comum. Kappa mede a concordância acima do acaso: 0 é acaso, 1 é igual.`),
      tabela(['Dupla', 'Pares em comum', 'Mesmo resultado', 'Mesmo lado da régua', 'Kappa'], D.concordancia.filter(dupla => dupla.pares).map(linhaDaConcordancia)),
      el('p', { className: 'nota' }, D.juizes.map(firmezaDe).join(' ')),
    ];
  }

  function comoLerARegua() {
    return el('p', { className: 'nota' }, `Régua da #1041 sobre os juízes IA (${DA_REGUA.map(juiz => NOME_DO_JUIZ[juiz]).join(' e ')}), que julgaram ${D.pares.length} pares pela assinatura, sem gastar crédito de API: passa quem empata ou ganha em pelo menos ${porcento(D.limite_para_passar)} dos pares e não tem mais erros graves que o Cartão de hoje nos mesmos pares, nos dois juízes (régua decidida em 15/12; a letra antiga da #1041, "nenhum erro grave", fica na coluna ao lado). Entre colchetes, o intervalo de 95%. "Graves" são os erros de idioma ou de sentido que o juiz apontou nas duas ordens; "hoje" é a mesma conta no Cartão do gpt-4o, nos mesmos pares. "Numa ordem só" são os erros que o juiz apontou só numa das duas perguntas: não entram na régua e ficam contados à parte. "No páreo do controle" quer dizer que o limite de cima do intervalo chega ao que o gpt-4o faz contra ele mesmo.`);
  }

  function quadros(linhas) {
    const seus = linhas.length ? [voceEOsJuizes(linhas), parAPar(linhas)] : [];
    return [...seus, comoLerARegua(), ...Object.keys(D.regua_dos_juizes).map(reguaDoIdioma), ...osJuizesEntreSi()];
  }

  window.Pagina.resultado = { quadros, contasComOsJuizes };
})();
