"use strict";

const B = window.BENCHMARK;
const $ = (id) => document.getElementById(id);
const LADOS = ["esquerda", "direita"];
const NOMES = { en: "inglês", ru: "russo" };
const TECLAS = { ArrowLeft: "esquerda", ArrowDown: "iguais", ArrowRight: "direita" };

let votos = {};
let atual = 0;

// A chave leva a rodada: as páginas das rodadas dividem o mesmo endereço (e o mesmo localStorage).
const guarda = () => `pm-benchmark-imagem-rodada${B.rodada || 3}-pares-${B.estado}`;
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

function vezesMaisBarato(id) {
  const de = (m) => m.usd_medio ?? m.usd_por_imagem;
  const hoje = B.modelos.find((m) => m.papel === "linha_de_base");
  const modelo = B.modelos.find((m) => m.id === id);
  const comparavel = Boolean(hoje && modelo) && de(modelo) > 0;
  return comparavel ? de(hoje) / de(modelo) : null;
}

function noJuiz(idioma, id) {
  const placar = B.modelos.find((m) => m.id === id)?.juiz?.[idioma];
  if (!placar?.julgados) return "";
  const passou = (B.por_idioma[idioma].mais_perto || []).includes(id) ? "NÃO passou no juiz forte, é só o que chegou mais perto" : "passou no juiz forte";
  return ` (${passou}: ${comIntervalo(placar)})`;
}

function comIntervalo(placar) {
  const [de, ate] = placar.intervalo || [placar.taxa, placar.taxa];
  return `${porcento(placar.taxa)} de ${placar.julgados}, entre ${porcento(de)} e ${porcento(ate)} com 95% de confiança`;
}

function comOMesmoPedido(idioma, id) {
  const medido = B.modelos.find((m) => m.id === id)?.mesmo_pedido?.[idioma];
  if (!medido) return "";
  return ` Contra a imagem de hoje feita com o pedido melhor (o modelo de hoje no seu melhor), o juiz forte deu ${comIntervalo(medido)}.`;
}

function fraseDoFinalista(idioma, modelo) {
  const placar = placarDoDono(paresDe(idioma, modelo));
  const vezes = vezesMaisBarato(modelo);
  const nome = `${nomeDoModelo(modelo)}, em ${nomeDoIdioma(idioma)}${vezes ? `, imagem ${numero(vezes, 1)}x mais barata que a de hoje` : ""}${noJuiz(idioma, modelo)}`;
  if (!placar.completo) return [`${nome}: faltam ${placar.pares - placar.julgados} de ${placar.pares} pares.`, ""];
  const conta = `empata ou ganha em ${placar.bons} de ${placar.julgados} (${porcento(placar.taxa)}), ${placar.graves} erro(s) grave(s)`;
  if (placar.passou) return [`${nome}: PASSOU. No seu voto, ${conta}.${comOMesmoPedido(idioma, modelo)}`, "passou"];
  return [`${nome}: NÃO PASSOU. No seu voto, ${conta}.${comOMesmoPedido(idioma, modelo)} ${depoisDeReprovar(idioma)}`, "reprovou"];
}

function depoisDeReprovar(idioma) {
  const proximo = B.por_idioma[idioma].na_fila[0];
  if (!proximo) return "";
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
  const doJuiz = B.idiomas.filter((i) => B.controle?.[i]?.julgados).map((i) => `${nomeDoIdioma(i)} ${comIntervalo(B.controle[i])}`);
  const juiz = doJuiz.length ? ` No juiz forte, a imagem de hoje gerada de novo empata ou ganha da primeira em: ${doJuiz.join("; ")}. Um candidato tão bom quanto a imagem de hoje tiraria perto disso, não 100%.` : "";
  return [[`Controle (a imagem de hoje contra ela mesma, gerada outra vez): você disse "iguais" em ${iguais} de ${lidos.length} pares julgados (${pares.length} no total). O resto é o quanto o modelo de hoje varia sozinho.${juiz}`, ""]];
}

