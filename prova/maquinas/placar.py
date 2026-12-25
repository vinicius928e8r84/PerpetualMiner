import os
import platform

from anki_real import SAIDA, diga

RESULTADOS = []


def conferir(nome, passou, detalhe=""):
    RESULTADOS.append((nome, bool(passou), str(detalhe)))
    diga("PASSOU" if passou else "FALHOU", "|", nome, "|", detalhe)


def falhas():
    return sum(not passou for _, passou, _ in RESULTADOS)


def _linha(nome, passou, detalhe):
    return "| %s | %s | %s |" % (nome, "passou" if passou else "**FALHOU**", detalhe.replace("|", "/").replace("\n", " ")[:300])


def publicar_o_resumo():
    titulo = "## Prova 0.4.59 sobre 0.4.58: %s, Anki %s" % (platform.platform(), os.environ.get("PM_ANKI_VERSAO", "?"))
    resumo = "\n".join([titulo, "", "| Conferência | Resultado | Detalhe |", "|---|---|---|"] + [_linha(*r) for r in RESULTADOS]) + "\n"
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "resumo.md"), "w", encoding="utf-8") as a:
        a.write(resumo)
    destino = os.environ.get("GITHUB_STEP_SUMMARY")
    if destino:
        with open(destino, "a", encoding="utf-8") as a:
            a.write(resumo)
    diga("%d conferências, %d falharam" % (len(RESULTADOS), falhas()))
