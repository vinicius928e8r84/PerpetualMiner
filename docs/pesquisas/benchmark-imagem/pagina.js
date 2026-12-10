// Protótipo descartável de #1044. Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono.
(function () {
  "use strict";
  var B = window.BENCHMARK;
  var $ = function (id) { return document.getElementById(id); };
  if (!B) { $("aviso").hidden = false; $("aviso").textContent = "Falta o dados.js: rode python3 gerar.py nesta pasta."; return; }

  var GUARDA = "pm-benchmark-imagem-votos";
  var votos = JSON.parse(localStorage.getItem(GUARDA) || "{}"); // { "<cartao>": { "<modelo>": true }, ... }; cartão visto sem voto = {}
  var atual = 0;
  var porPar = {};
  B.resultados.forEach(function (r) { porPar[r.cartao + "|" + r.modelo] = r; });
  var comImagem = B.resultados.filter(function (r) { return r.arquivo; });
  var simulado = B.resultados.some(function (r) { return r.status === "simulado"; });

  // Ordem das imagens: embaralhada por Cartão, sempre a mesma para o mesmo Cartão (teste cego).
  function ordem(cartao) {
    var s = 0, i;
    for (i = 0; i < cartao.id.length; i++) s = (s * 31 + cartao.id.charCodeAt(i)) >>> 0;
    var lista = B.modelos.slice();
    for (i = lista.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) >>> 0;
      var j = s % (i + 1), t = lista[i]; lista[i] = lista[j]; lista[j] = t;
    }
    return lista;
  }

  function guardar() { localStorage.setItem(GUARDA, JSON.stringify(votos)); }
  function dinheiro(usd) {
    return "US$ " + usd.toFixed(4).replace(".", ",") + " <small>(R$ " + (usd * B.cambio_brl_por_usd).toFixed(4).replace(".", ",") + ")</small>";
  }

  function mostrarCartao() {
    var c = B.cartoes[atual], meus = votos[c.id] || {};
    $("passo").textContent = "Cartão " + (atual + 1) + " de " + B.cartoes.length;
    $("termo").textContent = c.termo;
    $("frase").textContent = c.frase;
    var grade = $("grade");
    grade.textContent = "";
    ordem(c).forEach(function (m) {
      var r = porPar[c.id + "|" + m.id], vaga;
      if (r && r.arquivo) {
        vaga = document.createElement("button");
        vaga.type = "button";
        vaga.className = "vaga" + (meus[m.id] ? " serve" : "");
        vaga.setAttribute("aria-pressed", meus[m.id] ? "true" : "false");
        var img = document.createElement("img");
        img.src = r.arquivo; img.alt = "imagem candidata"; img.loading = "lazy";
        vaga.appendChild(img);
        vaga.onclick = function () {
          var v = votos[c.id] = votos[c.id] || {};
          if (v[m.id]) delete v[m.id]; else v[m.id] = true;
          guardar(); mostrarCartao();
        };
      } else {
        vaga = document.createElement("div");
        vaga.className = "vaga vazia";
        vaga.style.display = "grid"; vaga.style.placeItems = "center";
        vaga.textContent = r && r.status === "falhou" ? "o modelo falhou" : "sem imagem ainda";
      }
      grade.appendChild(vaga);
    });
    var marcadas = Object.keys(meus).length, ultimo = atual === B.cartoes.length - 1;
    $("proximo").textContent = (marcadas ? marcadas + " serve" + (marcadas > 1 ? "m" : "") : "Nenhuma serve") + (ultimo ? " · Ver o resultado →" : " · Próximo →");
    $("voltar").disabled = atual === 0;
  }

  function avancar() {
    var c = B.cartoes[atual];
    votos[c.id] = votos[c.id] || {}; guardar(); // visto, mesmo sem nenhuma marcada
    if (atual === B.cartoes.length - 1) return mostrarResultado();
    atual++; mostrarCartao(); window.scrollTo(0, 0);
  }

  function mediana(v) {
    if (!v.length) return null;
    v = v.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  }

  function mostrarResultado() {
    $("julgar").hidden = true; $("resultado").hidden = false;
    var julgados = B.cartoes.filter(function (c) { return votos[c.id]; });
    $("resumo").textContent = julgados.length + " de " + B.cartoes.length + " Cartões julgados. " +
      (comImagem.length ? "" : "Nenhuma imagem gerada ainda: os preços abaixo são de tabela e nada foi gasto.") +
      (simulado ? " Imagens SIMULADAS: tempo e gasto são inventados." : "");
    var corpo = $("linhas");
    corpo.textContent = "";
    B.modelos.map(function (m) {
      var meus = B.resultados.filter(function (r) { return r.modelo === m.id && r.arquivo; });
      var vistos = meus.filter(function (r) { return votos[r.cartao]; });
      var serviu = vistos.filter(function (r) { return votos[r.cartao][m.id]; }).length;
      return { m: m, vistos: vistos.length, serviu: serviu, taxa: vistos.length ? serviu / vistos.length : -1,
        tempo: mediana(meus.map(function (r) { return r.segundos; })), gasto: meus.reduce(function (s, r) { return s + (r.usd || 0); }, 0), feitas: meus.length };
    }).sort(function (a, b) { return b.taxa - a.taxa || a.m.usd_por_imagem - b.m.usd_por_imagem; }).forEach(function (l) {
      var tr = document.createElement("tr");
      if (l.m.linha_de_base) tr.className = "base";
      tr.innerHTML = "<td></td><td>" + (l.vistos ? l.serviu + " de " + l.vistos + " (" + Math.round(l.taxa * 100) + "%)" : "sem voto") + "</td>" +
        "<td>" + dinheiro(l.m.usd_por_imagem) + " <small>tabela</small></td>" +
        "<td>" + (l.tempo === null ? "sem medida" : l.tempo.toFixed(1).replace(".", ",") + " s") + "</td>" +
        "<td>" + (l.feitas ? dinheiro(l.gasto) + " <small>em " + l.feitas + " imagens</small>" : "nada") + "</td>";
      tr.firstChild.textContent = l.m.nome;
      corpo.appendChild(tr);
    });
  }

  $("suposicao").textContent = B.suposicao + " · protótipo descartável de #1044 · dados de " + B.gerado_em;
  if (!comImagem.length) {
    $("aviso").hidden = false;
    $("aviso").textContent = "Nenhuma imagem gerada ainda: os adaptadores estão desligados até as chaves de #1042. Esta é a página pronta, com o espaço de cada imagem.";
  } else if (simulado) {
    $("aviso").hidden = false;
    $("aviso").textContent = "Imagens SIMULADAS (desenhos locais, nenhuma API chamada): servem só para ver a página cheia.";
  }
  $("proximo").onclick = avancar;
  $("voltar").onclick = function () { if (atual > 0) { atual--; mostrarCartao(); } };
  $("pular").onclick = mostrarResultado;
  $("rever").onclick = function () { $("resultado").hidden = true; $("julgar").hidden = false; mostrarCartao(); };
  $("limpar").onclick = function () { if (confirm("Apagar todos os votos deste navegador?")) { votos = {}; guardar(); atual = 0; $("rever").onclick(); } };
  $("baixar").onclick = function () {
    var saida = { suposicao: B.suposicao, dados_de: B.gerado_em, simulado: simulado, votos: votos };
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(saida, null, 1)], { type: "application/json" }));
    a.download = "votos-benchmark-imagem.json"; a.click();
  };
  document.addEventListener("keydown", function (e) {
    if ($("julgar").hidden) return;
    if (e.key === "Enter") { e.preventDefault(); avancar(); }
    else if (/^[1-9]$/.test(e.key)) { var v = $("grade").children[Number(e.key) - 1]; if (v && v.click && v.tagName === "BUTTON") v.click(); }
  });
  mostrarCartao();
})();
