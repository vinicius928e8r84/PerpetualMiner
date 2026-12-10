'use strict';
const fmt = (n) => n.toLocaleString('pt-BR').replace('.', '<span class="milhar">.</span>');
const $ = (s, raiz = document) => raiz.querySelector(s);
const cristal = (tam) => `<svg class="cristal" width="${tam}" height="${tam}" viewBox="26 10 76 108" aria-hidden="true">
  <polygon points="64,14 64,114 38,92 38,36" fill="var(--cristal-a)"/><polygon points="64,14 90,36 90,92 64,114" fill="var(--cristal-b)"/>
  <polygon points="64,14 90,36 64,46 38,36" fill="var(--cristal-c)"/><rect x="30" y="68" width="68" height="10" fill="var(--corte, var(--veio-surface))"/></svg>`;
const marca = () => `<span class="marca-linha">${cristal(22)}<span>Perpetual<b>Miner</b></span></span>`;
const barras = (lista) => {
  const maior = Math.max(...lista.map(([, n]) => n));
  return `<div class="barras">${lista.map(([nome, n]) => `<div class="barra-linha"><span>${nome}</span>
    <span class="barra-trilho"><span class="barra-cheio" style="display:block;width:${(n / maior * 100).toFixed(1)}%"></span></span>
    <span class="num">${fmt(n)}</span></div>`).join('')}</div>`;
};
const pilhaAnki = () => {
  const a = D.anki;
  return `<div class="pilha"><i class="maduro" style="flex:${a.maduro}"></i><i class="recente" style="flex:${a.recente}"></i><i class="novo" style="flex:${a.novo}"></i></div>
  <div class="pilha-rotulos"><span><i class="ponto"></i>Maduro <b class="num">${a.maduro}</b></span><span><i class="ponto recente"></i>Recente <b class="num">${a.recente}</b></span><span><i class="ponto novo"></i>Novo <b class="num">${a.novo}</b></span></div>`;
};
let relogioDoToast;
function avisar(texto) {
  const t = $('#toast');
  t.textContent = texto;
  t.classList.add('visivel');
  clearTimeout(relogioDoToast);
  relogioDoToast = setTimeout(() => t.classList.remove('visivel'), 2600);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-finge]');
  if (b) avisar(b.dataset.finge);
});

const ANO = gerarAno();
const melhorMes = D.meses.indexOf(Math.max(...D.meses));

