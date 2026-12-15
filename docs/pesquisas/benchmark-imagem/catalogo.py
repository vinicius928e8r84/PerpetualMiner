#!/usr/bin/env python3
"""A lista de modelos do benchmark da imagem gerada, lida ao vivo em 2026-12-15 (#1044).

Fontes: OpenRouter `GET /api/v1/images/models` (+ `/<id>/endpoints`) e fal `GET /v1/models?category=text-to-image`
(+ `/v1/models/pricing`). Entram os modelos de geração de imagem de uso geral que as duas contas oferecem hoje,
sem vetor, sem utilitário, sem LoRA, sem variante `:batch`/preview que repete outro modelo, e sem os que a fal já
marcou como descontinuados. Onde o mesmo modelo está nas duas contas, vale a conta de preço mais claro.
`usd_est` é o preço de tabela de uma imagem 1024x1024; o custo que vale é o medido (usage.cost / unidades cobradas).

Roda: `python3 catalogo.py` reescreve `modelos-openrouter.json` e `modelos-fal.json` (os ajustes ficam em `ajustes.json`).
"""
import json
from pathlib import Path

AQUI = Path(__file__).resolve().parent
LIDO_EM = "2026-12-15"
OR_1K = {"aspect_ratio": "1:1"}
OR_RES = {"aspect_ratio": "1:1", "resolution": "1K"}
FAL_SQ = {"image_size": "square_hd", "num_images": 1}
FAL_AR = {"aspect_ratio": "1:1", "num_images": 1}

