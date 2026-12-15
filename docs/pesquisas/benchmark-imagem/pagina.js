"use strict";

const B = window.BENCHMARK;
const $ = (id) => document.getElementById(id);
const LADOS = ["esquerda", "direita"];
const NOMES = { en: "inglês", ru: "russo" };
const TECLAS = { ArrowLeft: "esquerda", ArrowDown: "iguais", ArrowRight: "direita" };

let votos = {};
let atual = 0;

const guarda = () => `pm-benchmark-imagem-pares-${B.estado}`;
const guardar = () => localStorage.setItem(guarda(), JSON.stringify(votos));
const numero = (n, casas) => n.toFixed(casas).replace(".", ",");
const dinheiro = (usd, casas = 4) => `US$ ${numero(usd, casas)} (R$ ${numero(usd * B.cambio_brl_por_usd, casas)})`;
const porcento = (taxa) => `${Math.round(taxa * 100)}%`;
const nomeDoIdioma = (idioma) => NOMES[idioma] || idioma;
const nomeDoModelo = (id) => B.modelos.find((m) => m.id === id)?.nome || id;

function elemento(tag, texto, classe) {
  const novo = document.createElement(tag);
  novo.textContent = texto;
  if (classe) novo.className = classe;
  return novo;
}

function votoDe(par) {
  return votos[par.id] || { voto: null, grave: { esquerda: false, direita: false } };
}

function mostrarPar() {
  const par = B.pares[atual];
  const cartao = B.cartoes.find((c) => c.id === par.cartao);
  const meu = votoDe(par);
  $("passo").textContent = `Par ${atual + 1} de ${B.pares.length}`;
  $("termo").textContent = cartao.termo;
  $("frase").textContent = cartao.frase;
  for (const lado of LADOS) {
    $(`img-${lado}`).src = par[lado];
    $(`grave-${lado}`).checked = meu.grave[lado];
  }
  for (const botao of document.querySelectorAll("[data-voto]")) botao.classList.toggle("escolhido", botao.dataset.voto === meu.voto);
  $("voltar").disabled = atual === 0;
}

function gravesMarcados() {
  return { esquerda: $("grave-esquerda").checked, direita: $("grave-direita").checked };
}

function votar(voto) {
  votos[B.pares[atual].id] = { voto, grave: gravesMarcados() };
  guardar();
  if (atual === B.pares.length - 1) {
    mostrarResultado();
    return;
  }
  atual++;
  mostrarPar();
}

function marcarGrave() {
  const par = B.pares[atual];
  if (!votos[par.id]) return;
  votos[par.id].grave = gravesMarcados();
  guardar();
}

function voltar() {
  atual = Math.max(0, atual - 1);
  mostrarPar();
}

function doLadoDoCandidato(par) {
  const meu = votos[par.id];
  if (!meu) return null;
  const outro = par.candidato_na === "esquerda" ? "direita" : "esquerda";
  const resultado = { iguais: "empata", [par.candidato_na]: "ganha", [outro]: "perde" }[meu.voto];
  return { resultado, grave: meu.grave[par.candidato_na], graveDeHoje: meu.grave[outro] };
}

function placarDoDono(pares) {
  const lidos = pares.map(doLadoDoCandidato).filter(Boolean);
  const bons = lidos.filter((v) => v.resultado !== "perde").length;
  const graves = lidos.filter((v) => v.grave).length;
  const taxa = lidos.length ? bons / lidos.length : null;
  const completo = pares.length > 0 && lidos.length === pares.length;
  const passou = completo && taxa >= B.regua.minimo_empata_ou_ganha && graves === 0;
  return { pares: pares.length, julgados: lidos.length, bons, graves, taxa, completo, passou };
}

const paresDe = (idioma, modelo) => B.pares.filter((p) => p.tipo === "finalista" && p.idioma === idioma && p.candidato === modelo);

function fraseDoFinalista(idioma, modelo) {
  const placar = placarDoDono(paresDe(idioma, modelo));
  const nome = `${nomeDoModelo(modelo)}, em ${nomeDoIdioma(idioma)}`;
  if (!placar.completo) return [`${nome}: faltam ${placar.pares - placar.julgados} de ${placar.pares} pares.`, ""];
  const conta = `empata ou ganha em ${placar.bons} de ${placar.julgados} (${porcento(placar.taxa)}), ${placar.graves} erro(s) grave(s)`;
  if (placar.passou) return [`${nome}: PASSOU. No seu voto, ${conta}.`, "passou"];
  return [`${nome}: NÃO PASSOU. No seu voto, ${conta}. ${depoisDeReprovar(idioma)}`, "reprovou"];
}

