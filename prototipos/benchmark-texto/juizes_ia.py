import argparse
import hashlib
import json
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import bancada as mesa
import juiz

AQUI = Path(__file__).resolve().parent
GUARDA = AQUI / "cache" / "juizes-ia.jsonl"
SAIDA = AQUI / "juizes-ia.json"
COMECO_DOS_DADOS = "window.DADOS = "
TENTATIVAS = 3
ESPERA_ENTRE_TENTATIVAS = 20
PRAZO_DE_UM_PEDIDO = 600
SEM_NADA_DO_PROJETO = ("--no-tools", "--no-session", "--no-context-files", "--no-skills", "--no-prompt-templates")
MARCA = "@generated por prototipos/benchmark-texto/juizes_ia.py. DO NOT EDIT: rode o roteiro de novo."
TRAVA = threading.Lock()


def ler_os_dados(caminho):
    texto = Path(caminho).read_text(encoding="utf-8").strip()
    return json.loads(texto[len(COMECO_DOS_DADOS):].rstrip(";"))


def par_para_julgar(dados, frase_de, par):
    do_candidato = dados["cartoes"][par[par["candidato"]]]["texto"]
    da_base = dados["cartoes"][par[juiz.outro_lado(par["candidato"])]]["texto"]
    config = mesa.CONTROLE if par["tipo"] == "controle" else par["config"]
    tirada = mesa.TIRADA_DO_CONTROLE if par["tipo"] == "controle" else 1
    return {"id": par["id"], "config": config, "frase": frase_de[par["frase"]], "tirada": tirada, "lado": par["candidato"], "do_candidato": do_candidato, "da_base": da_base}


def pares_do_dono(dados, bancada):
    frase_de = {frase["id"]: frase for frase in bancada["frases"]}
    return [par_para_julgar(dados, frase_de, par) for par in dados["pares"]]


def mensagem(par, lado):
    esquerdo, direito = (par["do_candidato"], par["da_base"]) if lado == "esquerdo" else (par["da_base"], par["do_candidato"])
    return juiz.mensagem_do_juiz(par["frase"], esquerdo, direito)


def marca_do_pedido(quem, rubrica, texto, de_novo):
    return hashlib.sha256(json.dumps([quem["modelo_no_pi"], quem["raciocinio"], rubrica, texto, de_novo], ensure_ascii=False).encode("utf-8")).hexdigest()


def ler_a_guarda():
    if not GUARDA.exists():
        return {}
    linhas = [json.loads(linha) for linha in GUARDA.read_text(encoding="utf-8").splitlines() if linha.strip()]
    return {linha["marca"]: linha for linha in linhas}


def guardar(guarda, linha):
    with TRAVA:
        guarda[linha["marca"]] = linha
        GUARDA.parent.mkdir(exist_ok=True)
        with GUARDA.open("a", encoding="utf-8") as arquivo:
            arquivo.write(json.dumps(linha, ensure_ascii=False) + "\n")


def chamar_o_pi(quem, rubrica, texto):
    comando = ["pi", "-p", *SEM_NADA_DO_PROJETO, "--model", quem["modelo_no_pi"], "--thinking", quem["raciocinio"], "--system-prompt", rubrica, "--", texto]
    inicio = time.monotonic()
    feito = subprocess.run(comando, capture_output=True, text=True, timeout=PRAZO_DE_UM_PEDIDO, cwd="/tmp", check=False)
    return {"texto": feito.stdout.strip(), "saiu_com": feito.returncode, "erro": feito.stderr.strip()[-300:], "segundos": round(time.monotonic() - inicio, 1)}


def chamar_com_paciencia(quem, rubrica, texto):
    for tentativa in range(TENTATIVAS):
        try:
            resposta = chamar_o_pi(quem, rubrica, texto)
        except subprocess.TimeoutExpired:
            resposta = {"texto": "", "saiu_com": None, "erro": "passou do prazo", "segundos": PRAZO_DE_UM_PEDIDO}
        if resposta["saiu_com"] == 0 and resposta["texto"]:
            return resposta
        time.sleep(ESPERA_ENTRE_TENTATIVAS * (tentativa + 1))
    return resposta


def resposta_de(guarda, quem, rubrica, pedido):
    texto, de_novo = pedido
    marca = marca_do_pedido(quem, rubrica, texto, de_novo)
    if marca in guarda:
        return guarda[marca]
    resposta = chamar_com_paciencia(quem, rubrica, texto)
    if resposta["saiu_com"] != 0 or not resposta["texto"]:
        return {**resposta, "marca": marca, "falhou": True}
    linha = {**resposta, "marca": marca, "juiz": quem["id"]}
    guardar(guarda, linha)
    return linha


