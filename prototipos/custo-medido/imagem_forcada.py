from contextlib import contextmanager, nullcontext

from complemento.motor import config_loader

NOTA_QUE_NENHUMA_FOTO_ALCANCA = 101
CAMPOS_DO_PIPELINE = {
    "result": "desfecho", "best_real_score": "nota_da_foto", "generated_score": "nota_da_gerada",
    "generated_attempted": "tentou_gerar", "unique_real_candidates": "fotos_baixadas", "actual_cost_usd": "imagem_na_tabela_usd",
}
LINHAS_COM_CUSTO_NA_TABELA = ("tokens", "image", "voice", "tts")
MARCAS_DA_TABELA = (("[image_judge]", "juiz"), ("[image_guard]", "triagem"))


def _sem_foto_que_baste(original):
    def base_config():
        config = original()
        config["image_judge"].update(real_min_score=NOTA_QUE_NENHUMA_FOTO_ALCANCA, real_skip_generate_score=NOTA_QUE_NENHUMA_FOTO_ALCANCA)
        return config
    return base_config


@contextmanager
def _forcada():
    original = config_loader.base_config
    config_loader.base_config = _sem_foto_que_baste(original)
    try:
        yield
    finally:
        config_loader.base_config = original


def geracao_forcada(ligada):
    return _forcada() if ligada else nullcontext()


def detalhes_do_pipeline(custos):
    pipeline = [linha for linha in custos if linha.get("type") == "image_pipeline"]
    final = pipeline[-1] if pipeline else {}
    return {nome: final.get(campo) for campo, nome in CAMPOS_DO_PIPELINE.items()}


def etapa_na_tabela(linha):
    if linha.get("type") == "image":
        return "imagem_gerada"
    if linha.get("type") in ("voice", "tts"):
        return "voz"
    palavra = str(linha.get("keyword") or "")
    return next((etapa for marca, etapa in MARCAS_DA_TABELA if marca in palavra), "texto")


def tabela_do_motor_por_etapa(custos):
    por_etapa = {}
    for linha in custos:
        if linha.get("type") in LINHAS_COM_CUSTO_NA_TABELA:
            etapa = etapa_na_tabela(linha)
            por_etapa[etapa] = round(por_etapa.get(etapa, 0.0) + float(linha.get("cost_usd") or 0), 6)
    return por_etapa