# (id, nome, família, conta, id na API, pedido, usd_est, extra)
OR = "openrouter"
FAL = "fal"
LISTA = [
    # --- a imagem de hoje e o controle
    ("hoje", "gpt-image-2.5-flare (hoje, sem quality)", "OpenAI", OR, "openai/gpt-image-2.5-flare", OR_1K, 0.01317, {"papel": "linha_de_base"}),
    ("hoje-de-novo", "gpt-image-2.5-flare, segunda geração (controle)", "OpenAI", OR, "openai/gpt-image-2.5-flare", OR_1K, 0.01317, {"papel": "controle"}),
    # --- OpenAI
    ("gpt25-flare-low", "gpt-image-2.5-flare quality low", "OpenAI", OR, "openai/gpt-image-2.5-flare", {**OR_1K, "quality": "low"}, 0.0059, {}),
    ("gpt25-sunburst", "gpt-image-2.5-sunburst", "OpenAI", OR, "openai/gpt-image-2.5-sunburst", OR_1K, 0.0132, {}),
    ("gpt26-flare", "gpt-image-2.6-flare", "OpenAI", OR, "openai/gpt-image-2.6-flare", OR_1K, 0.0132, {}),
    ("gpt26-flare-low", "gpt-image-2.6-flare quality low", "OpenAI", OR, "openai/gpt-image-2.6-flare", {**OR_1K, "quality": "low"}, 0.0059, {}),
    ("gpt26-sunburst", "gpt-image-2.6-sunburst", "OpenAI", OR, "openai/gpt-image-2.6-sunburst", OR_1K, 0.0132, {}),
    ("gpt-image-2", "gpt-image-2", "OpenAI", OR, "openai/gpt-image-2", OR_1K, 0.0132, {}),
    ("gpt54-image-2", "gpt-5.4-image-2", "OpenAI", OR, "openai/gpt-5.4-image-2", OR_1K, 0.02, {}),
    # --- Google
    ("nano-banana-pro", "Nano Banana Pro (Gemini 3 Pro Image)", "Google", FAL, "fal-ai/nano-banana-pro", {**FAL_AR, "resolution": "1K"}, 0.15, {}),
    ("nano-banana-2", "Nano Banana 2 (Gemini 3.1 Flash Image)", "Google", OR, "google/gemini-3.1-flash-image", OR_RES, 0.067, {}),
    ("nano-banana-3", "Nano Banana 3", "Google", OR, "google/gemini-nano-banana-3", OR_RES, 0.04, {}),
    ("nano-banana-21", "Nano Banana 2.1", "Google", OR, "google/gemini-nano-banana-2.1", OR_RES, 0.04, {}),
    ("nano-banana-2-lite", "Nano Banana 2 Lite (Gemini 3.1 Flash Lite Image)", "Google", OR, "google/gemini-3.1-flash-lite-image", OR_RES, 0.039, {}),
    ("nano-banana-1", "Nano Banana (Gemini 2.5 Flash Image)", "Google", OR, "google/gemini-2.5-flash-image", OR_1K, 0.039, {}),
    ("nano-banana-lite", "Nano Banana Lite", "Google", FAL, "google/nano-banana-lite", FAL_AR, 0.039, {"nota": "a fal cobra US$ 1 por 'unit' sem dizer o que é a unit; 0.039 é o preço do mesmo modelo na OpenRouter, até o ensaio medir"}),
    # --- Black Forest Labs
    ("flux3", "FLUX 3 Image", "BFL", OR, "black-forest-labs/flux-3-image", OR_RES, 0.048, {}),
    ("flux31-high", "FLUX 3.1 Image high", "BFL", OR, "black-forest-labs/flux-3-1-image", {**OR_RES, "quality": "high"}, 0.015, {}),
    ("flux31-low", "FLUX 3.1 Image low", "BFL", OR, "black-forest-labs/flux-3-1-image", {**OR_RES, "quality": "low"}, 0.0075, {}),
    ("flux31-fast", "FLUX 3.1 Image Fast", "BFL", FAL, "blackforestlabs/flux-3.1/fast/text-to-image", {"aspect_ratio": "1:1", "resolution": "1k"}, 0.015, {}),
    ("flux3-klein", "FLUX 3 Image Klein", "BFL", OR, "black-forest-labs/flux-3-image-klein", OR_RES, 0.009, {}),
    ("flux2-max", "FLUX.2 Max", "BFL", FAL, "fal-ai/flux-2-max", FAL_SQ, 0.073, {}),
    ("flux2-pro", "FLUX.2 Pro", "BFL", FAL, "fal-ai/flux-2-pro", FAL_SQ, 0.031, {}),
    ("flux2-turbo", "FLUX.2 Turbo", "BFL", FAL, "fal-ai/flux-2/turbo", FAL_SQ, 0.0084, {}),
    ("flux2-flash", "FLUX.2 Flash", "BFL", FAL, "fal-ai/flux-2/flash", FAL_SQ, 0.0052, {}),
    ("flux2-klein-9b", "FLUX.2 [klein] 9B", "BFL", FAL, "fal-ai/flux-2/klein/9b", FAL_SQ, 0.0063, {}),
    ("flux2-klein-4b", "FLUX.2 [klein] 4B (fal)", "BFL", FAL, "fal-ai/flux-2/klein/4b", FAL_SQ, 0.0052, {}),
    ("flux2-klein-4b-512", "FLUX.2 [klein] 4B a 512 px (fal)", "BFL", FAL, "fal-ai/flux-2/klein/4b", {"image_size": "square", "num_images": 1}, 0.00125,
     {"usd_no_pior_caso": 0.005, "nota": "a mesma chamada do flux2-klein-4b com image_size square (512x512): a fal cobra por megapixel, então 1/4 do preço se ela não arredondar para cima. Combinação acrescentada depois da triagem, para ver se o finalista mais barato chega a 1/100 do custo de hoje."}),
    ("flux2-klein-4b-molde", "FLUX.2 [klein] 4B com o prompt do Termo e da Frase (fal)", "BFL", FAL, "fal-ai/flux-2/klein/4b", FAL_SQ, 0.0052,
     {"prompt": "molde", "nota": "a mesma chamada do flux2-klein-4b, mas o prompt é o MOLDE de chamadas.py (Termo + Frase) em vez do que o motor escreve: em inglês o motor responde 'Image: None' e a imagem sai de uma palavra só. Combinação acrescentada depois da triagem, só nos Cartões em inglês."}),
    ("flux2-klein-4b-akash", "FLUX.2 [klein] 4B (OpenRouter, akashml)", "BFL", OR, "black-forest-labs/flux.2-klein-4b", {**OR_1K, "provider": {"only": ["akashml"]}}, 0.014, {"nota": "a AkashML cobra US$ 0.014 por imagem (a linha de US$ 0.001 é por megapixel de entrada); medido no ensaio: US$ 0.014"}),
    ("flux1-schnell", "FLUX.1 [schnell]", "BFL", FAL, "fal-ai/flux/schnell", FAL_SQ, 0.0032, {}),
    # --- ByteDance, Alibaba, Tencent, MiniMax, Kuaishou, Baidu, HiDream, Moss
    ("seedream-55", "Seedream 5.5", "ByteDance", OR, "bytedance-seed/seedream-5-5", OR_RES, 0.02, {}),
    ("seedream-50-pro", "Seedream 5.0 Pro", "ByteDance", OR, "bytedance-seed/seedream-5-0-pro", OR_RES, 0.045, {}),
    ("seedream-50-flash", "Seedream 5.0 Flash", "ByteDance", OR, "bytedance-seed/seedream-5-0-flash", OR_RES, 0.018, {}),
    ("qwen-image-3-pro", "Qwen-Image 3 Pro", "Alibaba", OR, "qwen/qwen-image-3-pro", OR_RES, 0.04, {}),
    ("qwen-image-3", "Qwen-Image 3", "Alibaba", OR, "qwen/qwen-image-3", OR_RES, 0.03, {}),
    ("qwen-image-21-turbo", "Qwen-Image 2.1 Turbo", "Alibaba", OR, "qwen/qwen-image-2.1-turbo", OR_RES, 0.0184, {}),
    ("z-image-turbo", "Z-Image-Turbo", "Alibaba", FAL, "fal-ai/z-image/turbo", FAL_SQ, 0.0052, {}),
    ("wan27-pro", "Wan 2.7 Pro", "Alibaba", FAL, "fal-ai/wan/v2.7/pro/text-to-image", FAL_SQ, 0.075, {}),
    ("wan27", "Wan 2.7", "Alibaba", FAL, "fal-ai/wan/v2.7/text-to-image", FAL_SQ, 0.03, {}),
    ("hy-image-35", "Hy-Image 3.5 preview", "Tencent", OR, "tencent/hy-image-v3.5-preview", OR_RES, 0.0225, {}),
    ("hunyuan-image-3", "HunyuanImage 3.0", "Tencent", FAL, "fal-ai/hunyuan-image/v3/text-to-image", FAL_SQ, 0.105, {}),
    ("minimax-h3", "MiniMax H3 Image", "MiniMax", FAL, "minimax/h3-image/text-to-image", {"image_size": "square_hd", "num_images": 1}, 0.015, {"nota": "cobrado por token: US$ 2.30/M de texto e US$ 3.80/M de imagem"}),
    ("minimax-h3-fast", "MiniMax H3 Image Highspeed", "MiniMax", FAL, "minimax/h3-image/highspeed/text-to-image", {"image_size": "square_hd", "num_images": 1}, 0.015, {}),
    ("kling-v4", "Kling Image V4", "Kuaishou", FAL, "kling/v4/text-to-image", {"aspect_ratio": "1:1", "resolution": "2K"}, 0.063, {}),
    ("kling-o3", "Kling Image O3", "Kuaishou", FAL, "fal-ai/kling-image/o3/text-to-image", {"aspect_ratio": "1:1", "resolution": "1K"}, 0.028, {}),
    ("ernie-image", "ERNIE Image", "Baidu", FAL, "fal-ai/ernie-image", FAL_SQ, 0.031, {"ligado": False, "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0"}),
    ("ernie-image-turbo", "ERNIE Image Turbo", "Baidu", FAL, "fal-ai/ernie-image/turbo", FAL_SQ, 0.0105, {"ligado": False, "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0"}),
    ("hidream-o1", "HiDream O1 Image", "HiDream", FAL, "fal-ai/hidream-o1-image", FAL_SQ, 0.0105, {"ligado": False, "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0"}),
    ("hidream-o1-dev", "HiDream O1 Image dev", "HiDream", FAL, "fal-ai/hidream-o1-image/dev", FAL_SQ, 0.0052, {"ligado": False, "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0"}),
    ("moss-image", "MOSS Image", "OpenMOSS", FAL, "fal-ai/moss-image", FAL_SQ, 0.052, {"ligado": False, "nota": "listado na fal em 15/12, mas o endpoint respondeu HTTP 410 (deprecated) na triagem; a US$ 0"}),
    # --- xAI, Microsoft, Meta, Krea, Luma, Ideogram, Recraft, Sourceful, Bria
    ("grok-imagine-low", "Grok Imagine Image 2.0 low", "xAI", FAL, "xai/grok-imagine-image/v2.0/text-to-image", {"aspect_ratio": "1:1", "resolution": "1k", "quality": "low", "num_images": 1}, 0.04, {"nota": "página da fal: US$ 0.04 por imagem 1K low (a API diz US$ 0.01 por unit)"}),
    ("mai-image-27", "MAI-Image-2.7", "Microsoft", OR, "microsoft/mai-image-2.7", OR_1K, 0.05, {}),
    ("mai-image-27-flash", "MAI-Image-2.7 Flash", "Microsoft", OR, "microsoft/mai-image-2.7-flash", OR_1K, 0.015, {}),
    ("muse-image", "Meta Muse Image", "Meta", FAL, "meta/muse-image/text-to-image", FAL_AR, 0.01, {}),
    ("krea-3", "Krea 3", "Krea", FAL, "krea/v3/text-to-image", FAL_SQ, 0.026, {}),
    ("krea-2-medium-turbo", "Krea 2 Medium Turbo", "Krea", OR, "krea/krea-2-medium-turbo", OR_RES, 0.015, {}),
    ("luma-uni1", "Luma Uni-1", "Luma", FAL, "luma/agent/uni-1/v1/text-to-image", FAL_AR, 0.042, {"nota": "página da fal: US$ 0.042 por imagem (a API diz US$ 0.003 por imagem)"}),
    ("luma-uni1-max", "Luma Uni-1 Max", "Luma", FAL, "luma/agent/uni-1/v1/max", FAL_AR, 0.042, {"nota": "página da fal do Uni-1: US$ 0.042 por imagem; a do Max não foi lida"}),
    ("ideogram-46-medium", "Ideogram 4.6 medium", "Ideogram", FAL, "ideogram/v4.6", {**FAL_SQ, "quality": "medium"}, 0.06, {"nota": "página da fal: medium US$ 0.06 até 2K"}),
    ("ideogram-46-very-low", "Ideogram 4.6 very low", "Ideogram", FAL, "ideogram/v4.6", {**FAL_SQ, "quality": "very_low"}, 0.008, {}),
    ("recraft-41-pro", "Recraft V4.1 Pro", "Recraft", FAL, "fal-ai/recraft/v4.1/pro/text-to-image", {"image_size": "square_hd"}, 0.21, {}),
    ("recraft-41", "Recraft V4.1", "Recraft", OR, "recraft/recraft-v4.1", OR_1K, 0.035, {}),
    ("recraft-41-flash-v2", "Recraft V4.1 Flash V2", "Recraft", OR, "recraft/recraft-v4.1-flash-v2", OR_1K, 0.007, {}),
    ("riverflow-26-pro", "Riverflow V2.6 Pro", "Sourceful", OR, "sourceful/riverflow-v2.6-pro", OR_RES, 0.13, {}),
    ("riverflow-25-fast", "Riverflow V2.5 Fast", "Sourceful", OR, "sourceful/riverflow-v2.5-fast", OR_RES, 0.019, {}),
    ("fibo-2", "Bria Fibo 2.0", "Bria", FAL, "bria/fibo-2/generate", {"aspect_ratio": "1:1", "resolution": "1K"}, 0.04, {}),
]


