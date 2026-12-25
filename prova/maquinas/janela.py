import json
import os

from anki_real import SAIDA, diga
from conexao import PACOTES, Conexao
from corrida import REINSTALAR, preparar_o_caso

VEZES = 15
MEDIR = """
import os, threading, time, aqt.addons, aqt.utils
pasta = mw.addonManager.addonsFolder("1108882947")
original = aqt.addons.AddonManager._install
lixeira = aqt.utils.send2trash
def mandar_a_lixeira(caminho):
    try:
        lixeira(caminho)
    except Exception as erro:
        with open(%(saida)r, "a") as a:
            a.write("lixeira falhou: %%r\\n" %% (erro,))
        raise
def instalar_medindo(gerente, module, zfile):
    parar, marcas = threading.Event(), {}
    def vigiar():
        while not parar.is_set():
            existe = os.path.isdir(pasta)
            if not existe and "sumiu" not in marcas:
                marcas["sumiu"] = time.perf_counter()
            if existe and "sumiu" in marcas and "voltou" not in marcas:
                marcas["voltou"] = time.perf_counter()
            time.sleep(0.0002)
    vigia = threading.Thread(target=vigiar, daemon=True)
    vigia.start()
    inicio = time.perf_counter()
    try:
        return original(gerente, module, zfile)
    finally:
        parar.set()
        vigia.join()
        ausente = "%%.1f" %% ((marcas["voltou"] - marcas["sumiu"]) * 1000) if "voltou" in marcas else "nao visto"
        with open(%(saida)r, "a") as a:
            a.write("instalacao %%.0f ms; pasta ausente %%s ms\\n" %% ((time.perf_counter() - inicio) * 1000, ausente))
aqt.utils.send2trash = mandar_a_lixeira
aqt.addons.AddonManager._install = instalar_medindo
"""


def principal():
    PACOTES["0.4.58"] = os.path.abspath(os.environ["PM_P58"])
    mundo = Conexao("janela")
    saida = mundo.arquivo("janela.txt")
    linhas = ""
    try:
        preparar_o_caso(mundo, "0.4.58")
        mundo.no_anki(MEDIR % {"saida": saida})
        for _ in range(VEZES):
            mundo.no_anki(REINSTALAR % PACOTES["0.4.58"])
        with open(saida, encoding="utf-8") as a:
            linhas = a.read()
    finally:
        mundo.acabar()
    diga(json.dumps(linhas))
    os.makedirs(SAIDA, exist_ok=True)
    with open(os.path.join(SAIDA, "janela.md"), "w", encoding="utf-8") as a:
        a.write(linhas)


if __name__ == "__main__":
    principal()