def perguntar(mesa_do_juiz, par, lado):
    guarda, quem, rubrica = mesa_do_juiz
    voto, segundos = None, 0.0
    for de_novo in range(juiz.PERGUNTAS_POR_PAR):
        resposta = resposta_de(guarda, quem, rubrica, (mensagem(par, lado), de_novo))
        segundos += resposta["segundos"]
        voto = juiz.objeto_da_resposta(resposta["texto"])
        if juiz.voto_valido(voto):
            break
    return {**juiz.veredito({**par, "lado": lado}, voto, 0.0), "perguntas": de_novo + 1, "segundos": round(segundos, 1)}


def sem_os_textos(visto):
    return {campo: valor for campo, valor in visto.items() if campo not in ("pago_usd",)}


def julgar_um(mesa_do_juiz, par):
    primeiro = perguntar(mesa_do_juiz, par, par["lado"])
    segundo = perguntar(mesa_do_juiz, par, juiz.outro_lado(par["lado"]))
    junto = juiz.juntar_os_lados(primeiro, segundo)
    return {**sem_os_textos(junto), "par": par["id"], "segundos": round(primeiro["segundos"] + segundo["segundos"], 1)}


def julgar_todos(mesa_do_juiz, pares, paralelo):
    feitos = []

    def um(par):
        visto = julgar_um(mesa_do_juiz, par)
        with TRAVA:
            feitos.append(visto)
            if len(feitos) % 10 == 0:
                sys.stderr.write(f"  {mesa_do_juiz[1]['id']}: {len(feitos)} de {len(pares)} pares\n")
        return visto

    with ThreadPoolExecutor(max_workers=paralelo) as fila:
        return list(fila.map(um, pares))


def resumo_do_juiz(quem, vereditos):
    contam = [visto for visto in vereditos if visto["resultado"] in juiz.PONTOS]
    return {
        **quem,
        "pares": len(vereditos),
        "com_veredito": len(contam),
        "firmeza_dos_lados": juiz.firmeza_dos_lados(vereditos),
        "segundos_por_pergunta": round(sum(visto["segundos"] for visto in vereditos) / max(1, sum(visto["perguntas"] for visto in vereditos)), 1),
        "pago_usd": 0.0,
        "pago_com": "assinatura",
    }


def gravar(dados, juizes, vereditos):
    conteudo = {
        "_": MARCA,
        "sobre": "O que cada juiz de assinatura disse de cada par da página de voto, perguntado duas vezes com os lados trocados, com a mesma rubrica e a mesma mensagem do juiz forte. Um erro grave só conta se aparece nas duas perguntas.",
        "assinatura_dos_dados": dados["assinatura"],
        "juizes": [resumo_do_juiz(quem, vereditos[quem["id"]]) for quem in juizes],
        "vereditos": vereditos,
    }
    linhas = json.dumps(conteudo, ensure_ascii=False, indent=1)
    SAIDA.write_text(linhas + "\n", encoding="utf-8")


def argumentos():
    leitor = argparse.ArgumentParser(description="Os juízes de assinatura (pelo pi, sem crédito de API) julgam os pares da página de voto, às cegas e com os lados trocados.")
    leitor.add_argument("--dados", default=str(AQUI / "dados.js"), help="o dados.js de onde saem os pares")
    leitor.add_argument("--pares", type=int, default=0, help="só os primeiros N pares (ensaio)")
    leitor.add_argument("--paralelo", type=int, default=4, help="pedidos ao mesmo tempo, por juiz")
    return leitor.parse_args()


def main():
    pedido = argumentos()
    bancada = mesa.montar()
    dados = ler_os_dados(pedido.dados)
    pares = pares_do_dono(dados, bancada)[: pedido.pares or None]
    juizes = bancada["tabela"]["juizes_de_assinatura"]
    guarda = ler_a_guarda()
    with ThreadPoolExecutor(max_workers=len(juizes)) as fila:
        listas = list(fila.map(lambda quem: julgar_todos((guarda, quem, bancada["rubrica"]), pares, pedido.paralelo), juizes))
    vereditos = {quem["id"]: lista for quem, lista in zip(juizes, listas)}
    gravar(dados, juizes, vereditos)
    for quem in juizes:
        sys.stdout.write(json.dumps(resumo_do_juiz(quem, vereditos[quem["id"]]), ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