/* ---------- Retrospectiva A ---------- */
let mostrarQuadro = null;
function montarQuadros() {
  const maiorMes = Math.max(...D.meses);
  const quadros = [
    `<div class="quadro quadro--capa" style="--corte:var(--veio-surface)">${cristal(120)}<div class="ano">${D.ano}</div><h2>Seu ano minerado</h2><p class="mudo">Perfil de teste · toque para começar</p></div>`,
    `<div class="quadro"><p class="legenda">Você minerou</p><div class="numerao">${fmt(D.frases)}</div><h2>Frases em ${D.ano}</h2><p class="mudo">Com <b class="ouro num">${fmt(D.termosNovos)}</b> Termos novos, em <b class="ouro num">${D.diasAtivos}</b> dias diferentes. A primeira foi em 3 de janeiro.</p></div>`,
    `<div class="quadro"><p class="legenda">Seus Idiomas</p><h2>Dois Idiomas, um na frente</h2>${barras(D.idiomas)}<p class="mudo">O russo foi o que mais cresceu: de <b class="ouro num">9</b> Frases em janeiro para <b class="ouro num">61</b> em novembro.</p></div>`,
    `<div class="quadro"><p class="legenda">O que você mais minerou</p><h2>Uma série ficou na frente</h2>${barras(D.titulos)}<p class="mudo">Séries, filmes e canais (aqui, nomes de teste). Na imagem para mostrar, o nome só aparece se você deixar.</p></div>`,
    `<div class="quadro"><p class="legenda">Seu melhor mês</p><h2>Novembro: <span class="ouro num">${D.meses[melhorMes]}</span> Frases</h2>
      <div class="meses">${D.meses.map((n, i) => `<div class="mes${i === melhorMes ? ' melhor' : ''}"><i style="height:${(n / maiorMes * 100).toFixed(0)}%"></i>${D.nomesDosMeses[i][0].toUpperCase()}</div>`).join('')}</div>
      <p class="mudo"><b class="ouro num">${ANO.sequencia}</b> dias seguidos minerando, de 1 a 23 de novembro. Melhor dia: ${D.melhorDia.quando}, <b class="num">${D.melhorDia.frases}</b> Frases.</p></div>`,
    `<div class="quadro"><p class="legenda">E virou memória</p><div class="numerao">${fmt(D.cartoes)}</div><h2>Cartões no Anki</h2><div>${pilhaAnki()}</div>
      <p class="mudo"><b class="ouro num">${D.anki.maduro}</b> já são Maduros: você lembra deles por mais de 21 dias. <br><b class="ouro num">${D.doEstudo.amadureceram}</b> amadureceram em ${D.ano}, em <b class="num">${D.doEstudo.diasDeEstudo}</b> dias de estudo. ${SELO_DAS_REVISOES}</p></div>`,
    `<div class="quadro"><p class="legenda">Para mostrar</p><h2>Seu ${D.ano} numa imagem</h2>
      <div class="cartao-mostrar" style="--corte:var(--veio-bg)"><div style="display:flex;justify-content:space-between;align-items:center">${marca()}<span class="num mudo">${D.ano}</span></div><div class="corte"></div>
      <div class="grade"><span><b>${fmt(D.frases)}</b>Frases</span><span><b>${fmt(D.termosNovos)}</b>Termos novos</span><span><b>${fmt(D.cartoes)}</b>Cartões no Anki</span><span><b>${D.anki.maduro}</b>palavras Maduras</span></div><span class="mudo">${D.idiomas.map(([i]) => i).join(" · ")}<span id="serie-na-imagem" hidden> · mais minerada: ${D.titulos[0][0]}</span></span></div>
      <label class="deixar"><input type="checkbox" id="deixar-serie"> Mostrar o nome da série mais minerada</label>
      <p class="mudo" style="font-size:12.5px">A imagem nasce neste computador. Nenhuma Frase sua vai nela.</p></div>`,
  ];
  const el = $('#quadros');
  el.innerHTML = `<div class="quadros-veio">${quadros.map(() => '<i></i>').join('')}</div>${quadros.join('')}
    <div class="quadros-toque"><button data-passo="-1" aria-label="Quadro anterior"></button><button data-passo="1" aria-label="Próximo quadro"></button></div>
    <div class="quadros-pe"><span class="num mudo" id="quadros-conta"></span><span id="quadros-acoes"></span></div>`;
  let atual = 0;
  const lista = [...el.querySelectorAll('.quadro')];
  const pontos = [...el.querySelectorAll('.quadros-veio i')];
  const mostrar = (i) => {
    atual = Math.max(0, Math.min(lista.length - 1, i));
    lista.forEach((q, n) => q.classList.toggle('ativo', n === atual));
    pontos.forEach((p, n) => p.classList.toggle('visto', n <= atual));
    $('#quadros-conta').textContent = `${atual + 1}/${lista.length}`;
    $('#quadros-acoes').innerHTML = atual === lista.length - 1
      ? '<button class="botao botao--fantasma" data-recomecar>Ver de novo</button> <button class="botao botao--primario" data-finge="No protótipo nada é baixado: aqui a imagem seria gerada neste computador.">Baixar imagem</button>'
      : '';
  };
  el.addEventListener('change', (e) => { if (e.target.id === 'deixar-serie') $('#serie-na-imagem').hidden = !e.target.checked; });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-recomecar]')) return mostrar(0);
    const b = e.target.closest('[data-passo]');
    if (b) mostrar(atual + Number(b.dataset.passo));
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); mostrar(atual + 1); }
    if (e.key === 'ArrowLeft') mostrar(atual - 1);
  });
  mostrarQuadro = mostrar;
  mostrar(0);
}