function depoisDeReprovar(idioma) {
  const proximo = B.por_idioma[idioma].na_fila[0];
  if (!proximo) return `Ninguém mais passou no juiz forte: em ${nomeDoIdioma(idioma)} continua a imagem de hoje.`;
  return `O próximo mais barato que passou no juiz forte é ${nomeDoModelo(proximo)}: o LEIA-ME diz como gerar os pares dele.`;
}

function fraseSemFinalista(idioma) {
  const motivo = B.por_idioma[idioma].escolhidos_por === "juiz" ? "o juiz forte cortou todos os candidatos" : "ainda não há imagens";
  return [`Em ${nomeDoIdioma(idioma)}: nenhum finalista (${motivo}). Continua a imagem de hoje.`, ""];
}

function frasesDoIdioma(idioma) {
  const finalistas = B.por_idioma[idioma].finalistas;
  if (!finalistas.length) return [fraseSemFinalista(idioma)];
  return finalistas.map((modelo) => fraseDoFinalista(idioma, modelo));
}

function fraseDoControle() {
  const pares = B.pares.filter((p) => p.tipo === "controle");
  const lidos = pares.map((p) => votos[p.id]).filter(Boolean);
  if (!pares.length) return [];
  const iguais = lidos.filter((v) => v.voto === "iguais").length;
  return [[`Controle (a imagem de hoje contra ela mesma, gerada duas vezes): você disse "iguais" em ${iguais} de ${lidos.length} pares julgados (${pares.length} no total). O resto é o quanto o seu próprio julgamento varia.`, ""]];
}

function mostrarVeredito() {
  const frases = [...B.idiomas.flatMap(frasesDoIdioma), ...fraseDoControle()];
  $("veredito").replaceChildren(...frases.map(([texto, classe]) => elemento("p", texto, classe)));
}

function celulaDoJuiz(modelo) {
  const julgados = modelo.juiz ? B.idiomas.filter((idioma) => modelo.juiz[idioma].julgados) : [];
  if (modelo.papel === "linha_de_base") return ["linha de base"];
  if (modelo.papel === "controle") {
    const nota = (idioma) => `${nomeDoIdioma(idioma)} ${porcento(modelo.juiz[idioma].taxa)}`;
    return ["controle: a imagem de hoje contra ela mesma", ...julgados.map(nota)];
  }
  if (!julgados.length) return ["sem juiz"];
  const poucos = (idioma) => modelo.juiz[idioma].julgados < (B.regua.minimo_de_julgados || 1);
  const marca = (idioma) => (!modelo.juiz[idioma].passou ? " (cortado)" : poucos(idioma) ? " (só na triagem)" : "");
  const nota = (idioma) => `${nomeDoIdioma(idioma)} ${porcento(modelo.juiz[idioma].taxa)} de ${modelo.juiz[idioma].julgados}${marca(idioma)}`;
  return julgados.map(nota);
}

function celulaDoDono(modelo) {
  const nota = (idioma) => {
    const placar = placarDoDono(paresDe(idioma, modelo.id));
    return `finalista em ${nomeDoIdioma(idioma)}: ${placar.bons} de ${placar.julgados}`;
  };
  return modelo.finalista_em.map(nota);
}

const ehSimulado = () => B.estado === "simulado";

function celulaDoPreco(modelo) {
  if (modelo.usd_medio === null) return [dinheiro(modelo.usd_por_imagem), "de tabela"];
  if (ehSimulado()) return [dinheiro(modelo.usd_medio), "de tabela (simulado)"];
  return [dinheiro(modelo.usd_medio), modelo.usd_medido ? "medido" : "de tabela"];
}

function celulaDoTempo(modelo) {
  if (modelo.segundos === null) return ["sem medida"];
  return ehSimulado() ? ["simulado"] : [`${numero(modelo.segundos, 1)} s`];
}

const celulaDoGasto = (modelo) => (modelo.imagens ? [dinheiro(modelo.gasto), `em ${modelo.imagens} imagens`] : ["nada"]);

function celula(linhas) {
  const td = document.createElement("td");
  td.append(...linhas.map((linha) => elemento("div", linha)));
  return td;
}

function linhaDoModelo(modelo) {
  const tr = document.createElement("tr");
  const nome = elemento("td", modelo.nome);
  nome.append(elemento("small", [modelo.conta, modelo.falhas ? `${modelo.falhas} falha(s)` : "", modelo.nota || ""].filter(Boolean).join(" · ")));
  const celulas = [celulaDoJuiz(modelo), celulaDoDono(modelo), celulaDoPreco(modelo), celulaDoTempo(modelo), celulaDoGasto(modelo)];
  tr.append(nome, ...celulas.map(celula));
  return tr;
}

