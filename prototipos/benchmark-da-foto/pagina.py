#!/usr/bin/env python3
"""Monta pagina.html a partir de resultados.json: as fotos de cada busca, lado a lado, por Termo.

Supõe as recomendações ★ de #1041 (a régua) e o conjunto de teste da #1036,
ainda sem resposta do dono. PROTÓTIPO DESCARTÁVEL (#1043).
"""
import hashlib
import json
import os
from html import escape

PASTA = os.path.dirname(os.path.abspath(__file__))
REAL_POR_DOLAR = 5.71  # o câmbio usado na #1042 (lido em 2026-12-10)
CLASSES = {"concreto": "concreto", "abstrato": "abstrato", "expressao": "expressão"}
IDIOMAS = {"en": "Inglês", "ru": "Russo"}

CSS = """
*{box-sizing:border-box}body{font:16px/1.45 system-ui,sans-serif;margin:0;background:#f6f4ef;color:#1d1b16}
.aviso{background:#ffe08a;padding:8px 20px;font-size:14px}
header{padding:20px;max-width:1100px}h1{margin:0 0 6px;font-size:30px}
.sub{font-size:18px;margin:0 0 12px}.barra{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
button{font:inherit;padding:6px 12px;border:1px solid #b9b2a3;border-radius:999px;background:#fff;cursor:pointer}
button.ativo{background:#1d1b16;color:#fff}
label.revelar{margin-left:12px;font-weight:600}
details{margin:14px 0}table{border-collapse:collapse;background:#fff}td,th{border:1px solid #d8d2c4;padding:6px 10px;text-align:left}
.cartao{background:#fff;margin:14px 20px;padding:14px 16px;border-radius:12px;border:1px solid #d8d2c4}
.termo{font-size:26px;font-weight:700}.frase{font-size:18px;font-style:italic;margin:2px 0 4px}
.meta{font-size:13px;color:#6b6557}
.fileira{display:flex;gap:10px;align-items:center;border-top:1px solid #eee8da;padding:8px 0}
.letra{flex:0 0 150px;font-weight:700}.nome{display:none;font-weight:400;font-size:13px;color:#6b6557}
body.revelado .nome{display:block}
.fotos{display:flex;gap:6px;overflow-x:auto;flex:1}
.fotos img{height:140px;min-width:90px;border-radius:6px;background:#eee8da;display:block}
.vazio{color:#a33;font-weight:600}
footer{padding:20px;font-size:13px;color:#6b6557;max-width:1100px}
"""

JS = """
function filtrar(botao){
  document.querySelectorAll('.barra button').forEach(b=>b.classList.remove('ativo'));
  botao.classList.add('ativo');
  var f=botao.dataset.filtro;
  document.querySelectorAll('.cartao').forEach(function(c){
    c.style.display=(f==='todos'||c.dataset.idioma===f||c.dataset.classe===f)?'':'none';
  });
}
"""


def ordem_embaralhada(id_do_cartao, nomes):
    """A mesma ordem a cada geração, diferente em cada Cartão: quem julga não sabe qual busca é qual."""
    return sorted(nomes, key=lambda n: hashlib.sha1((id_do_cartao + n).encode()).hexdigest())


def fileira(letra, nome, fonte, dados):
    fotos = []
    for c in dados["candidatas"]:
        dica = "%s\n%s" % (c["atribuicao"], ("Etiqueta que passou no filtro: " + c["bateu"]) if c.get("bateu") else "")
        fotos.append('<a href="%s" target="_blank" rel="noopener"><img loading="lazy" src="%s" alt="%s" title="%s" onerror="this.parentNode.hidden=true"></a>'
                     % (escape(c["pagina"] or "", True), escape(c["miniatura"] or "", True),
                        escape(c["titulo"], True), escape(dica.strip(), True)))
    if not fotos:
        motivo = dados.get("erro") or dados.get("motivo") or "a busca não devolveu nada"
        fotos = ['<span class="vazio">Nenhuma foto</span> <span class="nome">&nbsp;(%s)</span>' % escape(motivo)]
    return ('<div class="fileira"><div class="letra">Fileira %s<span class="nome">%s · %d foto(s)</span></div>'
            '<div class="fotos">%s</div></div>' % (letra, escape(fonte["nome"]), len(dados["candidatas"]), "".join(fotos)))


def cartao(c, fontes):
    wd = c.get("wikidata")
    conceito = "conceito %s (%s)" % (wd["qid"], wd["descricao"]) if wd else "sem conceito no Wikidata"
    partes = ['<section class="cartao" data-idioma="%s" data-classe="%s">' % (c["idioma"], c["classe"]),
              '<div class="termo">%s</div><div class="frase">%s</div>' % (escape(c["termo"]), escape(c["frase"])),
              '<div class="meta">%s · %s · %s<span class="nome">consulta de cena: “%s” · %s</span></div>'
              % (c["id"], IDIOMAS[c["idioma"]], CLASSES[c["classe"]], escape(c["consulta"]), escape(conceito))]
    for letra, nome in zip("ABCD", ordem_embaralhada(c["id"], list(fontes))):
        partes.append(fileira(letra, nome, fontes[nome], c["fontes"][nome]))
    partes.append("</section>")
    return "".join(partes)


