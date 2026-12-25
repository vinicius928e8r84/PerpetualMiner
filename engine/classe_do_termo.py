import re

SEM_IMAGEM = "expression without image"
SEGUEM_PARA_A_IMAGEM = ("concrete", "abstract", "expression with literal image")

_LINHA_DA_CLASSE_RE = re.compile(r"^[^\S\n]*\*{0,2}Term class:(.*)$", re.IGNORECASE | re.MULTILINE)


def classe_do_termo(texto_do_cartao: str) -> str:
    linha = _LINHA_DA_CLASSE_RE.search(texto_do_cartao)
    classe = linha.group(1).strip(" \t\r*[]\"'.").lower() if linha else ""
    return classe if classe in (*SEGUEM_PARA_A_IMAGEM, SEM_IMAGEM) else ""


def segue_para_a_imagem(texto_do_cartao: str) -> bool:
    return classe_do_termo(texto_do_cartao) in SEGUEM_PARA_A_IMAGEM
