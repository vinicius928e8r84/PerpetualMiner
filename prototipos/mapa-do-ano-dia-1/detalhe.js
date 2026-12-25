/* O que aparece embaixo do mapa: o dia, o período ou os marcos. */
const Detalhe = (() => {
  'use strict';

  const { NOMES, el, formatar, contar, hoje, desde, registro, marcos, marcoDoDia, periodo, diasDe, dataPorExtenso, data } = Ano;

  /* ---------- Dia ---------- */

  function doDia(n) {
    const marco = marcoDoDia(n);
    const faixa = marco && el('p', { class: 'bloco faixa-do-marco' }, el('i', { class: 'losango' }),
      el('strong', {}, `${marco.numero} ${marco.nome}`), el('span', {}, 'marco deste dia'));
    return [...(faixa ? [faixa] : []), ...registroDoDia(n)];
  }

  function registroDoDia(n) {
    const { revisados } = registro(n);
    const frases = [...registro(n).frases].sort((a, b) => a.hora.localeCompare(b.hora));

    if (!frases.length && !revisados) {
      return [quieto(null, n === hoje ? 'Nada registrado hoje, por enquanto.' : 'Nada registrado neste dia.',
        'Sem Frases mineradas nem revisão.')];
    }

    const revisao = numero('numero-revisados', 'Cartões revisados', revisados, 'no Anki');
    if (!frases.length) return [revisao, quieto('so-revisao', 'Dia só de revisão.', 'Sem Frases mineradas.')];

    const palavras = [...new Map(frases.map(f => [f.termo, f])).values()];

    return [
      numero('numero-frases', 'Frases mineradas', frases.length, viraramCartao(frases)),
      revisao,
      el('section', { class: 'bloco palavras' },
        el('h3', {}, palavras.length === 1 ? 'Palavra' : 'Palavras'),
        el('ul', {}, ...palavras.map(f => el('li', { lang: idioma(f) }, f.termo)))),
      el('ul', { class: 'bloco falas', 'aria-label': 'Frases' }, ...frases.map(f => el('li', { class: 'fala' },
        el('time', {}, f.hora),
        el('p', { class: 'frase', lang: idioma(f) }, ...destacar(f.frase, f.termo)),
        el('p', { class: 'fonte' },
          el('span', { class: 'video', lang: idioma(f) }, f.video),
          el('span', { class: 'extra' }, f.cartao ? f.idioma : `${f.idioma} · sem Cartão`))))),
    ];
  }

  const numero = (classe, titulo, valor, sub) => el('section', { class: `bloco ${classe} numero` },
    el('h3', {}, titulo),
    el('p', { class: 'valor' }, formatar(valor)),
    el('p', { class: 'sub' }, sub));

  const quieto = (marca, titulo, texto) => el('p', { class: 'bloco quieto' },
    el('i', { class: marca }), el('strong', {}, titulo), el('span', {}, texto));

  function viraramCartao(frases) {
    const v = frases.filter(f => f.cartao).length;
    if (!v) return 'sem Cartão';
    if (v === frases.length) return v === 1 ? 'virou Cartão' : 'todas viraram Cartões';
    return contar(v, 'virou Cartão', 'viraram Cartões');
  }

  const idioma = f => ({ 'Inglês': 'en', 'Russo': 'ru' })[f.idioma] || null;

  /* Marca a palavra dentro da frase. "tipped off" vem partido em "tipped him off": marca os dois pedaços. */
  function destacar(frase, termo) {
    const minuscula = frase.toLowerCase();
    const alvos = minuscula.includes(termo.toLowerCase()) ? [termo] : termo.split(' ');
    const partes = [];
    let fim = 0;
    for (const alvo of alvos) {
      const i = minuscula.indexOf(alvo.toLowerCase(), fim);
      if (i < 0) continue;
      partes.push(frase.slice(fim, i), el('mark', {}, frase.slice(i, i + alvo.length)));
      fim = i + alvo.length;
    }
    return [...partes, frase.slice(fim)];
  }


  /* ---------- Semana, mês e ano ---------- */

  function contas(dias) {
    const frases = dias.flatMap(n => registro(n).frases);
    return {
      frases,
      mineradas: frases.length,
      cartoes: frases.filter(f => f.cartao).length,
      revisados: dias.reduce((t, n) => t + registro(n).revisados, 0),
      ativos: dias.filter(n => registro(n).frases.length || registro(n).revisados).length,
    };
  }

  /* Período que ainda corre não se compara com um inteiro: mostra só quanto teve o outro. */
  function comparar(tipo, { de, ate }, agora, antes) {
    if (tipo === 'ano') return `desde ${dataPorExtenso(desde).split(', ')[1]}`;
    const nome = NOMES[tipo];
    const artigo = tipo === 'mes' ? 'o' : 'a';
    if (de - 1 < desde) return tipo === 'mes' ? 'primeiro mês' : 'primeira semana';
    if (ate > hoje) return `${formatar(antes)} n${artigo} ${nome} anterior inteir${artigo}`;
    if (agora === antes) return `igual ${artigo === 'o' ? 'ao' : 'à'} ${nome} anterior`;
    const sobe = agora > antes;
    return el('span', { class: sobe ? 'sobe' : null }, `${sobe ? '↑' : '↓'} ${formatar(Math.abs(agora - antes))} sobre ${artigo} ${nome} anterior`);
  }

  function doPeriodo(tipo, n) {
    const p = periodo(tipo, n);
    const dias = diasDe(p);
    const agora = contas(dias);
    const antes = contas(p.de - 1 < desde ? [] : diasDe(periodo(tipo, p.de - 1)));
    const blocos = [
      numero('numero-frases', 'Frases mineradas', agora.mineradas, comparar(tipo, p, agora.mineradas, antes.mineradas)),
      numero('numero-revisados', 'Cartões revisados', agora.revisados, comparar(tipo, p, agora.revisados, antes.revisados)),
      numero('', 'Viraram Cartões', agora.cartoes, `de ${contar(agora.mineradas, 'Frase', 'Frases')}`),
      numero('', 'Dias de estudo', `${agora.ativos} de ${dias.length}`, p.ate > hoje ? 'até hoje' : 'com Frase ou revisão'),
    ];
    if (agora.mineradas) blocos.push(maisMinerados(agora.frases), palavrasDoPeriodo(agora.frases));
    return blocos;
  }

  function maisMinerados(frases) {
    const fontes = new Map();
    for (const f of frases) {
      const nome = f.video.split(' · ')[0];
      const fonte = fontes.get(nome) || { nome, total: 0, idioma: f.idioma, lang: idioma(f) };
      fonte.total++;
      fontes.set(nome, fonte);
    }
    const lista = [...fontes.values()].sort((a, b) => b.total - a.total);
    return el('section', { class: 'bloco metade' }, el('h3', {}, 'Mais minerados'),
      el('ul', { class: 'fontes' }, ...lista.map(f => el('li', {},
        el('span', { class: 'fonte-nome' }, el('b', { lang: f.lang }, f.nome), el('small', {}, f.idioma)),
        el('span', { class: 'barra' }, el('i', { style: `width:${100 * f.total / lista[0].total}%` })),
        el('span', { class: 'fonte-total' }, formatar(f.total))))));
  }

  const CABEM = 18;

  function palavrasDoPeriodo(frases) {
    const palavras = [...new Map([...frases].reverse().map(f => [f.termo, f])).values()];
    const sobra = palavras.length - CABEM;
    return el('section', { class: 'bloco metade palavras' },
      el('h3', {}, contar(palavras.length, 'Palavra', 'Palavras')),
      el('ul', {}, ...palavras.slice(0, CABEM).map(f => el('li', { lang: idioma(f) }, f.termo)),
        ...(sobra > 0 ? [el('li', { class: 'sobra' }, `e mais ${sobra}`)] : [])));
  }


  /* ---------- Marcos ---------- */

  function dosMarcos(escolhido, aoAbrir) {
    return marcos.map((marco, i) => {
      const alcancado = marco.dia !== null;
      const cartao = el(alcancado ? 'button' : 'section', {
        class: `bloco numero cartao-do-marco${i === escolhido ? ' escolhido' : ''}`, 'data-futuro': alcancado ? null : '',
      },
      el('span', { class: 'marco-nome' }, el('i', { class: 'losango' }), marco.nome),
      el('span', { class: 'valor' }, marco.numero),
      el('span', { class: 'sub' }, alcancado ? dataPorExtenso(marco.dia) : `${contar(marco.quando - hoje, 'dia', 'dias')} para chegar, em ${dataPorExtenso(marco.quando).split(', ')[1]} de ${data(marco.quando).getUTCFullYear()}`));
      if (alcancado) {
        cartao.type = 'button';
        cartao.append(el('span', { class: 'ver-dia' }, 'Ver o dia'));
        cartao.addEventListener('click', () => aoAbrir(marco.dia));
      }
      return cartao;
    });
  }

  return { doDia, doPeriodo, dosMarcos };
})();
