#!/usr/bin/env python3
"""A lista de modelos do benchmark da imagem gerada, lida ao vivo em 2026-12-15 (#1044).

Fontes: OpenRouter `GET /api/v1/images/models` (+ `/<id>/endpoints`) e fal `GET /v1/models?category=text-to-image`
(+ `/v1/models/pricing`). Entram os modelos de geração de imagem de uso geral que as duas contas oferecem hoje,
sem vetor, sem utilitário, sem LoRA, sem variante `:batch`/preview que repete outro modelo, e sem os que a fal já
marcou como descontinuados. Onde o mesmo modelo está nas duas contas, vale a conta de preço mais claro.
`usd_est` é o preço de tabela de uma imagem 1024x1024; o custo que vale é o medido (usage.cost / unidades cobradas).

Roda: `python3 catalogo.py` reescreve a lista de `modelos.json`.
"""
import json
from pathlib import Path

AQUI = Path(__file__).resolve().parent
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
    ("nano-banana-lite", "Nano Banana Lite", "Google", FAL, "google/nano-banana-lite", FAL_AR, 0.02, {}),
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
    ("flux2-klein-4b-akash", "FLUX.2 [klein] 4B (OpenRouter, akashml)", "BFL", OR, "black-forest-labs/flux.2-klein-4b", {**OR_1K, "provider": {"only": ["akashml"]}}, 0.001, {}),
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
    ("minimax-h3", "MiniMax H3 Image", "MiniMax", FAL, "minimax/h3-image/text-to-image", {"image_size": "square_hd", "num_images": 1}, 0.015, {}),
    ("minimax-h3-fast", "MiniMax H3 Image Highspeed", "MiniMax", FAL, "minimax/h3-image/highspeed/text-to-image", {"image_size": "square_hd", "num_images": 1}, 0.015, {}),
    ("kling-v4", "Kling Image V4", "Kuaishou", FAL, "kling/v4/text-to-image", {"aspect_ratio": "1:1", "resolution": "2K"}, 0.063, {}),
    ("kling-o3", "Kling Image O3", "Kuaishou", FAL, "fal-ai/kling-image/o3/text-to-image", {"aspect_ratio": "1:1", "resolution": "1K"}, 0.028, {}),
    ("ernie-image", "ERNIE Image", "Baidu", FAL, "fal-ai/ernie-image", FAL_SQ, 0.031, {}),
    ("ernie-image-turbo", "ERNIE Image Turbo", "Baidu", FAL, "fal-ai/ernie-image/turbo", FAL_SQ, 0.0105, {}),
    ("hidream-o1", "HiDream O1 Image", "HiDream", FAL, "fal-ai/hidream-o1-image", FAL_SQ, 0.0105, {}),
    ("hidream-o1-dev", "HiDream O1 Image dev", "HiDream", FAL, "fal-ai/hidream-o1-image/dev", FAL_SQ, 0.0052, {}),
    ("moss-image", "MOSS Image", "OpenMOSS", FAL, "fal-ai/moss-image", FAL_SQ, 0.052, {}),
    # --- xAI, Microsoft, Meta, Krea, Luma, Ideogram, Recraft, Sourceful, Bria
    ("grok-imagine-low", "Grok Imagine Image 2.0 low", "xAI", FAL, "xai/grok-imagine-image/v2.0/text-to-image", {"aspect_ratio": "1:1", "resolution": "1k", "quality": "low", "num_images": 1}, 0.01, {}),
    ("mai-image-27", "MAI-Image-2.7", "Microsoft", OR, "microsoft/mai-image-2.7", OR_1K, 0.05, {}),
    ("mai-image-27-flash", "MAI-Image-2.7 Flash", "Microsoft", OR, "microsoft/mai-image-2.7-flash", OR_1K, 0.015, {}),
    ("muse-image", "Meta Muse Image", "Meta", FAL, "meta/muse-image/text-to-image", FAL_AR, 0.01, {}),
    ("krea-3", "Krea 3", "Krea", FAL, "krea/v3/text-to-image", FAL_SQ, 0.026, {}),
    ("krea-2-medium-turbo", "Krea 2 Medium Turbo", "Krea", OR, "krea/krea-2-medium-turbo", OR_RES, 0.015, {}),
    ("luma-uni1", "Luma Uni-1", "Luma", FAL, "luma/agent/uni-1/v1/text-to-image", FAL_AR, 0.003, {}),
    ("luma-uni1-max", "Luma Uni-1 Max", "Luma", FAL, "luma/agent/uni-1/v1/max", FAL_AR, 0.003, {}),
    ("ideogram-46-medium", "Ideogram 4.6 medium", "Ideogram", FAL, "ideogram/v4.6", {**FAL_SQ, "quality": "medium"}, 0.03, {}),
    ("ideogram-46-very-low", "Ideogram 4.6 very low", "Ideogram", FAL, "ideogram/v4.6", {**FAL_SQ, "quality": "very_low"}, 0.008, {}),
    ("recraft-41-pro", "Recraft V4.1 Pro", "Recraft", FAL, "fal-ai/recraft/v4.1/pro/text-to-image", {"image_size": "square_hd"}, 0.21, {}),
    ("recraft-41", "Recraft V4.1", "Recraft", OR, "recraft/recraft-v4.1", OR_1K, 0.035, {}),
    ("recraft-41-flash-v2", "Recraft V4.1 Flash V2", "Recraft", OR, "recraft/recraft-v4.1-flash-v2", OR_1K, 0.007, {}),
    ("riverflow-26-pro", "Riverflow V2.6 Pro", "Sourceful", OR, "sourceful/riverflow-v2.6-pro", OR_RES, 0.13, {}),
    ("riverflow-25-fast", "Riverflow V2.5 Fast", "Sourceful", OR, "sourceful/riverflow-v2.5-fast", OR_RES, 0.019, {}),
    ("fibo-2", "Bria Fibo 2.0", "Bria", FAL, "bria/fibo-2/generate", {"aspect_ratio": "1:1", "resolution": "1K"}, 0.04, {}),
]


def como_modelo(linha):
    id_, nome, familia, conta, api, pedido, usd, extra = linha
    pedido = dict(pedido)
    provedor = pedido.pop("provider", None)
    modelo = {"id": id_, "nome": nome, "familia": familia, "conta": conta, "adaptador": conta, "modelo_na_api": api,
              "pedido": pedido, "usd_est": usd, "ligado": True, **extra}
    if provedor:
        modelo["provedor"] = provedor
    return modelo


def principal():
    caminho = AQUI / "modelos.json"
    tabela = json.loads(caminho.read_text(encoding="utf-8"))
    modelos = [como_modelo(linha) for linha in LISTA]
    tabela["modelos"] = modelos
    resto = {k: v for k, v in tabela.items() if k != "modelos"}
    corpo = ",\n".join("  " + json.dumps(m, ensure_ascii=False, separators=(",", ":")) for m in modelos)
    # um modelo por linha: o arquivo fica abaixo do limite de tamanho dos ganchos
    caminho.write_text(json.dumps(resto, ensure_ascii=False, indent=1)[:-2] + ',\n "modelos": [\n' + corpo + "\n ]\n}\n", encoding="utf-8")
    ids = [m["id"] for m in tabela["modelos"]]
    assert len(ids) == len(set(ids)), "id repetido"
    print("%d modelos; soma do preço de tabela de uma imagem de cada: US$ %.2f" % (len(ids), sum(m["usd_est"] for m in tabela["modelos"])))


if __name__ == "__main__":
    principal()
