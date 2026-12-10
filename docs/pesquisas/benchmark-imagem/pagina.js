// Protótipo descartável de #1044. Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono.
"use strict";

const SEM_DADOS = { suposicao: "", gerado_em: "", cambio_brl_por_usd: 0, modelos: [], cartoes: [], resultados: [] };
const B = window.BENCHMARK || SEM_DADOS;
const GUARDA = "pm-benchmark-imagem-votos";
const $ = (id) => document.getElementById(id);

// votos: { "<cartão>": { "<modelo>": true } }. Cartão visto sem nenhuma marcada fica com {}.
let votos = JSON.parse(localStorage.getItem(GUARDA) || "{}");
let atual = 0;
const porPar = new Map(B.resultados.map((r) => [`${r.cartao}|${r.modelo}`, r]));
const comImagem = B.resultados.filter((r) => r.arquivo);
const simulado = B.resultados.some((r) => r.status === "simulado");

const guardar = () => localStorage.setItem(GUARDA, JSON.stringify(votos));
const votosDe = (cartao) => votos[cartao.id] || {};
const numero = (n, casas) => n.toFixed(casas).replace(".", ",");
const dinheiro = (usd) => `US$ ${numero(usd, 4)} (R$ ${numero(usd * B.cambio_brl_por_usd, 4)})`;

function avisar(texto) {
  $("aviso").hidden = false;
  $("aviso").textContent = texto;
}

// ---------------------------------------------------------------- teste cego
function sementeDe(texto) {
  let semente = 0;
  for (const letra of texto) semente = (semente * 31 + letra.charCodeAt(0)) >>> 0;
  return semente;
}