# fal `GET /v1/models/pricing` (2026-12-15): o preço de uma unidade cobrada. O custo medido de uma chamada é o
# cabeçalho X-Fal-Billable-Units vezes este preço; o relatório confere a soma com `GET /v1/models/usage`.
FAL_UNIDADE = {
    "fal-ai/nano-banana-pro": (0.15, "images"), "google/nano-banana-lite": (1, "units"),
    "blackforestlabs/flux-3.1/fast/text-to-image": (0.015, "images"), "fal-ai/flux-2-max": (0.07, "megapixels"),
    "fal-ai/flux-2-pro": (0.03, "processed megapixels"), "fal-ai/flux-2/turbo": (0.008, "megapixels"),
    "fal-ai/flux-2/flash": (0.005, "megapixels"), "fal-ai/flux-2/klein/9b": (0.006, "megapixels"),
    "fal-ai/flux-2/klein/4b": (0.005, "megapixels"), "fal-ai/flux/schnell": (0.003, "megapixels"),
    "fal-ai/z-image/turbo": (0.005, "megapixels"), "fal-ai/wan/v2.7/pro/text-to-image": (0.075, "images"),
    "fal-ai/wan/v2.7/text-to-image": (0.03, "images"), "fal-ai/hunyuan-image/v3/text-to-image": (0.1, "megapixels"),
    "minimax/h3-image/text-to-image": (0.001, "units"), "minimax/h3-image/highspeed/text-to-image": (0.001, "units"),
    "kling/v4/text-to-image": (0.063, "units"), "fal-ai/kling-image/o3/text-to-image": (0.028, "images"),
    "fal-ai/ernie-image": (0.03, "megapixels"), "fal-ai/ernie-image/turbo": (0.01, "megapixels"),
    "fal-ai/hidream-o1-image": (0.01, "megapixels"), "fal-ai/hidream-o1-image/dev": (0.005, "megapixels"),
    "fal-ai/moss-image": (0.05, "megapixels"), "xai/grok-imagine-image/v2.0/text-to-image": (0.01, "units"),
    "meta/muse-image/text-to-image": (0.01, "images"), "krea/v3/text-to-image": (0.025, "megapixels"),
    "luma/agent/uni-1/v1/text-to-image": (0.003, "images"), "luma/agent/uni-1/v1/max": (0.003, "images"),
    "ideogram/v4.6": (0.001, "units"), "fal-ai/recraft/v4.1/pro/text-to-image": (0.21, "images"),
    "bria/fibo-2/generate": (0.04, "images"),
}
# Sem 'quality', a OpenAI escolhe sozinha; se escolher high, sai a ~US$ 0,053 (#1042). É o que o teto reserva.
PIOR_CASO_OPENAI = 0.10  # sem quality a OpenAI escolheu high: 3.122 tokens = US$ 0.0937 no ensaio de 15/12