/* ---------- Retrospectiva B ---------- */
const tresBlocos = () => `<div class="poster-tres">
    <div><h3>Idiomas</h3>${barras(D.idiomas)}</div>
    <div><h3>Mais minerados</h3>${barras(D.titulos)}</div>
    <div><h3>No Anki hoje · <span class="num">${fmt(D.cartoes)}</span> Cartões</h3>${pilhaAnki()}
      <p style="margin:10px 0 0;font-size:12.5px"><b class="ouro num">${D.doEstudo.amadureceram}</b> amadureceram em ${D.ano} · <b class="num">${D.doEstudo.diasDeEstudo}</b> dias de estudo<br>${SELO_DAS_REVISOES}</p></div>
  </div>`;

function montarMes() {
  const dias = ANO.dias.filter((dia) => dia.m === MES.indice);
  $('#do-mes').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;--corte:var(--veio-surface)">${marca()}<span class="legenda">${MES.nome} de ${D.ano} · perfil de teste</span></div>
    <h2>${MES.nome}: <span class="ouro num">${MES.frases}</span> Frases, seu melhor mês até aqui.</h2>
    <div><div class="calor calor--mes" aria-label="O mês dia a dia">${dias.map((dia) => `<i class="n${dia.nivel}" title="dia ${dia.d}"></i>`).join('')}</div>
      <p style="margin:10px 0 0"><b class="ouro num">${MES.diasAtivos}</b> dias com mineração · <b class="ouro num">${ANO.sequencia}</b> seguidos · melhor dia: ${D.melhorDia.quando}, <b class="num">${D.melhorDia.frases}</b> Frases</p></div>
    <div class="mes-numeros"><span><b>${MES.termosNovos}</b>Termos novos</span><span><b>${MES.cartoes}</b>Cartões no Anki</span><span><b>${D.anki.maduro}</b>palavras Maduras hoje</span><span><b>${MES.amadureceram}</b>amadureceram no mês ${SELO_DAS_REVISOES}</span></div>
    <p style="margin:0">Mais minerada: <b class="ouro">${MES.titulo[0]}</b>, <b class="num">${MES.titulo[1]}</b> Frases.</p>
    <div class="poster-pe"><span class="mudo" style="font-size:12.5px">${MES.desde} A imagem nasce neste computador; nenhuma Frase vai nela.</span>
      <button class="botao botao--primario" data-finge="No protótipo nada é baixado: aqui o mês viraria uma imagem.">Baixar imagem</button></div>`;
}

function montarPoster() {
  const inicio = (new Date(D.ano, 0, 1).getDay() + 6) % 7;
  const celulas = '<i class="v"></i>'.repeat(inicio) + ANO.dias.map((x) => `<i class="n${x.nivel}" title="${x.d} ${D.nomesDosMeses[x.m]}"></i>`).join('');
  $('#poster').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;--corte:var(--veio-surface)">${marca()}<span class="legenda">A lavra de ${D.ano} · perfil de teste</span></div>
    <h2>Em ${D.ano} você minerou <span class="ouro num">${fmt(D.frases)}</span> Frases em <span class="ouro num">${D.idiomas.length}</span> Idiomas.</h2>
    <div><div class="calor" aria-label="O ano dia a dia">${celulas}</div>
      <div class="calor-meses">${D.nomesDosMeses.map((m) => `<span>${m}</span>`).join('')}</div>
      <p style="margin:10px 0 0"><b class="ouro num">${fmt(D.termosNovos)}</b> Termos novos · <b class="ouro num">${D.diasAtivos}</b> dias com mineração · maior sequência: <b class="ouro num">${ANO.sequencia}</b> dias (1 a 23 de novembro) · melhor mês: novembro, <b class="num">${D.meses[melhorMes]}</b> Frases</p></div>
    ${tresBlocos()}
    <div class="poster-pe"><span class="mudo" style="font-size:12.5px">${D.desde} A imagem nasce neste computador; nenhuma Frase vai nela.</span>
      <button class="botao botao--primario" data-finge="No protótipo nada é baixado: aqui esta página viraria uma imagem.">Baixar imagem</button></div>`;
}

