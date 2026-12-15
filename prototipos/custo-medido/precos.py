import os

from registros import ler_json

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

ENTRADA_EM_CACHE_POR_1M = {"gpt-4o": 1.25, "gpt-4o-mini": 0.075, "gpt-4.1": 0.50, "gpt-4.1-mini": 0.10}
TEXTO_DE_MODELO_DESCONHECIDO = {"entrada": 10.0, "saida": 40.0}
IMAGEM_SEM_USAGE_USD = 0.25
PARTES_DA_IMAGEM = ("entrada_de_texto", "entrada_de_imagem", "saida_de_imagem")


def _inteiro(dados, campo):
    return int(dados.get(campo) or 0)


def tokens_do_texto(uso):
    detalhe = uso.get("prompt_tokens_details") or {}
    return {"entrada": _inteiro(uso, "prompt_tokens"), "em_cache": _inteiro(detalhe, "cached_tokens"), "saida": _inteiro(uso, "completion_tokens")}


def tokens_da_imagem(uso):
    detalhe = uso.get("input_tokens_details")
    saida = {"saida_de_imagem": _inteiro(uso, "output_tokens"), "detalhe_da_saida": uso.get("output_tokens_details")}
    if not detalhe:
        return dict(saida, entrada_de_texto=_inteiro(uso, "input_tokens"), entrada_de_imagem=0)
    return dict(saida, entrada_de_texto=_inteiro(detalhe, "text_tokens"), entrada_de_imagem=_inteiro(detalhe, "image_tokens"))


class Precos:
    def __init__(self):
        tabela = ler_json(os.path.join(RAIZ, "engine", "precos.json"))
        self.texto, self.imagem = tabela["texto"], tabela["imagem"]

    def do_texto(self, modelo, uso):
        tarifa = self.texto.get(modelo, TEXTO_DE_MODELO_DESCONHECIDO)
        tokens = tokens_do_texto(uso)
        em_cache = ENTRADA_EM_CACHE_POR_1M.get(modelo, tarifa["entrada"])
        cheia = tokens["entrada"] - tokens["em_cache"]
        usd = (cheia * tarifa["entrada"] + tokens["em_cache"] * em_cache + tokens["saida"] * tarifa["saida"]) / 1e6
        return usd, tokens, bool(uso) and modelo in self.texto

    def da_imagem(self, modelo, uso):
        tarifa = self.imagem.get(modelo, {}).get("tarifa_por_1m_de_tokens")
        if not (uso and tarifa):
            return IMAGEM_SEM_USAGE_USD, {}, False
        tokens = tokens_da_imagem(uso)
        return sum(tokens[parte] * tarifa[parte] for parte in PARTES_DA_IMAGEM) / 1e6, tokens, True