def como_modelo(linha):
    id_, nome, familia, conta, api, pedido, usd, extra = linha
    extra = dict(extra)
    papel = extra.pop("papel", "candidato")
    modelo = {"id": id_, "nome": nome, "familia": familia, "conta": conta, "adaptador": conta, "modelo_na_api": api,
              "pedido": dict(pedido), "usd_por_imagem": usd, "ligado": True, **extra}
    if papel != "candidato":
        modelo[papel] = True
    if conta == FAL:
        modelo["usd_por_unidade"], modelo["unidade"] = FAL_UNIDADE[api]
    if api.startswith("openai/") and "quality" not in pedido:
        modelo["usd_no_pior_caso"] = PIOR_CASO_OPENAI
    return modelo


def escrever_lista(caminho, conta, modelos):
    sobre = "Gerado por catalogo.py em %s (DO NOT EDIT): os modelos da conta %s. Os ajustes estão em ajustes.json." % (LIDO_EM, conta)
    corpo = ",\n".join("  " + json.dumps(m, ensure_ascii=False, separators=(",", ":")) for m in modelos)
    # um modelo por linha: o arquivo fica abaixo do limite de tamanho dos ganchos
    caminho.write_text('{\n "sobre": %s,\n "modelos": [\n%s\n ]\n}\n' % (json.dumps(sobre, ensure_ascii=False), corpo), encoding="utf-8")


def principal():
    modelos = [como_modelo(linha) for linha in LISTA]
    ids = [m["id"] for m in modelos]
    assert len(ids) == len(set(ids)), "id repetido"
    for conta in ("openrouter", "fal"):
        escrever_lista(AQUI / ("modelos-%s.json" % conta), conta, [m for m in modelos if m["conta"] == conta])
    print("%d modelos; soma do preço de tabela de uma imagem de cada: US$ %.2f" % (len(ids), sum(m["usd_por_imagem"] for m in modelos)))


if __name__ == "__main__":
    principal()