function mostrarVeredito() {
  const frases = [...B.idiomas.flatMap(frasesDoIdioma), ...fraseDoControle()];
  $("veredito").replaceChildren(...frases.map(([texto, classe]) => elemento("p", texto, classe)));
}

function notaDoControle(modelo, julgados) {
  const nota = (idioma) => `${nomeDoIdioma(idioma)} ${porcento(modelo.juiz[idioma].taxa)} de ${modelo.juiz[idioma].julgados}`;
  return ["controle: a imagem de hoje contra ela mesma", ...julgados.map(nota)];
}

function notaDoCandidato(modelo, julgados) {
  const poucos = (idioma) => modelo.juiz[idioma].julgados < (B.regua.minimo_de_julgados || 1);
  const marca = (idioma) => (!modelo.juiz[idioma].passou ? " (cortado)" : poucos(idioma) ? " (só na triagem)" : "");
  const faixa = (idioma) => (modelo.juiz[idioma].intervalo || []).map(porcento).join(" a ");
  const nota = (idioma) => `${nomeDoIdioma(idioma)} ${porcento(modelo.juiz[idioma].taxa)} de ${modelo.juiz[idioma].julgados} [${faixa(idioma)}]${marca(idioma)}`;
  const mesmo = (idioma) => `contra hoje com o pedido melhor: ${nomeDoIdioma(idioma)} ${porcento(modelo.mesmo_pedido[idioma].taxa)} de ${modelo.mesmo_pedido[idioma].julgados}`;
  const doMesmoPedido = modelo.mesmo_pedido ? B.idiomas.filter((i) => modelo.mesmo_pedido[i]).map(mesmo) : [];
  return [...julgados.map(nota), ...doMesmoPedido];
}

function celulaDoJuiz(modelo) {
  if (modelo.papel === "linha_de_base") return ["linha de base"];
  const julgados = modelo.juiz ? B.idiomas.filter((idioma) => modelo.juiz[idioma].julgados) : [];
  if (modelo.papel === "controle") return notaDoControle(modelo, julgados);
  return julgados.length ? notaDoCandidato(modelo, julgados) : ["sem juiz"];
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
  const vezes = vezesMaisBarato(modelo.id);
  const contraHoje = modelo.papel === "candidato" && vezes ? [`${numero(vezes, 1)}x mais barata que a de hoje`] : [];
  if (modelo.usd_medio === null) return [dinheiro(modelo.usd_por_imagem), "de tabela", ...contraHoje];
  if (ehSimulado()) return [dinheiro(modelo.usd_medio), "de tabela (simulado)", ...contraHoje];
  return [dinheiro(modelo.usd_medio), modelo.usd_medido ? "cobrado (medido)" : "de tabela", ...contraHoje];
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
  const custo = B.juiz.conta === "assinatura" ? "pela assinatura Claude, sem custo por olhada" : `por ${dinheiro(B.juiz.gasto, 2)}`;
  const fez = B.juiz.pares ? `olhou ${B.juiz.pares} vezes um par com a imagem de hoje (cada par duas vezes, com a posição trocada), ${custo}` : "ainda não rodou";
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
  const pares = B.pares.map(({ id, cartao, idioma, candidato, contra, tipo, candidato_na }) => ({ id, cartao, idioma, candidato, contra, tipo, candidato_na, ...votoDe({ id }) }));
  const saida = { estado: B.estado, dados_de: B.gerado_em, regua: B.regua, pares };
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(saida, null, 1)], { type: "application/json" }));
  link.download = `votos-benchmark-imagem-rodada${B.rodada || 3}-${B.estado}.json`;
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
  // Voto guardado não se joga fora: se os dados forem refeitos com outros pares, os votos antigos continuam no navegador.
  votos = JSON.parse(localStorage.getItem(guarda()) || "{}");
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
