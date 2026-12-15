'use strict';

(() => {
  const { D, NOME_DO_IDIOMA, configuracaoDe, fraseDe, el, trocar, soOQueSeEstuda, textoDoCartao, nomeDaConfiguracao, dolar, porcento, cabecalhoDaFrase } = window.Pagina;
  const secao = document.getElementById('julgar');
  const GUARDADO_EM = `benchmark-texto/${D.assinatura}`;
  const IDIOMAS = Object.keys(D.finalistas);
  const LADOS = ['esquerdo', 'direito'];
  const BOTOES = [['esquerdo', '← Esquerdo melhor'], ['iguais', '↓ Iguais'], ['direito', 'Direito melhor →']];
  const TECLAS = { ArrowLeft: 'esquerdo', ArrowDown: 'iguais', ArrowRight: 'direito' };
  const DITO = { ganhou: 'o barato ganhou', empatou: 'empate', perdeu: 'o barato perdeu' };
  const estado = lerOEstado();

  function estadoNovo() {
    return { votos: {}, vez: Object.fromEntries(IDIOMAS.map(idioma => [idioma, 0])), aberto: null, revendo: false };
  }

  function lerOEstado() {
    try {
      return { ...estadoNovo(), ...JSON.parse(localStorage.getItem(GUARDADO_EM)) };
    } catch {
      return estadoNovo();
    }
  }

  function guardar() {
    try {
      localStorage.setItem(GUARDADO_EM, JSON.stringify(estado));
    } catch {
      secao.dataset.semGuarda = 'sim';
    }
  }

  function comPares(idioma) {
    const configs = new Set(D.pares.filter(par => par.tipo === 'finalista' && par.idioma === idioma).map(par => par.config));
    return D.finalistas[idioma].filter(config => configs.has(config));
  }

  function finalistaDaVez(idioma) {
    return comPares(idioma)[estado.vez[idioma]];
  }

  function entraNaFila(par) {
    return par.tipo === 'controle' || par.config === finalistaDaVez(par.idioma);
  }

  function fila() {
    return D.pares.filter(entraNaFila).sort((um, outro) => um.ordem - outro.ordem);
  }

  function votoDe(par) {
    return estado.votos[par.id] ?? { voto: null, erro_esquerdo: false, erro_direito: false };
  }

  function julgado(par) {
    return votoDe(par).voto != null;
  }

  function parAberto() {
    const pares = fila();
    const escolhido = pares.find(par => par.id === estado.aberto);
    return escolhido ?? pares.find(par => !julgado(par));
  }

  function anotar(par, mudanca) {
    estado.votos[par.id] = { ...votoDe(par), ...mudanca };
    guardar();
  }

  function votar(par, voto) {
    anotar(par, { voto });
    estado.aberto = null;
    estado.revendo = false;
    guardar();
    desenhar();
  }

  function andar(passo) {
    const pares = fila();
    const proximo = pares[pares.indexOf(parAberto()) + passo];
    if (!proximo) return;
    estado.aberto = proximo.id;
    desenhar();
  }

  function caixaDeErro(par, lado) {
    const caixa = el('input', { type: 'checkbox', checked: votoDe(par)[`erro_${lado}`] });
    caixa.addEventListener('change', () => anotar(par, { [`erro_${lado}`]: caixa.checked }));
    return el('label', {}, [caixa, ' Erro grave: ensina errado (sentido errado do Termo ou erro de idioma)']);
  }

  function ladoDoPar(par, lado) {
    return el('div', { className: 'cartao' }, [
      el('h3', {}, lado),
      textoDoCartao(soOQueSeEstuda(D.cartoes[par[lado]].texto)),
      caixaDeErro(par, lado),
    ]);
  }

  function botaoDeVoto(par, [voto, texto]) {
    const botao = el('button', { className: votoDe(par).voto === voto ? 'escolhido' : '' }, texto);
    botao.addEventListener('click', () => votar(par, voto));
    return botao;
  }

  function botao(texto, aoClicar, classe) {
    const no = el('button', { className: classe ?? '' }, texto);
    no.addEventListener('click', aoClicar);
    return no;
  }

  function barraDeAndamento(pares) {
    const feitos = pares.filter(julgado).length;
    return el('div', { className: 'andamento' }, el('i', { style: `width: ${(100 * feitos) / Math.max(1, pares.length)}%` }));
  }

  function telaDoPar(par) {
    const pares = fila();
    const feitos = pares.filter(julgado).length;
    return [
      el('h1', {}, 'Qual Cartão ensina melhor?'),
      el('p', { className: 'sub' }, `Par ${pares.indexOf(par) + 1} de ${pares.length} · ${feitos} julgados. Um dos lados é o Cartão de hoje; a ordem é sorteada. Os votos ficam guardados neste navegador: dá para parar e voltar.`),
      barraDeAndamento(pares),
      cabecalhoDaFrase(fraseDe[par.frase]),
      el('div', { className: 'par' }, LADOS.map(lado => ladoDoPar(par, lado))),
      el('div', { className: 'votos' }, BOTOES.map(opcao => botaoDeVoto(par, opcao))),
      el('div', { className: 'passos' }, [botao('Par anterior', () => andar(-1)), 'Teclado: ← esquerdo, ↓ iguais, → direito', botao('Próximo par', () => andar(1))]),
    ];
  }

  function resultadoDoPar(par) {
    const voto = votoDe(par).voto;
    if (voto === 'iguais') return 'empatou';
    return voto === par.candidato ? 'ganhou' : 'perdeu';
  }

  function placarDoDono(idioma) {
    const config = finalistaDaVez(idioma);
    const pares = D.pares.filter(par => par.tipo === 'finalista' && par.config === config && par.idioma === idioma);
    const naoPerdeu = pares.filter(par => resultadoDoPar(par) !== 'perdeu').length;
    const erros = pares.filter(par => votoDe(par)[`erro_${par.candidato}`]).length;
    const parte = naoPerdeu / Math.max(1, pares.length);
    return { config, pares, naoPerdeu, erros, parte, passou: parte >= D.limite_para_passar && erros === 0 };
  }

  function vereditoDoJuiz(par) {
    return D.vereditos.find(visto => visto.config === par.config && visto.frase === par.frase && (visto.tirada ?? 1) === (par.tirada ?? 1));
  }

  function discordancias(pares) {
    const lado = par => ({ par, dono: resultadoDoPar(par), juiz: vereditoDoJuiz(par)?.resultado });
    return pares.map(lado).filter(visto => visto.juiz && visto.juiz !== visto.dono);
  }

  function linhaDaDiscordancia({ par, dono, juiz }) {
    return el('li', {}, `${par.frase} (${fraseDe[par.frase].termo}): você disse "${DITO[dono]}", o juiz forte disse "${DITO[juiz] ?? juiz}". Vale o seu voto.`);
  }

  function custoDoFinalista(config, idioma) {
    const medido = configuracaoDe[config].medido[idioma];
    const hoje = D.configuracoes.find(linha => linha.base).medido[idioma];
    const vezes = hoje.pago_usd / medido.pago_usd;
    const marca = D.simulado ? ' (simulado)' : '';
    return `US$ ${dolar(medido.pago_usd * 100, 4)} por 100 Cartões, ${dolar(vezes, 0)}× mais barato que o de hoje${marca}.`;
  }

  function proximoFinalista(idioma) {
    estado.vez[idioma] += 1;
    estado.aberto = null;
    guardar();
    desenhar();
  }

  function acoesDoIdioma(idioma, placar) {
    const haProximo = estado.vez[idioma] + 1 < comPares(idioma).length;
    if (placar.passou || !haProximo) return [];
    return el('div', { className: 'acoes' }, botao(`Julgar o próximo finalista do ${NOME_DO_IDIOMA[idioma]} (mais ${placar.pares.length} pares)`, () => proximoFinalista(idioma), 'principal'));
  }

  function semFinalista(idioma) {
    const fica = D.substituto[idioma] ? nomeDaConfiguracao(D.substituto[idioma]) : 'o substituto oficial';
    return el('div', { className: 'resultado reprovou' }, [
      el('h3', {}, `${NOME_DO_IDIOMA[idioma]}: nenhum barato passou pelo juiz forte`),
      el('p', {}, `Não há par para julgar. Fica o substituto oficial do de hoje: ${fica}.`),
    ]);
  }

  function resultadoDoIdioma(idioma) {
    if (!finalistaDaVez(idioma)) return semFinalista(idioma);
    const placar = placarDoDono(idioma);
    const diferentes = discordancias(placar.pares);
    return el('div', { className: `resultado ${placar.passou ? 'passou' : 'reprovou'}` }, [
      el('h3', {}, `${NOME_DO_IDIOMA[idioma]}: ${placar.passou ? 'passou' : 'não passou'}`),
      el('p', {}, `Finalista ${estado.vez[idioma] + 1} de ${comPares(idioma).length}, do mais barato ao mais caro: ${nomeDaConfiguracao(placar.config)}. ${custoDoFinalista(placar.config, idioma)}`),
      el('p', {}, `Empatou ou ganhou em ${placar.naoPerdeu} de ${placar.pares.length} pares (${porcento(placar.parte)}; passa com ${porcento(D.limite_para_passar)}). Erros graves marcados no barato: ${placar.erros} (passa com 0).`),
      el('p', {}, diferentes.length ? 'Onde você e o juiz forte discordaram:' : 'Você e o juiz forte concordaram em todos os pares.'),
      el('ul', {}, diferentes.map(linhaDaDiscordancia)),
      acoesDoIdioma(idioma, placar),
    ]);
  }

  function resultadoDoControle() {
    const pares = D.pares.filter(par => par.tipo === 'controle');
    const iguais = pares.filter(par => votoDe(par).voto === 'iguais').length;
    const erros = pares.filter(par => LADOS.some(lado => votoDe(par)[`erro_${lado}`])).length;
    return el('div', { className: 'resultado' }, [
      el('h3', {}, 'Controle: o de hoje contra ele mesmo'),
      el('p', {}, `Nos ${pares.length} pares em que os dois lados eram o Cartão de hoje (duas tiradas do mesmo modelo), você marcou "iguais" em ${iguais} e erro grave em ${erros}. É o quanto o próprio julgamento varia.`),
    ]);
  }

  function linhaDoVoto(par) {
    const voto = votoDe(par);
    return { par: par.id, tipo: par.tipo, idioma: par.idioma, config: par.config, frase: par.frase, candidato: par.candidato, voto: voto.voto, resultado: resultadoDoPar(par), erro_esquerdo: voto.erro_esquerdo, erro_direito: voto.erro_direito };
  }

  function resumoDoIdioma(idioma) {
    if (!finalistaDaVez(idioma)) return [idioma, { config: null, fica: D.substituto[idioma] }];
    const { config, naoPerdeu, erros, parte, passou, pares } = placarDoDono(idioma);
    return [idioma, { config, pares: pares.length, nao_perdeu: naoPerdeu, parte, erros_graves: erros, passou }];
  }

  function baixarOsVotos() {
    const conteudo = { assinatura: D.assinatura, simulado: D.simulado, resultado: Object.fromEntries(IDIOMAS.map(resumoDoIdioma)), votos: D.pares.filter(julgado).map(linhaDoVoto) };
    const arquivo = new Blob([JSON.stringify(conteudo, null, 1)], { type: 'application/json' });
    const ligacao = el('a', { href: URL.createObjectURL(arquivo), download: `votos-benchmark-texto-${D.assinatura}.json` });
    ligacao.click();
    URL.revokeObjectURL(ligacao.href);
  }

  function recomecar() {
    if (!window.confirm('Apagar todos os votos deste navegador e recomeçar?')) return;
    Object.assign(estado, estadoNovo());
    guardar();
    desenhar();
  }

  function reverOsPares() {
    estado.revendo = true;
    estado.aberto = fila()[0].id;
    desenhar();
  }

  function telaDoResultado() {
    return [
      el('h1', {}, 'Resultado do seu julgamento'),
      el('p', { className: 'sub' }, `Régua da #1041: o barato passa se empata ou ganha em pelo menos ${porcento(D.limite_para_passar)} dos pares e não tem erro grave. Cada Idioma passa sozinho.`),
      IDIOMAS.map(resultadoDoIdioma),
      resultadoDoControle(),
      el('div', { className: 'acoes' }, [botao('Baixar os votos (JSON)', baixarOsVotos, 'principal'), botao('Rever os pares', reverOsPares), botao('Apagar os votos e recomeçar', recomecar)]),
    ].flat();
  }

  function telaVazia() {
    return [el('h1', {}, 'Não há par para julgar'), el('p', { className: 'sub' }, 'A rodada não chegou ao juiz forte ou nenhum candidato passou por ele. Veja a aba "Custo e validação".'), IDIOMAS.map(resultadoDoIdioma)].flat();
  }

  function tela() {
    const pares = fila();
    if (pares.length === 0) return telaVazia();
    const par = parAberto();
    const mostraOPar = par && (estado.revendo || !pares.every(julgado) || estado.aberto);
    return mostraOPar ? telaDoPar(par) : telaDoResultado();
  }

  function desenhar() {
    trocar(secao, tela());
  }

  function parNaTela() {
    if (secao.hidden) return null;
    return secao.querySelector('.par') ? parAberto() : null;
  }

  function aoTeclar(evento) {
    const voto = TECLAS[evento.key];
    const par = voto ? parNaTela() : null;
    if (!par) return;
    evento.preventDefault();
    votar(par, voto);
  }

  document.addEventListener('keydown', aoTeclar);
  desenhar();
})();
