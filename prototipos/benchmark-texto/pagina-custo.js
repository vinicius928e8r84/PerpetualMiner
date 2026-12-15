'use strict';

(() => {
  const { D, NOME_DO_IDIOMA, el, trocar, dolar, porcento } = window.Pagina;
  const secao = document.getElementById('custo');
  const base = D.configuracoes.find(linha => linha.base);
  const COLUNAS = ['Modelo', 'Instrução', 'Conta sem cache', 'Conta com cache', 'Medido', '× mais barato', 'Recusou na 1ª', 'Sem Cartão', 'Lido do cache', 'Juiz forte: não perdeu', 'Erros graves', 'Resultado'];

  function medida(valor, legenda) {
    return el('div', { className: 'medida' }, [el('b', {}, valor), el('span', {}, legenda)]);
  }

  function reais(usd) {
    return `R$ ${dolar(usd * D.cambio_brl_por_usd, 2)}`;
  }

  function gastoDaRodada() {
    const marca = D.simulado ? ' (simulado: nada foi pago)' : '';
    return medida(`US$ ${dolar(D.gasto.total_usd, 2)}`, `gasto desta rodada em ${D.gasto.pedidos} pedidos${marca}: Cartões ${dolar(D.gasto.cartoes_usd, 2)}, juiz forte ${dolar(D.gasto.juiz_usd, 2)}`);
  }

  function medidas() {
    const previsto = D.previsao;
    return el('div', { className: 'medidas' }, [
      medida(`US$ ${dolar(previsto.total_usd, 2)}`, `previsão da rodada inteira (${reais(previsto.total_usd)}): Cartões ${dolar(previsto.cartoes_usd, 2)}, juiz forte ${dolar(previsto.juiz_usd, 2)} em ${previsto.pares_do_juiz} pares`),
      gastoDaRodada(),
      medida(`US$ ${dolar(D.gasto.teto_usd, 2)}`, 'teto desta rodada; a rodada para em 90% dele'),
      medida(D.juiz.modelo_na_api, `juiz forte. ${D.juiz.nota}`),
    ]);
  }

  function resultadoDoJuiz(placar) {
    if (!placar) return ['—', ''];
    if (!placar.completo) return ['incompleto', 'cortado'];
    if (placar.passou) return ['passou', 'passou'];
    return placar.abaixo_do_controle === false ? ['cortado pelos 80%, no páreo do controle', ''] : ['cortado', 'cortado'];
  }

  function intervalo(placar) {
    return placar.intervalo ? ` [${porcento(placar.intervalo[0])}–${porcento(placar.intervalo[1])}]` : '';
  }

  function linhaDoControle(idioma) {
    const controle = D.controle?.[idioma];
    if (!controle || controle.nao_perdeu == null) return [];
    const texto = `Controle, o gpt-4o de hoje contra ele mesmo (segunda tirada contra a primeira): não perdeu em ${porcento(controle.nao_perdeu)}${intervalo(controle)} de ${controle.pares} pares. Um modelo tão bom quanto o de hoje fica perto disso. "No páreo do controle" quer dizer que o limite de cima do intervalo de 95% do modelo chega a esse número.`;
    return el('p', { className: 'nota' }, texto);
  }

  function vezes(medido, idioma) {
    const hoje = base.medido[idioma];
    const falta = !medido || !hoje || !medido.pago_usd;
    return falta ? '—' : `${dolar(hoje.pago_usd / medido.pago_usd, 0)}×`;
  }

  function celulasDoMedido(linha, idioma) {
    const medido = linha.medido[idioma];
    if (!medido) return ['—', '—', '—', '—', '—'];
    return [dolar(medido.pago_usd * 100, 4), vezes(medido, idioma), `${medido.recusadas_na_primeira} de ${medido.cartoes}`, String(medido.sem_cartao), porcento(medido.lido_do_cache)];
  }

  function celulasDoJuiz(linha, idioma) {
    const placar = linha.placar[idioma];
    if (linha.base) return ['é a régua', '—'];
    if (!placar) return ['—', '—'];
    return [`${porcento(placar.nao_perdeu)}${intervalo(placar)} de ${placar.pares}`, `${placar.erros_graves} (no de hoje ${placar.erros_graves_da_base})`];
  }

  function classeDaLinha(linha, idioma) {
    if (linha.base) return 'base';
    return D.finalistas[idioma].includes(linha.chave) ? 'finalista' : '';
  }

  function linhaDaTabela(linha, idioma) {
    const projecao = linha.projecao[idioma];
    const [resultado, classe] = linha.base ? ['—', ''] : resultadoDoJuiz(linha.placar[idioma]);
    const celulas = [linha.nome, linha.instrucao, dolar(projecao.sem_cache * 100, 4), projecao.com_cache == null ? 'não entra' : dolar(projecao.com_cache * 100, 4), ...celulasDoMedido(linha, idioma), ...celulasDoJuiz(linha, idioma)];
    const nos = celulas.map(texto => el('td', {}, texto));
    nos[0].title = linha.nota ?? '';
    return el('tr', { className: classeDaLinha(linha, idioma) }, [...nos, el('td', { className: classe }, resultado)]);
  }

  function julgadoPeloJuiz(idioma) {
    return D.configuracoes.some(linha => linha.placar[idioma]?.completo);
  }

  function finalistasDoIdioma(idioma) {
    const lista = D.finalistas[idioma];
    const amostra = `O juiz forte olhou ${D.amostra[idioma]} Frases deste Idioma${D.dois_lados ? ', cada par duas vezes, com os lados trocados' : ''}.`;
    if (!julgadoPeloJuiz(idioma)) return 'O juiz forte ainda não julgou este Idioma.';
    if (lista.length) return `${amostra} ${lista.length} passaram pelos ${porcento(D.limite_para_passar)} (marcados em verde, do mais barato ao mais caro).`;
    return `${amostra} Nenhum passou pelos ${porcento(D.limite_para_passar)}; veja a leitura contra o controle.`;
  }

  function firmezaDosLados() {
    const firmeza = D.firmeza_dos_lados;
    if (!firmeza.pares) return [];
    return el('p', { className: 'nota' }, `Lados trocados: em ${firmeza.mesmo_resultado} de ${firmeza.pares} pares o juiz forte deu o mesmo resultado nas duas ordens. Em ${firmeza.votou_no_mesmo_lado} ele escolheu o mesmo lado da tela nas duas vezes (${firmeza.no_esquerdo} no esquerdo), ou seja, votou pela posição; esses pares contam como empate.`);
  }

  function tabelaDoIdioma(idioma) {
    const marca = D.simulado ? ' As colunas do medido e do juiz forte são simuladas.' : '';
    return [
      el('h2', {}, `${NOME_DO_IDIOMA[idioma]} · US$ por 100 Cartões`),
      el('p', { className: 'nota' }, `${finalistasDoIdioma(idioma)}${marca}`),
      linhaDoControle(idioma),
      el('table', {}, [
        el('thead', {}, el('tr', {}, COLUNAS.map(nome => el('th', {}, nome)))),
        el('tbody', {}, D.configuracoes.map(linha => linhaDaTabela(linha, idioma))),
      ]),
    ];
  }

  function notas() {
    const tokens = D.tokens;
    return [
      el('h2', {}, 'Como ler'),
      el('p', { className: 'nota' }, `Desvio da #1041: esta rodada só tem o Nível ${D.nivel}. A régua pede os três Níveis misturados, mas o conjunto fixo da #1036 não tem Nível por Frase e a instrução enxuta só existe no ${D.nivel}. Fica como ponto aberto para a spec.`),
      el('p', { className: 'nota' }, 'O juiz forte é escolha provisória do chief, a mesma nos três benchmarks; o dono pode trocar numa linha de modelos.json.'),
      el('p', { className: 'nota' }, `"Conta" é o preço de tabela vezes os tokens: instrução de ${tokens.instrucao.en.hoje} (inglês) e ${tokens.instrucao.ru.hoje} (russo) tokens hoje, ${tokens.instrucao.en.enxuta} e ${tokens.instrucao.ru.enxuta} na enxuta (${tokens.como_contou}); saída ${tokens.de_onde_vem_a_saida}. "Com cache" supõe uma sessão de 100 Cartões seguidos; "não entra" é instrução menor que o mínimo do cache do modelo ou modelo sem cache.`),
      el('p', { className: 'nota' }, '"Medido" é o que o OpenRouter cobrou, em média por Cartão, já com as repetições que a validação do motor pediu. "Recusou na 1ª" conta as vezes em que a validação do motor recusou a primeira resposta; "Sem Cartão" são as Frases que ficaram sem Cartão aceito.'),
      el('p', { className: 'nota' }, `Passa pelo juiz forte quem empata ou ganha em pelo menos ${porcento(D.limite_para_passar)} dos pares contra o Cartão de hoje e não tem mais erros graves que o Cartão de hoje nos mesmos pares (régua decidida em 15/12; pela letra da #1041 era "nenhum erro grave"). Erro grave é erro de idioma ou sentido errado, e só conta o que o juiz apontou nas duas ordens. Câmbio: US$ 1 = R$ ${dolar(D.cambio_brl_por_usd, 2)}.`),
    ];
  }

  trocar(secao, [el('h1', {}, 'Custo e validação'), medidas(), firmezaDosLados(), ...Object.keys(D.finalistas).flatMap(tabelaDoIdioma), ...notas()].flat());
})();
