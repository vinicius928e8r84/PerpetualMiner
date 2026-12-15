'use strict';

(() => {
  const { D, NOME_DO_IDIOMA, configuracaoDe, fraseDe, el, trocar, soOQueSeEstuda, textoDoCartao, nomeDaConfiguracao, dolar, porcento, cabecalhoDaFrase } = window.Pagina;
  const secao = document.getElementById('julgar');
  const GUARDADO_EM = 'benchmark-texto/votos-dos-finalistas';
  const IDIOMAS = Object.keys(D.para_o_dono);
  const PARES = [...D.pares].sort((um, outro) => um.rodada - outro.rodada || um.ordem - outro.ordem);
  const RODADAS = Math.max(0, ...PARES.map(par => par.rodada + 1));
  const LADOS = ['esquerdo', 'direito'];
  const BOTOES = [['esquerdo', '← Esquerdo melhor'], ['iguais', '↓ Iguais'], ['direito', 'Direito melhor →']];
  const TECLAS = { ArrowLeft: 'esquerdo', ArrowDown: 'iguais', ArrowRight: 'direito' };
  const DITO = { ganhou: 'o finalista ganhou', empatou: 'empate', perdeu: 'o finalista perdeu' };
  const SEM_GUARDA = 'ATENÇÃO: este navegador não está guardando os votos (janela anônima ou armazenamento bloqueado). Baixe o arquivo de votos antes de fechar a página.';
  const estado = lerOEstado();
  let guardou = false;

  function estadoNovo() {
    return { votos: {}, aberto: null, tela: 'pares' };
  }

  function lerOEstado() {
    try {
      const lido = JSON.parse(localStorage.getItem(GUARDADO_EM)) ?? {};
      return { ...estadoNovo(), ...lido, votos: { ...lido.votos } };
    } catch {
      return estadoNovo();
    }
  }

  function guardar() {
    try {
      const texto = JSON.stringify(estado);
      localStorage.setItem(GUARDADO_EM, texto);
      guardou = localStorage.getItem(GUARDADO_EM) === texto;
    } catch {
      guardou = false;
    }
  }

  function maisNovo(um, outro) {
    return (outro?.quando ?? '') > (um?.quando ?? '') ? outro : um;
  }

  function juntarOsVotosDaOutraAba(evento) {
    if (evento.key !== GUARDADO_EM) return;
    for (const [id, voto] of Object.entries(lerOEstado().votos)) estado.votos[id] = maisNovo(estado.votos[id], voto);
    desenhar();
  }

  function votoDe(par) {
    return estado.votos[par.id] ?? { voto: null, erro_esquerdo: false, erro_direito: false };
  }

  function julgado(par) {
    return votoDe(par).voto != null;
  }

  function parAberto() {
    return PARES.find(par => par.id === estado.aberto) ?? PARES.find(par => !julgado(par));
  }

  function anotar(par, mudanca) {
    estado.votos[par.id] = { ...votoDe(par), ...mudanca, quando: new Date().toISOString() };
    guardar();
  }

  function votar(par, voto) {
    estado.aberto = null;
    estado.tela = 'pares';
    anotar(par, { voto });
    desenhar();
  }

  function mostrar(tela, aberto) {
    estado.tela = tela;
    estado.aberto = aberto;
    guardar();
    desenhar();
  }

  function andar(passo) {
    const proximo = PARES[PARES.indexOf(parAberto()) + passo];
    if (proximo) mostrar('pares', proximo.id);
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

  function doisLados(par) {
    const no = el('div', { className: 'par' }, LADOS.map(lado => ladoDoPar(par, lado)));
    no.dataset.par = par.id;
    return no;
  }

  function botaoDeVoto(par, [voto, texto]) {
    const botao = el('button', { className: votoDe(par).voto === voto ? 'escolhido' : '' }, texto);
    botao.dataset.voto = voto;
    botao.addEventListener('click', () => votar(par, voto));
    return botao;
  }

  function botao(texto, aoClicar, classe) {
    const no = el('button', { className: classe ?? '' }, texto);
    no.addEventListener('click', aoClicar);
    return no;
  }

  function julgados() {
    return PARES.filter(julgado).length;
  }

  function barraDeAndamento() {
    return el('div', { className: 'andamento' }, el('i', { style: `width: ${(100 * julgados()) / Math.max(1, PARES.length)}%` }));
  }

  function linhaDaGuarda() {
    const texto = guardou ? `${julgados()} de ${PARES.length} votos guardados neste navegador. Dá para fechar a página e voltar depois, neste mesmo navegador e neste mesmo endereço.` : SEM_GUARDA;
    const linha = el('p', { className: guardou ? 'guarda' : 'guarda falhou' }, texto);
    linha.dataset.guardados = String(julgados());
    return linha;
  }

  function telaDoPar(par) {
    return [
      el('h1', {}, 'Qual Cartão ensina melhor?'),
      el('p', { className: 'sub' }, `Par ${PARES.indexOf(par) + 1} de ${PARES.length} · rodada ${par.rodada + 1} de ${RODADAS}. Um dos lados é o Cartão de hoje (gpt-4o); o outro é de um dos finalistas, sem rótulo e em lado sorteado. Cada rodada traz um par de cada finalista em cada Idioma: parar no fim de uma rodada deixa todos com o mesmo número de votos.`),
      linhaDaGuarda(),
      barraDeAndamento(),
      cabecalhoDaFrase(fraseDe[par.frase]),
      doisLados(par),
      el('div', { className: 'votos' }, BOTOES.map(opcao => botaoDeVoto(par, opcao))),
      el('div', { className: 'passos' }, [botao('Par anterior', () => andar(-1)), 'Teclado: ← esquerdo, ↓ iguais, → direito', botao('Próximo par', () => andar(1))]),
      el('div', { className: 'acoes' }, [botao('Ver o resultado até aqui', () => mostrar('resultado', null)), botao('Baixar os votos (JSON)', baixarOsVotos)]),
    ];
  }

  function resultadoDoPar(par) {
    const voto = votoDe(par).voto;
    if (voto === 'iguais') return 'empatou';
    return voto === par.candidato ? 'ganhou' : 'perdeu';
  }

  function paresDe(tipo, config, idioma) {
    return PARES.filter(par => par.tipo === tipo && par.config === config && par.idioma === idioma);
  }

  function placarDoDono(config, idioma) {
    const pares = paresDe('finalista', config, idioma);
    const vistos = pares.filter(julgado);
    const naoPerdeu = vistos.filter(par => resultadoDoPar(par) !== 'perdeu').length;
    const erros = vistos.filter(par => votoDe(par)[`erro_${par.candidato}`]).length;
    const parte = vistos.length ? naoPerdeu / vistos.length : null;
    const completo = vistos.length === pares.length && pares.length > 0;
    return { config, idioma, pares, vistos, naoPerdeu, erros, parte, completo, passou: completo && parte >= D.limite_para_passar && erros === 0 };
  }

  function vereditoDoJuiz(par) {
    return D.vereditos.find(visto => visto.config === par.config && visto.frase === par.frase && (visto.tirada ?? 1) === 1);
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
    if (!medido || !hoje) return 'Custo ainda não medido.';
    const marca = D.simulado ? ' (simulado)' : '';
    return `US$ ${dolar(medido.pago_usd * 100, 4)} por 100 Cartões, ${dolar(hoje.pago_usd / medido.pago_usd, 0)}× mais barato que o de hoje${marca}.`;
  }

  function ditoDoPlacar(placar) {
    if (!placar.completo) return `falta julgar (${placar.vistos.length} de ${placar.pares.length} pares)`;
    return placar.passou ? 'passou' : 'não passou';
  }

  function classeDoPlacar(placar) {
    if (!placar.completo) return 'resultado';
    return `resultado ${placar.passou ? 'passou' : 'reprovou'}`;
  }

  function linhaDoJuiz(config, idioma) {
    const placar = configuracaoDe[config].placar[idioma];
    if (!placar || placar.nao_perdeu == null) return 'Juiz forte: ainda não julgou este finalista neste Idioma.';
    const [baixo, alto] = placar.intervalo;
    const controle = placar.controle_nao_perdeu == null ? '' : ` O gpt-4o contra ele mesmo ficou em ${porcento(placar.controle_nao_perdeu)}.`;
    return `Juiz forte: não perdeu em ${porcento(placar.nao_perdeu)} de ${placar.pares} pares (intervalo de 95%: ${porcento(baixo)} a ${porcento(alto)}).${controle}`;
  }

  function linhasDasDiscordancias(placar) {
    const comJuiz = placar.vistos.filter(par => vereditoDoJuiz(par));
    if (comJuiz.length === 0) return [];
    const diferentes = discordancias(comJuiz);
    const frase = diferentes.length ? `Onde você e o juiz forte discordaram (${diferentes.length} de ${comJuiz.length} pares que os dois julgaram):` : `Você e o juiz forte concordaram nos ${comJuiz.length} pares que os dois julgaram.`;
    return [el('p', {}, frase), el('ul', {}, diferentes.map(linhaDaDiscordancia))];
  }

  function resultadoDoFinalista(placar) {
    const seu = placar.vistos.length ? `Você: empatou ou ganhou em ${placar.naoPerdeu} de ${placar.vistos.length} pares julgados (${porcento(placar.parte)}; passa com ${porcento(D.limite_para_passar)} nos ${placar.pares.length}). Erros graves marcados nele: ${placar.erros} (passa com 0).` : 'Você ainda não julgou nenhum par dele.';
    const no = el('div', { className: classeDoPlacar(placar) }, [
      el('h3', {}, `${nomeDaConfiguracao(placar.config)}: ${ditoDoPlacar(placar)}`),
      el('p', {}, custoDoFinalista(placar.config, placar.idioma)),
      el('p', {}, seu),
      el('p', {}, linhaDoJuiz(placar.config, placar.idioma)),
      ...linhasDasDiscordancias(placar),
    ]);
    no.dataset.finalista = `${placar.config}@${placar.idioma}`;
    return no;
  }

  function custoNoIdioma(config, idioma) {
    return configuracaoDe[config].medido[idioma]?.pago_usd ?? Infinity;
  }

  function finalistasDo(idioma) {
    return [...D.para_o_dono[idioma]].sort((um, outro) => custoNoIdioma(um, idioma) - custoNoIdioma(outro, idioma));
  }

  function resultadoDoIdioma(idioma) {
    const placares = finalistasDo(idioma).map(config => placarDoDono(config, idioma));
    return [el('h2', {}, `${NOME_DO_IDIOMA[idioma]}: finalistas do mais barato ao mais caro`), ...placares.map(resultadoDoFinalista)];
  }

  function contasDoControle() {
    const vistos = PARES.filter(par => par.tipo === 'controle' && julgado(par));
    return {
      pares: PARES.filter(par => par.tipo === 'controle').length,
      julgados: vistos.length,
      iguais: vistos.filter(par => votoDe(par).voto === 'iguais').length,
      erros_graves: vistos.filter(par => LADOS.some(lado => votoDe(par)[`erro_${lado}`])).length,
    };
  }

  function resultadoDoControle() {
    const controle = contasDoControle();
    return el('div', { className: 'resultado' }, [
      el('h3', {}, 'Controle: o de hoje contra ele mesmo'),
      el('p', {}, `Dos ${controle.pares} pares em que os dois lados eram o Cartão de hoje (duas tiradas do mesmo modelo), você julgou ${controle.julgados}: marcou "iguais" em ${controle.iguais} e erro grave em ${controle.erros_graves}. É o quanto o próprio julgamento varia.`),
    ]);
  }

  function linhaDoVoto(par) {
    const voto = votoDe(par);
    return { par: par.id, tipo: par.tipo, idioma: par.idioma, config: par.config, frase: par.frase, rodada: par.rodada, candidato: par.candidato, voto: voto.voto, resultado: resultadoDoPar(par), erro_esquerdo: voto.erro_esquerdo, erro_direito: voto.erro_direito, erro_do_candidato: voto[`erro_${par.candidato}`], quando: voto.quando };
  }

  function resumoDoPlacar({ pares, vistos, naoPerdeu, erros, parte, completo, passou }) {
    return { pares: pares.length, julgados: vistos.length, nao_perdeu: naoPerdeu, parte, erros_graves: erros, completo, passou };
  }

  function resumoDoIdioma(idioma) {
    return [idioma, Object.fromEntries(D.para_o_dono[idioma].map(config => [config, resumoDoPlacar(placarDoDono(config, idioma))]))];
  }

  function votosDeParesAntigos() {
    const daPagina = new Set(PARES.map(par => par.id));
    return Object.entries(estado.votos).filter(([id]) => !daPagina.has(id)).map(([par, voto]) => ({ par, ...voto }));
  }

  function conteudoDoArquivo() {
    return {
      pagina: 'benchmark-texto3',
      assinatura: D.assinatura,
      simulado: D.simulado,
      baixado_em: new Date().toISOString(),
      pares: PARES.length,
      julgados: julgados(),
      resultado: Object.fromEntries(IDIOMAS.map(resumoDoIdioma)),
      controle: contasDoControle(),
      votos: PARES.filter(julgado).map(linhaDoVoto),
      votos_de_pares_antigos: votosDeParesAntigos(),
    };
  }

  function baixarOsVotos() {
    const arquivo = new Blob([JSON.stringify(conteudoDoArquivo(), null, 1)], { type: 'application/json' });
    const ligacao = el('a', { href: URL.createObjectURL(arquivo), download: `votos-benchmark-texto3-${julgados()}-de-${PARES.length}.json`, hidden: true });
    document.body.append(ligacao);
    ligacao.click();
    setTimeout(() => {
      URL.revokeObjectURL(ligacao.href);
      ligacao.remove();
    }, 1000);
  }

  function recomecar() {
    if (!window.confirm('Apagar todos os votos deste navegador e recomeçar?')) return;
    Object.assign(estado, estadoNovo());
    guardar();
    desenhar();
  }

  function botaoDeVoltar() {
    const falta = PARES.length - julgados();
    if (falta) return botao(`Continuar julgando (faltam ${falta} pares)`, () => mostrar('pares', null), 'principal');
    return botao('Rever os pares', () => mostrar('pares', PARES[0].id));
  }

  function telaDoResultado() {
    return [
      el('h1', {}, 'Resultado do seu julgamento'),
      el('p', { className: 'sub' }, `${julgados()} de ${PARES.length} pares julgados. Régua da #1041: o finalista passa se empata ou ganha em pelo menos ${porcento(D.limite_para_passar)} dos pares e não tem erro grave. Cada Idioma passa sozinho. Onde você e o juiz forte discordam, vale o seu voto.`),
      linhaDaGuarda(),
      ...IDIOMAS.flatMap(resultadoDoIdioma),
      resultadoDoControle(),
      el('div', { className: 'acoes' }, [botaoDeVoltar(), botao('Baixar os votos (JSON)', baixarOsVotos, 'principal'), botao('Apagar os votos e recomeçar', recomecar)]),
    ];
  }

  function telaVazia() {
    return [el('h1', {}, 'Não há par para julgar'), el('p', { className: 'sub' }, 'A rodada não escreveu os Cartões dos finalistas. Veja a aba "Custo e validação".')];
  }

  function tela() {
    if (PARES.length === 0) return telaVazia();
    const par = parAberto();
    return estado.tela === 'resultado' || !par ? telaDoResultado() : telaDoPar(par);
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
  window.addEventListener('storage', juntarOsVotosDaOutraAba);
  guardar();
  desenhar();
})();
