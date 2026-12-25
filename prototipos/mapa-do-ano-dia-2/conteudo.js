'use strict';

(raiz => {
  const { el } = raiz;
  const VIDEOS_NO_RANKING = 5;
  const PARTES = {
    semana: { titulo: 'Dia a dia', tipo: 'dia' },
    mes: { titulo: 'Semana a semana', tipo: 'semana' },
    ano: { titulo: 'Mês a mês', tipo: 'mes' },
  };
  const ANTERIOR = { semana: 'na semana anterior', mes: 'no mês anterior' };
  const NADA = { semana: 'Nada registrado nesta semana', mes: 'Nada registrado neste mês', ano: 'Nada registrado neste ano' };

  const semEspecial = texto => texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function acharPalavra(frase, palavra, aPartirDe) {
    const busca = new RegExp(`(?<!\\p{L})${semEspecial(palavra)}(?!\\p{L})`, 'giu');
    busca.lastIndex = aPartirDe;
    return busca.exec(frase);
  }

  function fraseComTermo(frase, termo) {
    const p = el('p', 'frase');
    const pedacos = acharPalavra(frase, termo, 0) ? [termo] : termo.split(' ');
    let fim = 0;
    for (const pedaco of pedacos) {
      const achado = acharPalavra(frase, pedaco, fim);
      if (!achado) continue;
      p.append(frase.slice(fim, achado.index), el('mark', '', achado[0]));
      fim = achado.index + achado[0].length;
    }
    p.append(frase.slice(fim));
    return p;
  }

  function criarConteudo(contas, textos, { aoAbrir, aoTocarNoMarco }) {
    const { numero, contar } = textos;

    function azulejos({ frases, palavras, videos, revisados }, nota) {
      const dl = el('dl', 'numeros');
      const itens = [[frases, 'Frase minerada', 'Frases mineradas'], [palavras, 'palavra', 'palavras'],
        [videos, 'vídeo', 'vídeos'], [revisados, 'Cartão revisado', 'Cartões revisados']];
      itens.forEach(([quantos, um, varios], i) => {
        const caixa = el('div', i ? 'cartao' : 'cartao forte', el('dt', '', quantos === 1 ? um : varios), el('dd', '', numero(quantos)));
        if (!i && nota) caixa.prepend(el('dd', 'nota', nota));
        dl.append(caixa);
      });
      return dl;
    }

    function vazio(titulo, apoio, quantos) {
      const caixa = el('div', 'cartao vazio', el('strong', '', titulo), el('p', '', apoio));
      if (quantos) caixa.prepend(el('div', 'num', numero(quantos)));
      return caixa;
    }

    function diaSemFrases(dia, revisados) {
      if (revisados) return vazio(revisados === 1 ? 'Cartão revisado' : 'Cartões revisados', 'Dia só de revisão, sem Frases mineradas.', revisados);
      return vazio(dia === contas.hoje ? 'Nada registrado hoje até agora' : 'Nada registrado neste dia', 'Sem Frases mineradas e sem Cartões revisados.');
    }

    function itemDaFrase({ termo, frase, idioma, hora, cartao }) {
      const palavra = el('p', 'palavra', termo);
      const texto = fraseComTermo(frase, termo);
      palavra.lang = texto.lang = idioma === 'Russo' ? 'ru' : 'en';
      return el('li', '', palavra, texto, el('p', 'meta', `${hora} · ${cartao ? 'com Cartão' : 'sem Cartão'}`));
    }

    function cartaoDoVideo({ video, idioma, frases: quantas }, frases) {
      const topo = el('header', '', el('h3', '', video.replace(/ (?=\S+$)/, ' ')), el('span', '', `${idioma} · ${contar(quantas, 'Frase', 'Frases')}`));
      return el('article', 'cartao video', topo, el('ul', '', ...frases.filter(frase => frase.video === video).map(itemDaFrase)));
    }

    function avisoDoMarco(marco) {
      return el('p', 'cartao aviso', el('i', 'losango'), el('span', '', 'Neste dia você chegou a ', el('b', '', textos.nomeDoMarco(marco)), '.'));
    }

    function doDia(dia) {
      const { frases, revisados } = contas.registro(dia);
      const avisos = contas.marcos.filter(marco => marco.dia === dia).map(avisoDoMarco);
      if (!frases.length) return [...avisos, diaSemFrases(dia, revisados)];
      const resumo = contas.resumo({ de: dia, ate: dia });
      const emOrdem = [...frases].sort((a, b) => a.hora.localeCompare(b.hora));
      const videos = [...new Set(emOrdem.map(({ video }) => video))].map(nome => resumo.ranking.find(({ video }) => video === nome));
      return [...avisos, azulejos(resumo), el('div', 'videos', ...videos.map(video => cartaoDoVideo(video, emOrdem)))];
    }

    function nomeDaParte(tipo, parte) {
      if (tipo === 'dia') return [`${textos.nomeDaSemana(parte.de).slice(0, 3)} ${Number(parte.de.slice(8))}`, ''];
      if (tipo === 'mes') return [textos.maiuscula(textos.nomeDoMes(parte.de)), ''];
      const inteira = contas.periodo('semana', parte.de);
      const nome = parte.de === parte.ate ? textos.diaDoMes(parte.de) : `${textos.diaDoMes(parte.de)} a ${textos.diaDoMes(parte.ate)}`;
      if (inteira.de < parte.de) return [nome, `semana desde ${textos.curto(inteira.de)}`];
      return [nome, inteira.ate > parte.ate ? `semana até ${textos.curto(inteira.ate)}` : ''];
    }

    function linhaDaParte(tipo, parte, maior) {
      const { frases, revisados } = contas.resumo(parte);
      const [nome, apoio] = nomeDaParte(tipo, parte);
      const barra = el('i', '');
      barra.style.width = `${maior ? frases / maior * 100 : 0}%`;
      const botao = el('button', 'parte', el('span', 'parte-nome', nome, el('small', '', apoio)), el('span', 'barra', barra),
        el('b', '', numero(frases)), el('b', 'revisados', numero(revisados)));
      const lugar = tipo === 'dia' ? textos.porExtenso(parte.de) : textos.intervalo(parte);
      botao.type = 'button';
      botao.setAttribute('aria-label', `Abrir ${tipo === 'mes' ? nome : lugar}: ${contar(frases, 'Frase', 'Frases')}, ${contar(revisados, 'Cartão revisado', 'Cartões revisados')}`);
      botao.onclick = () => aoAbrir({ tipo, dia: parte.de });
      return el('li', '', botao);
    }

    function cartaoDasPartes(tipo, dia) {
      const { titulo, tipo: tipoDaParte } = PARTES[tipo];
      const partes = contas.partes(tipo, dia);
      const maior = Math.max(...partes.map(parte => contas.resumo(parte).frases));
      const topo = el('div', 'partes-topo', el('h3', '', titulo), el('span', '', 'Frases'), el('span', '', 'Revisados'));
      return el('section', 'cartao bloco', topo, el('ul', '', ...partes.map(parte => linhaDaParte(tipoDaParte, parte, maior))));
    }

    function cartaoDosVideos(ranking) {
      const linhas = ranking.slice(0, VIDEOS_NO_RANKING).map(({ video, idioma, frases }) => {
        const barra = el('i', '');
        barra.style.width = `${frases / ranking[0].frases * 100}%`;
        return el('li', 'do-ranking', el('span', 'parte-nome', video, el('small', '', idioma)), el('span', 'barra', barra), el('b', '', numero(frases)));
      });
      const resto = ranking.length - linhas.length;
      const bloco = el('section', 'cartao bloco', el('div', 'partes-topo dois', el('h3', '', 'Vídeos com mais Frases'), el('span', '', 'Frases')), el('ul', '', ...linhas));
      if (resto > 0) bloco.append(el('p', 'resto', `e mais ${contar(resto, 'vídeo', 'vídeos')}`));
      return bloco;
    }

    function notaDoAnterior(tipo, dia) {
      const anterior = ANTERIOR[tipo] && contas.vizinho(tipo, dia, -1);
      return anterior ? `${numero(contas.resumo(contas.periodo(tipo, anterior)).frases)} ${ANTERIOR[tipo]}` : '';
    }

    function doPeriodo(tipo, dia) {
      const resumo = contas.resumo(contas.periodo(tipo, dia));
      if (!resumo.diasComRegistro) return [vazio(NADA[tipo], 'Sem Frases mineradas e sem Cartões revisados.')];
      const blocos = [cartaoDasPartes(tipo, dia)];
      if (resumo.frases) blocos.push(cartaoDosVideos(resumo.ranking));
      return [azulejos(resumo, notaDoAnterior(tipo, dia)), el('div', 'blocos', ...blocos)];
    }

    function cartaoDoMarco(marco, escolhido) {
      const quando = marco.futuro ? textos.apoioDoMarco(marco)
        : `${textos.porExtenso(marco.dia)} · ${contar(contas.distancia(contas.desde, marco.dia), 'dia', 'dias')} depois da primeira Frase`;
      const botao = el('button', `cartao marco-cartao${marco.futuro ? ' futuro-marco' : ''}${escolhido ? ' forte' : ''}`,
        el('i', marco.futuro ? 'losango vazado' : 'losango'), el('b', '', numero(marco.alvo)), el('span', 'marco-nome', marco.nome), el('small', '', quando));
      botao.type = 'button';
      botao.dataset.cartaoDoMarco = marco.chave;
      if (escolhido) botao.setAttribute('aria-current', 'true');
      if (!marco.futuro) botao.append(el('span', 'ver', 'Ver o dia'));
      botao.onclick = () => aoTocarNoMarco(marco);
      return botao;
    }

    const dosMarcos = escolhido => [el('div', 'marcos', ...contas.marcos.map(marco => cartaoDoMarco(marco, marco === escolhido)))];

    return function mostrar({ tipo, dia, marco }) {
      const filhos = tipo === 'dia' ? doDia(dia) : tipo === 'marco' ? dosMarcos(marco) : doPeriodo(tipo, dia);
      document.getElementById('conteudo').replaceChildren(...filhos);
    };
  }

  raiz.criarConteudo = criarConteudo;
})(globalThis);
