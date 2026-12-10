'use strict';
const NOTA_DA_IMAGEM = 'A imagem nasce neste computador; nenhuma Frase vai nela.';
const cabecalho = (legenda) => `<div class="cabecalho" style="--corte:var(--veio-surface)">${marca()}<span class="legenda">${legenda}</span></div>`;
const peDaPagina = (desde, imagem) => `<div class="poster-pe"><span class="mudo apoio">${desde} ${NOTA_DA_IMAGEM}</span>
  <button class="botao botao--primario" data-imagem="${imagem}">Baixar imagem</button></div>`;
const diaMaisForte = () => `dia mais forte: ${D.melhorDia.quando}, <b class="num">${D.melhorDia.frases}</b> Frases`;

function quadrosDoAno(imagem) {
  const maiorMes = Math.max(...D.meses);
  const [numero, rotulo] = total(D.frases, D.termosNovos);
  const apoio = comTotal()
    ? `Com <b class="ouro num">${fmt(D.termosNovos)}</b> Termos novos, em <b class="ouro num">${D.diasAtivos}</b> dias diferentes. A primeira foi em 3 de janeiro.`
    : `Em <b class="ouro num">${D.diasAtivos}</b> dias diferentes. O primeiro foi em 3 de janeiro.`;
  return [
    `<div class="quadro quadro--capa" style="--corte:var(--veio-surface)">${cristal(120)}<div class="ano">${D.ano}</div><h2>Seu ano minerado</h2><p class="mudo">Perfil de teste · toque para começar</p></div>`,
    `<div class="quadro"><p class="legenda">Você minerou</p><div class="numerao">${fmt(numero)}</div><h2>${rotulo} em ${D.ano}</h2><p class="mudo">${apoio}</p></div>`,
    `<div class="quadro"><p class="legenda">Seus Idiomas</p><h2>Dois Idiomas, um na frente</h2>${barras(idiomasEmBarras())}<p class="mudo">O russo foi o que mais cresceu: de <b class="ouro num">9</b> Frases em janeiro para <b class="ouro num">61</b> em novembro.</p></div>`,
    `<div class="quadro"><p class="legenda">O que você mais minerou</p><h2>Uma série ficou na frente</h2>${barras(D.titulos)}<p class="mudo">Séries, filmes e canais (aqui, nomes de teste). Na imagem para mostrar, o nome só aparece se você deixar.</p></div>`,
    `<div class="quadro"><p class="legenda">Como você minerou</p><h2>Você escolheu <span class="ouro num">${porCento(D.comoMinerou)}%</span> das Frases</h2><div>${pilhaDeComoMinerou(D.comoMinerou)}</div><p class="mudo">O resto a Mineração automática trouxe enquanto você assistia.</p></div>`,
    `<div class="quadro"><p class="legenda">Seu mês mais forte</p><h2>Novembro: <span class="ouro num">${D.meses[melhorMes]}</span> Frases</h2>
      <div class="meses">${D.meses.map((n, i) => `<div class="mes${i === melhorMes ? ' melhor' : ''}"><i style="height:${(n / maiorMes * 100).toFixed(0)}%"></i>${D.nomesDosMeses[i][0].toUpperCase()}</div>`).join('')}</div>
      <p class="mudo"><b class="ouro num">${ANO.sequencia}</b> dias seguidos minerando, de 1 a 23 de novembro. O ${diaMaisForte()}.</p></div>`,
    `<div class="quadro"><p class="legenda">E virou memória</p><div class="numerao">${fmt(D.cartoes)}</div><h2>Cartões no Anki</h2><div>${pilhaAnki()}</div>
      <p class="mudo"><b class="ouro num">${D.anki.maduro}</b> já são palavras Maduras: você lembra delas por 21 dias ou mais.</p></div>`,
    `<div class="quadro"><p class="legenda">Seu estudo no Anki</p><div class="numerao">${D.doEstudo.amadureceram}</div><h2>palavras amadureceram em ${D.ano}</h2>
      <p class="mudo">Em <b class="ouro num">${D.doEstudo.diasDeEstudo}</b> dias de estudo e <b class="ouro num">${fmt(D.doEstudo.revisoes)}</b> revisões.</p><p>${SELO_DAS_REVISOES}</p></div>`,
    `<div class="quadro"><p class="legenda">Para mostrar</p><h2>Seu ${D.ano} numa imagem</h2>${moldeDaImagem(imagem)}<p class="mudo apoio">${NOTA_DA_IMAGEM}</p></div>`,
  ];
}