/* ---------- Retrospectiva C ---------- */
function montarCorte() {
  const L = 760, faixa = 44, topo = 14, meio = L / 2, maior = Math.max(...D.meses), larguraMax = 250;
  const A = topo + faixa * 12 + 14;
  const meia = D.meses.map((n) => 10 + (n / maior) * (larguraMax / 2));
  const yDe = (i) => topo + faixa * i + faixa / 2;
  const esquerda = meia.map((w, i) => `${(meio - w).toFixed(1)},${yDe(i)}`);
  const direita = meia.map((w, i) => `${(meio + w).toFixed(1)},${yDe(i)}`).reverse();
  const forma = [`${meio - 6},${topo}`, ...esquerda, `${meio - 14},${A - 8}`, `${meio + 14},${A - 8}`, ...direita, `${meio + 6},${topo}`].join(' ');
  const marcos = { 2: '100ª Frase', 6: '500ª Frase', 10: '1.000ª Frase' };
  const linhas = D.meses.map((n, i) => {
    const y = yDe(i);
    const marco = marcos[i]
      ? `<rect x="${meio - 7}" y="${y - 7}" width="14" height="14" rx="2" transform="rotate(45 ${meio} ${y})" fill="var(--veio-bg)" stroke="var(--veio-accent)" stroke-width="2.5"/>
         <text class="marco" x="${meio + meia[i] + 18}" y="${y + 4}">◆ ${marcos[i]}</text>` : '';
    const extra = i === melhorMes ? `<text class="marco" x="${meio + meia[i] + 18}" y="${y + 20}">melhor mês · ${ANO.sequencia} dias seguidos</text>` : '';
    return `<rect x="0" y="${topo + faixa * i}" width="${L}" height="${faixa}" fill="var(--rocha-${i % 2 ? 1 : 2})"/>
      <text x="18" y="${y + 4}">${D.nomesDosMeses[i]}</text><text class="n" x="64" y="${y + 4}">${n}</text>@@${marco}${extra}`;
  });
  const fundo = linhas.map((l) => l.split('@@')[0]).join('');
  const porCima = linhas.map((l) => l.split('@@')[1]).join('');
  $('#corte').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;--corte:var(--veio-surface)">${marca()}<span class="legenda">${D.ano} · perfil de teste</span></div>
    <h2>O veio que você abriu em ${D.ano}: <span class="ouro num">${fmt(D.frases)}</span> Frases.</h2>
    <p class="mudo" style="margin:0">Cada faixa é um mês. Quanto mais você minerou, mais largo o veio.</p>
    <svg class="corte-svg" viewBox="0 0 ${L} ${A}" role="img" aria-label="Frases mineradas por mês, de janeiro a dezembro">
      <rect width="${L}" height="${A}" fill="var(--rocha-2)"/>${fundo}
      <polygon class="veio-forma" points="${forma}"/>${porCima}
    </svg>
    ${tresBlocos()}
    <div class="poster-pe"><span class="mudo" style="font-size:12.5px">${D.desde} A imagem nasce neste computador; nenhuma Frase vai nela.</span>
      <button class="botao botao--primario" data-finge="No protótipo nada é baixado: aqui o veio viraria uma imagem.">Baixar imagem</button></div>`;
}

/* ---------- Relatório da semana ---------- */
function variantesDaSemana() {
  const S = SEMANA, delta = S.frases - S.anterior;
  const sugestao = `<span><b>Sugestão:</b> ${S.sugestao}</span>`;
  const porIdioma = S.idiomas.map(([idioma, frases, cartoes, maduras]) => `<span class="chip">${idioma} · <b>${frases}</b> Frases · <b>${cartoes}</b> Cartões · <b>${maduras}</b> Maduras</span>`).join('');
  return {
    1: `<div class="semana">
        <div class="semana-cab"><span class="legenda">Sua semana · ${S.periodo}</span><button class="botao botao--fantasma" style="padding:2px 8px" data-ir="retro-mes">Ver novembro inteiro</button></div>
        <div class="semana-tres">
          <span><b>${S.frases}</b>Frases mineradas<br><span class="delta">▲ ${delta} a mais que na semana passada</span></span>
          <span><b>${S.cartoes}</b>Cartões chegaram ao Anki</span>
          <span><b>${S.maduras}</b>palavras Maduras hoje</span></div>
        <div class="semana-idiomas">${porIdioma}</div>
        <div class="semana-pe">${sugestao}</div>
      </div>`,
    2: `<div class="conversa">
        <div class="fala" style="--corte:var(--veio-bg)">${cristal(30)}<div class="balao"><span class="legenda" style="display:block;margin-bottom:4px">Sua semana · ${S.periodo}</span>
          Semana boa: <b>${S.frases}</b> Frases, <b>${delta}</b> a mais que na passada. <b>${S.cartoes}</b> viraram Cartão no Anki, e você já tem <b>${S.maduras}</b> palavras Maduras.
          <span style="display:block;margin-top:8px;font-size:13.5px">${sugestao}</span></div></div>
        <div class="perguntas">${Object.keys(RESPOSTAS_FIXAS).map((p) => `<button class="chip" data-pergunta="${p}">${p}</button>`).join('')}</div>
      </div>`,
    3: `<div class="faixa"><span class="legenda">Sua semana</span><span><b class="ouro num">${S.frases}</b> Frases <span class="delta">▲ ${delta}</span></span><span><b class="num">${S.cartoes}</b> Cartões</span><span><b class="num">${S.maduras}</b> Maduras</span>
        <button class="botao" data-finge="No protótipo: aqui abriria a sugestão da semana (${S.sugestao})">Ver a sugestão</button><button class="botao botao--fantasma" style="margin-left:0;padding:6px 8px" aria-label="Fechar" data-fechar>✕</button></div>`,
  };
}

function responderPergunta(painel, botao) {
  const pergunta = botao.dataset.pergunta;
  botao.remove();
  $('.perguntas', painel).insertAdjacentHTML('beforebegin',
    `<div class="fala fala--pessoa"><div class="balao">${pergunta}</div></div>
     <div class="fala" style="--corte:var(--veio-bg)">${cristal(30)}<div class="balao">${RESPOSTAS_FIXAS[pergunta]}<span class="fixo">resposta fixa do protótipo, sem IA</span></div></div>`);
}

function montarPainel(el) {
  el.innerHTML = `<aside class="painel-lado" style="--corte:var(--veio-surface)"><div style="padding:0 6px 12px">${marca()}</div>
      <span class="item atual">Frases</span><span class="item">Conexão com o Anki</span><span class="item">Configurações</span></aside>
    <div class="painel-corpo"><h1>Frases</h1>${variantesDaSemana()[el.dataset.variante]}
      ${FRASES_DE_TESTE.map(([f, de]) => `<div class="frase"><span>${f}</span><small>${de}</small></div>`).join('')}</div>`;
  el.addEventListener('click', (e) => {
    const pergunta = e.target.closest('[data-pergunta]');
    if (pergunta) responderPergunta(el, pergunta);
    const fechar = e.target.closest('[data-fechar]');
    if (fechar) fechar.closest('.faixa').remove();
    const ir = e.target.closest('[data-ir]');
    if (ir) abrir(ir.dataset.ir);
  });
}

/* ---------- navegação do protótipo ---------- */
function abrir(id) {
  if (!document.getElementById(id)) id = 'retro-a';
  document.querySelectorAll('.tela').forEach((t) => t.classList.toggle('ativa', t.id === id));
  document.querySelectorAll('.proto-aba[data-tela]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tela === id)));
  if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
  if (id === 'retro-a') { if (mostrarQuadro) mostrarQuadro(0); else montarQuadros(); }
  if (id === 'retro-b') montarPoster();
  if (id === 'retro-mes') montarMes();
  if (id === 'retro-c') montarCorte();
}
document.querySelectorAll('.proto-aba[data-tela]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.tela)));
$('#trocar-tema').addEventListener('click', (e) => {
  const claro = document.documentElement.dataset.tema !== 'claro';
  document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
  e.currentTarget.textContent = claro ? 'Tema escuro' : 'Tema claro';
});
document.querySelectorAll('.painel').forEach(montarPainel);
window.addEventListener('hashchange', () => abrir(location.hash.slice(1)));
abrir(location.hash.slice(1) || 'retro-a');