def tabela(r):
    linhas = ["<table><tr><th>Busca</th><th>Cartões sem nenhuma foto<br>(iriam para a imagem gerada)</th>"
              "<th>concretos</th><th>abstratos</th><th>expressões</th><th>Fotos que iriam ao juiz<br>(média por Cartão)</th>"
              "<th>Buscas que falharam</th><th>Custo da busca</th></tr>"]
    for nome, fonte in r["fontes"].items():
        s = r["resumo"][nome]
        por = s["por_classe"]
        celulas = ["%d de %d" % (por[k]["sem_foto"], por[k]["cartoes"]) if k in por else "–" for k in CLASSES]
        linhas.append("<tr><td><b>%s</b><br><small>%s</small></td><td><b>%d de %d</b></td><td>%s</td><td>%s</td><td>%s</td>"
                      "<td>%s</td><td>%d</td><td>US$ 0 (R$ 0)</td></tr>"
                      % (escape(fonte["nome"]), escape(fonte["explica"]), s["sem_foto"], s["cartoes"],
                         celulas[0], celulas[1], celulas[2], ("%.1f" % (s["fotos_ao_juiz"] / max(1, s["cartoes"]))).replace(".", ","), s["erros"]))
    linhas.append("</table><p><small>“sem foto” por classe: Cartões daquela classe em que a busca não trouxe nenhuma foto.</small></p>")
    return "".join(linhas)


def main():
    with open(os.path.join(PASTA, "resultados.json"), encoding="utf-8") as f:
        r = json.load(f)
    pagos = [n for n, j in r["juizes"].items() if j["pago"]]
    gasto = r["gasto_usd"]
    botoes = [("todos", "Todos (%d)" % len(r["cartoes"])), ("en", "Inglês"), ("ru", "Russo"),
              ("concreto", "Concretos"), ("abstrato", "Abstratos"), ("expressao", "Expressões")]
    html = [
        "<!doctype html>\n<!-- @generated por prototipos/benchmark-da-foto/pagina.py. DO NOT EDIT: rode o roteiro de novo. -->\n",
        '<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
        "<title>Benchmark da foto: as buscas grátis, lado a lado</title><style>%s</style></head><body>" % CSS,
        '<div class="aviso">Protótipo descartável (#1043). <b>Supõe as recomendações ★ de #1041 (a régua) e o conjunto de teste da #1036, '
        "ainda sem resposta do dono.</b> Frases de teste inventadas; nenhum dado do dono; gasto: US$ %s (R$ %s).</div>"
        % (("%.2f" % gasto).replace(".", ","), ("%.2f" % (gasto * REAL_POR_DOLAR)).replace(".", ",")),
        "<header><h1>Qual fileira tem a melhor foto para o Termo?</h1>",
        '<p class="sub">Cada fileira é um jeito grátis de buscar a foto do Cartão. Estão embaralhadas e sem nome, para julgar sem saber qual é qual.</p>',
        '<div class="barra">%s<label class="revelar"><input type="checkbox" onchange="document.body.classList.toggle(\'revelado\',this.checked)"> '
        "Mostrar o nome de cada busca</label></div>"
        % "".join('<button data-filtro="%s" class="%s" onclick="filtrar(this)">%s</button>' % (f, "ativo" if f == "todos" else "", t) for f, t in botoes),
        "<details><summary>Ver os números (revela os nomes das buscas)</summary>%s"
        "<p><b>Juízes pagos: desligados</b>, esperando o ok e as chaves da #1042 (%s). Hoje fica a primeira foto de cada fileira; nenhum juiz escolheu nada.</p>"
        "<p>Rodado em %s. Miniaturas: %d px no Openverse e %d px no Commons (ele só serve larguras padrão).</p></details></header>"
        % (tabela(r), escape(", ".join(pagos)), r["gerado_em"], r["miniatura_px"]["openverse"], r["miniatura_px"]["commons"]),
    ]
    html += [cartao(c, r["fontes"]) for c in r["cartoes"]]
    html.append("<footer>As fotos carregam direto do Openverse e do Wikimedia Commons; nenhuma cópia fica no repo. "
                "Passe o mouse numa foto para ver autor e licença; clique para abrir a página dela.</footer>"
                "<script>%s</script></body></html>\n" % JS)
    with open(os.path.join(PASTA, "pagina.html"), "w", encoding="utf-8") as f:
        f.write("".join(html))
    print("pagina.html: %d Cartões" % len(r["cartoes"]))


if __name__ == "__main__":
    main()
