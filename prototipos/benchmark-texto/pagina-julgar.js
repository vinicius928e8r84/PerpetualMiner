'use strict';

(() => {
  const { D, fraseDe, el, trocar, soOQueSeEstuda, textoDoCartao, cabecalhoDaFrase, resultado } = window.Pagina;
  const secao = document.getElementById('julgar');
  const GUARDADO_EM = 'benchmark-texto/votos-dos-finalistas';
  const PAR_DE = Object.fromEntries(D.pares.map(par => [par.id, par]));
  const PARES = D.amostra_do_dono.map(escolhido => ({ ...PAR_DE[escolhido.id], motivo: escolhido.motivo }));
  const JA_VOTADOS = D.ja_votados;
  const LADOS = ['esquerdo', 'direito'];
  const BOTOES = [['esquerdo', '← Esquerdo melhor'], ['iguais', '↓ Iguais'], ['direito', 'Direito melhor →']];
  const TECLAS = { ArrowLeft: 'esquerdo', ArrowDown: 'iguais', ArrowRight: 'direito' };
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
      el('p', { className: 'sub' }, `Par ${PARES.indexOf(par) + 1} de ${PARES.length}. É uma amostra: os juízes IA já julgaram os ${D.pares.length} pares, e o seu voto aqui serve para conferir se eles julgam como você. Um dos lados é o Cartão de hoje (gpt-4o); o outro é de um finalista, sem rótulo e em lado sorteado. Os ${JA_VOTADOS.length} votos que você já deu contam e não voltam aqui.`),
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

  function contasDoControle() {
    const vistos = PARES.filter(par => par.tipo === 'controle' && julgado(par));
    return {
      pares: PARES.filter(par => par.tipo === 'controle').length,
      julgados: vistos.length,
      iguais: vistos.filter(par => votoDe(par).voto === 'iguais').length,
      erros_graves: vistos.filter(par => LADOS.some(lado => votoDe(par)[`erro_${lado}`])).length,
    };
  }

  function linhaDoVoto(par) {
    const voto = votoDe(par);
    return { par: par.id, tipo: par.tipo, idioma: par.idioma, config: par.config, frase: par.frase, motivo: par.motivo, candidato: par.candidato, voto: voto.voto, resultado: resultadoDoPar(par), erro_esquerdo: voto.erro_esquerdo, erro_direito: voto.erro_direito, erro_do_candidato: voto[`erro_${par.candidato}`], quando: voto.quando };
  }

  function votosDaAmostra() {
    return PARES.filter(julgado).map(linhaDoVoto);
  }

  function todosOsVotos() {
    return [...JA_VOTADOS, ...votosDaAmostra()];
  }

  function votosDeParesAntigos() {
    const daPagina = new Set([...PARES.map(par => par.id), ...JA_VOTADOS.map(linha => linha.par)]);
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
      controle: contasDoControle(),
      votos: votosDaAmostra(),
      votos_ja_dados: JA_VOTADOS,
      com_os_juizes: resultado.contasComOsJuizes(todosOsVotos()),
      votos_de_pares_antigos: votosDeParesAntigos(),
    };
  }

  function baixarOsVotos() {
    const arquivo = new Blob([JSON.stringify(conteudoDoArquivo(), null, 1)], { type: 'application/json' });
    const ligacao = el('a', { href: URL.createObjectURL(arquivo), download: `votos-texto3-amostra-${julgados()}-de-${PARES.length}.json`, hidden: true });
    document.body.append(ligacao);
    ligacao.click();
    setTimeout(() => {
      URL.revokeObjectURL(ligacao.href);
      ligacao.remove();
    }, 1000);
  }

  function recomecar() {
    if (!window.confirm('Apagar os votos desta amostra neste navegador e recomeçar?')) return;
    for (const par of PARES) delete estado.votos[par.id];
    Object.assign(estado, { aberto: null, tela: 'pares' });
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
      el('p', { className: 'sub' }, `${julgados()} de ${PARES.length} pares da amostra julgados, mais os ${JA_VOTADOS.length} votos de antes. A régua vale sobre os juízes IA; os seus votos mostram se eles julgam como você. Só aparecem aqui os pares que você já julgou.`),
      linhaDaGuarda(),
      ...resultado.quadros(todosOsVotos()),
      el('div', { className: 'acoes' }, [botaoDeVoltar(), botao('Baixar os votos (JSON)', baixarOsVotos, 'principal'), botao('Apagar os votos da amostra e recomeçar', recomecar)]),
    ];
  }

  function telaVazia() {
    return [el('h1', {}, 'Não há par para julgar'), el('p', { className: 'sub' }, 'A rodada não escreveu os Cartões dos finalistas. Veja a aba "Custo e validação".'), ...resultado.quadros(JA_VOTADOS)];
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
  if (julgados() === 0) estado.tela = 'pares';
  guardar();
  desenhar();
})();