let quadroAtual = 0;
const palcoDosQuadros = () => $('.tela.ativa .quadros');
function mostrarQuadro(i) {
  const el = palcoDosQuadros();
  const lista = [...el.querySelectorAll('.quadro')];
  quadroAtual = Math.max(0, Math.min(lista.length - 1, i));
  const fim = quadroAtual === lista.length - 1;
  lista.forEach((q, n) => q.classList.toggle('ativo', n === quadroAtual));
  [...el.querySelectorAll('.quadros-veio i')].forEach((p, n) => p.classList.toggle('visto', n <= quadroAtual));
  $('.quadros-conta', el).textContent = `${quadroAtual + 1}/${lista.length}`;
  $('.quadros-acoes', el).innerHTML = fim
    ? '<button class="botao botao--fantasma" data-quadro="0">Ver de novo</button> <button class="botao botao--primario" data-baixar=".tela.ativa .quadros">Baixar imagem</button>'
    : `<button class="botao botao--fantasma" data-quadro="${lista.length - 1}">Pular para a imagem</button>`;
  if (fim) pintarImagem($('canvas', el));
}

function montarQuadros(imagem) {
  const quadros = quadrosDoAno(imagem);
  palcoDosQuadros().innerHTML = `<div class="quadros-veio">${quadros.map(() => '<i></i>').join('')}</div>${quadros.join('')}
    <div class="quadros-toque"><button data-passo="-1" aria-label="Quadro anterior"></button><button data-passo="1" aria-label="Próximo quadro"></button></div>
    <div class="quadros-pe"><span class="num mudo quadros-conta"></span><span class="quadros-acoes"></span></div>`;
  mostrarQuadro(0);
}

function aoClicarNosQuadros(e) {
  const salto = e.target.closest('[data-quadro]');
  const passo = e.target.closest('[data-passo]');
  if (salto) mostrarQuadro(Number(salto.dataset.quadro));
  else if (passo) mostrarQuadro(quadroAtual + Number(passo.dataset.passo));
}
function aoTeclarNosQuadros(e) {
  if (e.target.matches('input')) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); mostrarQuadro(quadroAtual + 1); }
  if (e.key === 'ArrowLeft') mostrarQuadro(quadroAtual - 1);
}
document.querySelectorAll('.quadros').forEach((el) => {
  el.addEventListener('click', aoClicarNosQuadros);
  el.addEventListener('keydown', aoTeclarNosQuadros);
});

const tresBlocos = () => `<div class="poster-tres">
    <div><h3>Idiomas</h3>${barras(idiomasEmBarras())}</div>
    <div><h3>Mais minerados</h3>${barras(D.titulos)}</div>
    <div><h3>No Anki hoje · <span class="num">${fmt(D.cartoes)}</span> Cartões</h3>${pilhaAnki()}
      <p class="apoio bloco-estudo">Em ${D.ano}: ${linhaDoEstudo(D.doEstudo)}</p></div>
  </div>`;

function montarPoster() {
  const [numero, rotulo] = total(D.frases, D.termosNovos);
  const inicio = (new Date(D.ano, 0, 1).getDay() + 6) % 7;
  const celulas = '<i class="v"></i>'.repeat(inicio) + ANO.dias.map((x) => `<i class="n${x.nivel}" title="${x.d} ${D.nomesDosMeses[x.m]}"></i>`).join('');
  const termos = comTotal() ? `<b class="ouro num">${fmt(D.termosNovos)}</b> Termos novos · ` : '';
  $('#poster').innerHTML = `${cabecalho(`A lavra de ${D.ano} · perfil de teste`)}
    <h2>Em ${D.ano} você minerou <span class="ouro num">${fmt(numero)}</span> ${rotulo} em <span class="ouro num">${D.idiomas.length}</span> Idiomas.</h2>
    <div><div class="calor-rolo"><div class="calor" aria-label="O ano dia a dia">${celulas}</div>
      <div class="calor-meses">${D.nomesDosMeses.map((m) => `<span>${m}</span>`).join('')}</div></div>
      <p class="linha">${termos}<b class="ouro num">${D.diasAtivos}</b> dias com mineração · maior sequência: <b class="ouro num">${ANO.sequencia}</b> dias (1 a 23 de novembro) · ${diaMaisForte()}</p>
      <p class="linha">${linhaDeComoMinerou(D.comoMinerou)}</p></div>
    ${tresBlocos()}
    ${peDaPagina(D.desde, 'retro-b')}`;
}