const RESUMOS = {
  vazio: () => "Nenhuma imagem gerada ainda: faltam as chaves de #1042. Os preços abaixo são os de tabela e nada foi gasto.",
  simulado: () => "Tudo abaixo é SIMULADO, inclusive tempo, custo e vereditos.",
  real: () => `Gasto até agora: ${dinheiro(B.gasto, 2)}.`,
};

function textoDoJuiz() {
  const fez = B.juiz.pares ? `comparou ${B.juiz.pares} pares com a imagem de hoje por ${dinheiro(B.juiz.gasto, 2)}` : "ainda não rodou";
  const corte = (idioma) => `${porcento(B.por_idioma[idioma].corte ?? B.regua.minimo_empata_ou_ganha)} em ${nomeDoIdioma(idioma)}`;
  const calibrado = B.regua.corte_calibrado
    ? ` O corte é o menor entre ${porcento(B.regua.minimo_empata_ou_ganha)} e o que a própria imagem de hoje, gerada de novo, tirou contra a primeira (o controle).`
    : "";
  return `Juiz forte: ${B.juiz.modelo}, ${fez}. Ele corta quem empata ou ganha em menos de ${B.idiomas.map(corte).join(" e ")} dos Cartões julgados.${calibrado} O mais barato que sobra vira finalista e vai para o seu voto, que continua valendo ${porcento(B.regua.minimo_empata_ou_ganha)} sem erro grave.`;
}

function mostrarResultado() {
  const julgados = B.pares.filter((p) => votos[p.id]).length;
  $("julgar").hidden = true;
  $("resultado").hidden = false;
  $("resumo").textContent = `${julgados} de ${B.pares.length} pares julgados. ${RESUMOS[B.estado]()}`;
  $("sobre-o-juiz").textContent = textoDoJuiz();
  mostrarVeredito();
  $("linhas").replaceChildren(...B.modelos.map(linhaDoModelo));
  $("rever").disabled = !B.pares.length;
}

function voltarAJulgar() {
  $("resultado").hidden = true;
  $("julgar").hidden = false;
  mostrarPar();
}

function apagarVotos() {
  if (!confirm("Apagar todos os votos deste navegador?")) return;
  votos = {};
  guardar();
  atual = 0;
  if (B.pares.length) voltarAJulgar();
  else mostrarResultado();
}

function baixarVotos() {
  const pares = B.pares.map(({ id, cartao, idioma, candidato, tipo, candidato_na }) => ({ id, cartao, idioma, candidato, tipo, candidato_na, ...votoDe({ id }) }));
  const saida = { estado: B.estado, dados_de: B.gerado_em, regua: B.regua, pares };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(saida, null, 1)], { type: "application/json" }));
  link.download = `votos-benchmark-imagem-${B.estado}.json`;
  link.click();
}

function aoTeclar(evento) {
  const voto = TECLAS[evento.key];
  if ($("julgar").hidden || !voto) return;
  evento.preventDefault();
  votar(voto);
}

function ligarBotoes() {
  for (const botao of document.querySelectorAll("[data-voto]")) botao.onclick = () => votar(botao.dataset.voto);
  for (const lado of LADOS) $(`grave-${lado}`).onchange = marcarGrave;
  $("voltar").onclick = voltar;
  $("pular").onclick = mostrarResultado;
  $("rever").onclick = voltarAJulgar;
  $("limpar").onclick = apagarVotos;
  $("baixar").onclick = baixarVotos;
  document.addEventListener("keydown", aoTeclar);
}

function iniciar() {
  const validos = new Set(B.pares.map((p) => p.id));
  const guardados = JSON.parse(localStorage.getItem(guarda()) || "{}");
  votos = Object.fromEntries(Object.entries(guardados).filter(([id]) => validos.has(id)));
  $("faixa").textContent = `Protótipo descartável de #1044 · ${B.decisoes} · dados de ${B.gerado_em}`;
  $("simulado").hidden = B.estado !== "simulado";
  ligarBotoes();
  const falta = B.pares.findIndex((p) => !votos[p.id]);
  atual = Math.max(0, falta);
  if (falta >= 0) voltarAJulgar();
  else mostrarResultado();
}

if (B) iniciar();
else $("faixa").textContent = "Falta o dados.js: rode python3 gerar.py nesta pasta.";