// A ordem das imagens é embaralhada por Cartão, e é sempre a mesma para o mesmo Cartão.
function ordemCega(cartao) {
  const lista = B.modelos.slice();
  let semente = sementeDe(cartao.id);
  for (let i = lista.length - 1; i > 0; i--) {
    semente = (semente * 1664525 + 1013904223) >>> 0;
    const j = semente % (i + 1);
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

// ------------------------------------------------------------------- julgar
function alternarVoto(cartao, modelo) {
  const meus = { ...votosDe(cartao) };
  if (meus[modelo.id]) delete meus[modelo.id];
  else meus[modelo.id] = true;
  votos[cartao.id] = meus;
  guardar();
  mostrarCartao();
}

function vagaComImagem(cartao, modelo, resultado) {
  const serve = Boolean(votosDe(cartao)[modelo.id]);
  const vaga = document.createElement("button");
  vaga.type = "button";
  vaga.className = "vaga";
  vaga.classList.toggle("serve", serve);
  vaga.setAttribute("aria-pressed", String(serve));
  const imagem = document.createElement("img");
  imagem.src = resultado.arquivo;
  imagem.alt = "imagem candidata";
  vaga.append(imagem);
  vaga.onclick = () => alternarVoto(cartao, modelo);
  return vaga;
}

function vagaVazia(resultado) {
  const vaga = document.createElement("div");
  vaga.className = "vaga vazia";
  vaga.textContent = resultado ? "o modelo falhou" : "sem imagem ainda";
  return vaga;
}

function vagaDe(cartao, modelo) {
  const resultado = porPar.get(`${cartao.id}|${modelo.id}`);
  const temImagem = Boolean(resultado?.arquivo);
  return temImagem ? vagaComImagem(cartao, modelo, resultado) : vagaVazia(resultado);
}

const CONTAGEM = ["Nenhuma serve", "1 serve"];
const contagem = (marcadas) => CONTAGEM[marcadas] || `${marcadas} servem`;
const ehOUltimo = () => atual === B.cartoes.length - 1;

function mostrarCartao() {
  const cartao = B.cartoes[atual];
  const destino = ehOUltimo() ? "Ver o resultado →" : "Próximo →";
  $("passo").textContent = `Cartão ${atual + 1} de ${B.cartoes.length}`;
  $("termo").textContent = cartao.termo;
  $("frase").textContent = cartao.frase;
  $("grade").replaceChildren(...ordemCega(cartao).map((modelo) => vagaDe(cartao, modelo)));
  $("proximo").textContent = `${contagem(Object.keys(votosDe(cartao)).length)} · ${destino}`;
  $("voltar").disabled = atual === 0;
}

function avancar() {
  const cartao = B.cartoes[atual];
  votos[cartao.id] = votosDe(cartao); // visto, mesmo sem nenhuma marcada
  guardar();
  if (ehOUltimo()) {
    mostrarResultado();
    return;
  }
  atual++;
  mostrarCartao();
  window.scrollTo(0, 0);
}

function voltar() {
  atual = Math.max(0, atual - 1);
  mostrarCartao();
}

// ---------------------------------------------------------------- resultado
function mediana(valores) {
  if (!valores.length) return null;
  const v = valores.slice().sort((a, b) => a - b);
  const meio = Math.floor(v.length / 2);
  return v.length % 2 ? v[meio] : (v[meio - 1] + v[meio]) / 2;
}

function placarDe(modelo) {
  const feitas = comImagem.filter((r) => r.modelo === modelo.id);
  const vistas = feitas.filter((r) => votos[r.cartao]);
  const serviu = vistas.filter((r) => votos[r.cartao][modelo.id]).length;
  return {
    modelo,
    feitas: feitas.length,
    vistas: vistas.length,
    serviu,
    taxa: vistas.length ? serviu / vistas.length : -1,
    tempo: mediana(feitas.map((r) => r.segundos)),
    gasto: feitas.reduce((soma, r) => soma + r.usd, 0),
  };
}

const melhorPrimeiro = (a, b) => b.taxa - a.taxa || a.modelo.usd_por_imagem - b.modelo.usd_por_imagem;
const celulaServiu = (p) => (p.vistas ? `${p.serviu} de ${p.vistas} (${Math.round(p.taxa * 100)}%)` : "sem voto");
const celulaTempo = (p) => (p.tempo === null ? "sem medida" : `${numero(p.tempo, 1)} s`);
const celulaGasto = (p) => (p.feitas ? `${dinheiro(p.gasto)} em ${p.feitas} imagens` : "nada");

function celula(texto) {
  const td = document.createElement("td");
  td.textContent = texto;
  return td;
}

function linhaDoPlacar(placar) {
  const tr = document.createElement("tr");
  tr.classList.toggle("base", Boolean(placar.modelo.linha_de_base));
  const textos = [
    placar.modelo.nome,
    celulaServiu(placar),
    `${dinheiro(placar.modelo.usd_por_imagem)} de tabela`,
    celulaTempo(placar),
    celulaGasto(placar),
  ];
  tr.append(...textos.map(celula));
  return tr;
}

function textoDoResumo() {
  const julgados = B.cartoes.filter((c) => votos[c.id]).length;
  const partes = [`${julgados} de ${B.cartoes.length} Cartões julgados.`];
  if (!comImagem.length) partes.push("Nenhuma imagem gerada ainda: os preços abaixo são de tabela e nada foi gasto.");
  if (simulado) partes.push("Imagens SIMULADAS: tempo e gasto são inventados.");
  return partes.join(" ");
}

function mostrarResultado() {
  $("julgar").hidden = true;
  $("resultado").hidden = false;
  $("resumo").textContent = textoDoResumo();
  $("linhas").replaceChildren(...B.modelos.map(placarDe).sort(melhorPrimeiro).map(linhaDoPlacar));
}

function voltarAJulgar() {
  $("resultado").hidden = true;
  $("julgar").hidden = false;
  mostrarCartao();
}

function apagarVotos() {
  if (!confirm("Apagar todos os votos deste navegador?")) return;
  votos = {};
  guardar();
  atual = 0;
  voltarAJulgar();
}

function baixarVotos() {
  const saida = { suposicao: B.suposicao, dados_de: B.gerado_em, simulado, votos };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(saida, null, 1)], { type: "application/json" }));
  link.download = "votos-benchmark-imagem.json";
  link.click();
}

// ------------------------------------------------------------------ teclado
function marcarPelaTecla(tecla) {
  const vaga = $("grade").children[Number(tecla) - 1];
  if (vaga?.tagName === "BUTTON") vaga.click();
}

function aoTeclar(evento) {
  if ($("julgar").hidden) return;
  if (evento.key === "Enter") {
    evento.preventDefault();
    avancar();
    return;
  }
  if (/^[1-9]$/.test(evento.key)) marcarPelaTecla(evento.key);
}

// ------------------------------------------------------------------- começo
function avisoDoEstado() {
  if (!comImagem.length) return "Nenhuma imagem gerada ainda: os adaptadores estão desligados até as chaves de #1042. Esta é a página pronta, com o espaço de cada imagem.";
  if (simulado) return "Imagens SIMULADAS (desenhos locais, nenhuma API chamada): servem só para ver a página cheia.";
  return "";
}

function iniciar() {
  $("suposicao").textContent = `${B.suposicao} · protótipo descartável de #1044 · dados de ${B.gerado_em}`;
  const aviso = avisoDoEstado();
  if (aviso) avisar(aviso);
  $("proximo").onclick = avancar;
  $("voltar").onclick = voltar;
  $("pular").onclick = mostrarResultado;
  $("rever").onclick = voltarAJulgar;
  $("limpar").onclick = apagarVotos;
  $("baixar").onclick = baixarVotos;
  document.addEventListener("keydown", aoTeclar);
  mostrarCartao();
}

if (window.BENCHMARK) iniciar();
else avisar("Falta o dados.js: rode python3 gerar.py nesta pasta.");