function montarMes() {
  const [numero, rotulo] = total(MES.frases, MES.termosNovos);
  const dias = ANO.dias.filter((dia) => dia.m === MES.indice);
  const termos = comTotal() ? `<span><b>${MES.termosNovos}</b>Termos novos</span>` : '';
  $('#do-mes').innerHTML = `${cabecalho(`${MES.nome} de ${D.ano} · perfil de teste`)}
    <h2>${MES.nome}: <span class="ouro num">${numero}</span> ${rotulo}, seu mês mais forte até aqui.</h2>
    <div><div class="calor calor--mes" aria-label="O mês dia a dia">${dias.map((dia) => `<i class="n${dia.nivel}" title="dia ${dia.d}"></i>`).join('')}</div>
      <p class="linha"><b class="ouro num">${MES.diasAtivos}</b> dias com mineração · <b class="ouro num">${ANO.sequencia}</b> seguidos · ${diaMaisForte()}</p></div>
    <div class="mes-numeros">${termos}<span><b>${MES.cartoes}</b>Cartões no Anki</span><span><b>${D.anki.maduro}</b>palavras Maduras hoje</span>
      <span><b>${MES.amadureceram}</b>amadureceram no mês</span><span><b>${MES.diasDeEstudo}</b>dias de estudo, ${fmt(MES.revisoes)} revisões ${SELO_DAS_REVISOES}</span></div>
    <p class="linha">Mais minerada: <b class="ouro">${MES.titulo[0]}</b>, <b class="num">${MES.titulo[1]}</b> Frases · ${linhaDeComoMinerou(MES.comoMinerou)}</p>
    ${peDaPagina(MES.desde, 'retro-mes')}`;
}

function montarCorte() {
  const L = 760, faixa = 44, topo = 14, meio = L / 2, maior = Math.max(...D.meses), larguraMax = 250;
  const A = topo + faixa * 12 + 14;
  const [numero, rotulo] = total(D.frases, D.termosNovos);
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
    const extra = i === melhorMes ? `<text class="marco" x="${meio + meia[i] + 18}" y="${y + 20}">mês mais forte · ${ANO.sequencia} dias seguidos</text>` : '';
    return `<rect x="0" y="${topo + faixa * i}" width="${L}" height="${faixa}" fill="var(--rocha-${i % 2 ? 1 : 2})"/>
      <text x="18" y="${y + 4}">${D.nomesDosMeses[i]}</text><text class="n" x="64" y="${y + 4}">${n}</text>@@${marco}${extra}`;
  });
  const fundo = linhas.map((l) => l.split('@@')[0]).join('');
  const porCima = linhas.map((l) => l.split('@@')[1]).join('');
  $('#corte').innerHTML = `${cabecalho(`${D.ano} · perfil de teste`)}
    <h2>O veio que você abriu em ${D.ano}: <span class="ouro num">${fmt(numero)}</span> ${rotulo}.</h2>
    <p class="mudo linha">Cada faixa é um mês, com as Frases dele. Quanto mais você minerou, mais largo o veio. O ${diaMaisForte()}.</p>
    <svg class="corte-svg" viewBox="0 0 ${L} ${A}" role="img" aria-label="Frases mineradas por mês, de janeiro a dezembro">
      <rect width="${L}" height="${A}" fill="var(--rocha-2)"/>${fundo}
      <polygon class="veio-forma" points="${forma}"/>${porCima}
    </svg>
    <p class="linha">${linhaDeComoMinerou(D.comoMinerou)}</p>
    ${tresBlocos()}
    ${peDaPagina(D.desde, 'retro-c')}`;
}

let marcoAtual = 1;
function montarMarco() {
  const m = MARCOS[marcoAtual];
  $('#marco-escolha').innerHTML = MARCOS.map((x, i) => `<button class="proto-aba" data-marco="${i}" aria-pressed="${i === marcoAtual}">${x.nome}</button>`).join(' ');
  $('#marco').innerHTML = `${cabecalho(`Marco · ${m.quando}`)}
    <div class="marco-heroi"><i class="marco-losango" aria-hidden="true"></i><div class="numerao">${fmt(m.numero)}</div><b>${m.rotulo}</b></div>
    <h2>${m.titulo}</h2>
    <p class="linha">${m.texto}</p>
    <div class="mes-numeros">${m.numeros.map(([n, rotulo]) => `<span><b>${fmt(n)}</b>${rotulo}</span>`).join('')}</div>
    ${m.pedeRevisoes ? `<p class="linha mudo">Os dias de estudo: ${SELO_DAS_REVISOES}</p>` : ''}
    <div class="poster-pe"><span class="mudo apoio">Com dado desde 3 de janeiro de 2026. ${NOTA_DA_IMAGEM}</span>
      <span class="botoes"><button class="botao botao--fantasma" data-finge="No protótipo: o marco fecha e não aparece de novo.">Agora não</button>
      <button class="botao botao--primario" data-imagem="marco:${marcoAtual}">Baixar imagem</button></span></div>`;
}
$('#marco-escolha').addEventListener('click', (e) => {
  const botao = e.target.closest('[data-marco]');
  if (!botao) return;
  marcoAtual = Number(botao.dataset.marco);
  montarMarco();
});
