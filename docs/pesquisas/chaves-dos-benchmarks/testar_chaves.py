import argparse
import json
import os
import re
import stat
import sys
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass

ARQUIVO_PADRAO = "~/.config/benchmarks-pm.env"
TETO_MAXIMO = 50.0
CAMBIO = 5.71
MODELOS_DA_FAL = ["fal-ai/z-image/turbo", "fal-ai/flux/schnell", "ideogram/v4.6"]
CHAVES_DO_OPENROUTER = ["OPENROUTER_API_KEY", "OPENROUTER_API_KEY_CUSTO"]
LINHAS_CONHECIDAS = {"TETO_USD", "FAL_KEY", "OPENAI_API_KEY", *CHAVES_DO_OPENROUTER}
PRECO_DO_GPT_4_1_MINI = {"prompt_tokens": 0.4e-6, "completion_tokens": 1.6e-6}


def _base(nome, padrao):
    return os.environ.get(nome, padrao).rstrip("/")


OPENROUTER = _base("BENCH_OPENROUTER_BASE", "https://openrouter.ai/api/v1")
FAL_API = _base("BENCH_FAL_API_BASE", "https://api.fal.ai/v1")
FAL_RUN = _base("BENCH_FAL_RUN_BASE", "https://fal.run")
OPENAI = _base("BENCH_OPENAI_BASE", "https://api.openai.com/v1")


class Falha(Exception):
    pass


def _pedacos_do_segredo(segredo):
    if len(segredo) > 12:
        return [segredo, segredo[:12], segredo[-8:]]
    return [segredo]


class Relatorio:
    def __init__(self, segredos):
        self.pedacos = [p for s in segredos if len(s) >= 6 for p in _pedacos_do_segredo(s)]
        self.falhas = 0

    def limpo(self, texto):
        texto = str(texto)
        for pedaco in self.pedacos:
            texto = texto.replace(pedaco, "***")
        return re.sub(r"(sk-|Key )[^\s,]+", r"\1***", texto)[:300]

    def ok(self, nome, texto):
        print(f"OK     {nome}: {self.limpo(texto)}")

    def aviso(self, nome, texto):
        print(f"AVISO  {nome}: {self.limpo(texto)}")

    def falha(self, nome, texto):
        self.falhas += 1
        print(f"FALHA  {nome}: {self.limpo(texto)}")


@dataclass
class Rodada:
    rel: Relatorio
    teto: object
    centavos: bool


def usd(valor):
    casas = 2 if valor >= 0.1 else 6
    return f"US$ {valor:.{casas}f} (R$ {valor * CAMBIO:.{casas}f})".replace(".", ",")


def _estado_do_arquivo(caminho):
    try:
        return os.stat(caminho)
    except FileNotFoundError:
        raise Falha(f"{caminho} não existe; crie-o com o passo a passo (passo-a-passo.md)")


def _por_que_o_arquivo_nao_e_seguro(caminho, info):
    permissao = stat.S_IMODE(info.st_mode)
    if not stat.S_ISREG(info.st_mode):
        return f"{caminho} não é um arquivo comum"
    if permissao & 0o077:
        return f"{caminho} tem permissão {oct(permissao)}; rode: chmod 600 {caminho}"
    if info.st_uid != os.getuid():
        return f"{caminho} é de outro usuário (uid {info.st_uid})"
    return None


def _conferir_o_dono_e_a_permissao(caminho):
    motivo = _por_que_o_arquivo_nao_e_seguro(caminho, _estado_do_arquivo(caminho))
    if motivo:
        raise Falha(motivo)


def _sem_aspas(valor):
    if len(valor) < 2:
        return valor
    if valor[0] == valor[-1] and valor[0] in "'\"":
        return valor[1:-1]
    return valor


def _par_da_linha(linha, numero):
    linha = linha.strip()
    if not linha or linha.startswith("#"):
        return None
    linha = linha.removeprefix("export ").strip()
    if "=" not in linha:
        raise Falha(f"linha {numero} do arquivo não tem a forma NOME=valor")
    nome, valor = linha.split("=", 1)
    return nome.strip(), _sem_aspas(valor.strip())


def ler_o_arquivo(caminho):
    caminho = os.path.expanduser(caminho)
    _conferir_o_dono_e_a_permissao(caminho)
    with open(caminho, encoding="utf-8") as arquivo:
        pares = [_par_da_linha(linha, numero) for numero, linha in enumerate(arquivo, 1)]
    return dict(par for par in pares if par)


def _json(bruto):
    texto = bruto.decode("utf-8", "replace")
    try:
        return json.loads(texto or "null")
    except ValueError:
        return {"bruto": texto[:200]}


def pedir(metodo, url, cabecalhos, corpo=None):
    dados = None if corpo is None else json.dumps(corpo).encode("utf-8")
    todos = {**cabecalhos, "Content-Type": "application/json", "User-Agent": "pm-benchmarks-teste-de-chaves"}
    pedido = urllib.request.Request(url, data=dados, method=metodo, headers=todos)
    try:
        with urllib.request.urlopen(pedido, timeout=120) as resposta:
            return resposta.status, _json(resposta.read())
    except urllib.error.HTTPError as erro:
        return erro.code, _json(erro.read())
    except urllib.error.URLError as erro:
        raise Falha(f"sem conexão com {urllib.parse.urlsplit(url).netloc}: {erro.reason}")


def mensagem_de_erro(dados):
    if not isinstance(dados, dict):
        return str(dados)[:200]
    erro = dados.get("error", dados.get("detail", dados))
    if isinstance(erro, dict):
        return next((str(erro[k]) for k in ("message", "type") if erro.get(k)), json.dumps(erro))[:200]
    return str(erro)[:200]


def chave_aceita(rodada, nome, resposta, quem):
    status, dados = resposta
    if status == 200:
        return True
    rodada.rel.falha(nome, f"{quem} recusou a chave (HTTP {status}: {mensagem_de_erro(dados)})")
    return False


def chamada_de_centavos(rodada, nome, resposta, descrever):
    status, dados = resposta
    texto = descrever(dados or {}) if status == 200 else None
    if texto is None:
        rodada.rel.falha(nome, f"a chamada de centavos falhou (HTTP {status}: {mensagem_de_erro(dados)})")
    else:
        rodada.rel.ok(nome, texto)


def conferir_o_teto(valores, rel):
    try:
        teto = float(valores.get("TETO_USD", "").replace(",", "."))
    except ValueError:
        rel.falha("TETO_USD", f"falta a linha TETO_USD={TETO_MAXIMO:g} (ou o valor não é um número)")
        return None
    if not 0 < teto <= TETO_MAXIMO:
        rel.falha("TETO_USD", f"{teto} está fora do aprovado (maior que 0 e no máximo {TETO_MAXIMO:g})")
        return None
    rel.ok("TETO_USD", f"{usd(teto)} (o aprovado é até US$ {TETO_MAXIMO:g})")
    return teto


def problemas_da_chave_do_openrouter(info, teto):
    limite = info.get("limit")
    if limite is None:
        return [("falha", "a chave vale, mas está sem limite de crédito; edite a chave e ponha o Credit limit do passo a passo")]
    problemas = []
    if teto is not None and float(limite) > teto:
        problemas.append(("falha", f"o limite da chave ({usd(float(limite))}) passa do TETO_USD ({usd(teto)})"))
    if info.get("limit_reset"):
        problemas.append(("aviso", f"o limite renova ({info['limit_reset']}); o passo a passo pede um limite sem renovação"))
    if info.get("is_management_key") or info.get("is_provisioning_key"):
        problemas.append(("falha", "é uma chave de gerenciamento; os benchmarks pedem uma chave comum de API"))
    return problemas


def resumo_da_chave_do_openrouter(info):
    limite = float(info["limit"])
    usado = float(info.get("usage") or 0)
    restante = float(info.get("limit_remaining") or 0)
    expira = info.get("expires_at") or "nunca"
    return f"chave aceita; limite {usd(limite)}, gasto {usd(usado)}, resta {usd(restante)}, expira {expira}"


def descrever_o_openrouter(dados):
    custo = float((dados.get("usage") or {}).get("cost") or 0)
    return f"chamada de centavos respondeu ({dados.get('model')}); custou {usd(custo)}"


def pedido_de_centavos_do_openrouter():
    return {
        "model": "qwen/qwen3.7-flash",
        "messages": [{"role": "user", "content": "Responda só: ok"}],
        "max_tokens": 5,
        "provider": {"data_collection": "deny"},
        "reasoning": {"enabled": False},
    }


def conferir_o_openrouter(rodada, nome, chave):
    if not chave.startswith("sk-or-"):
        rodada.rel.falha(nome, "não parece uma chave do OpenRouter (elas começam com sk-or-)")
        return 0.0
    cabecalhos = {"Authorization": f"Bearer {chave}"}
    resposta = pedir("GET", f"{OPENROUTER}/key", cabecalhos)
    if not chave_aceita(rodada, nome, resposta, "o OpenRouter"):
        return 0.0
    info = (resposta[1] or {}).get("data") or {}
    for tipo, texto in problemas_da_chave_do_openrouter(info, rodada.teto):
        getattr(rodada.rel, tipo)(nome, texto)
    if info.get("limit") is None:
        return 0.0
    rodada.rel.ok(nome, resumo_da_chave_do_openrouter(info))
    if rodada.centavos:
        resposta = pedir("POST", f"{OPENROUTER}/chat/completions", cabecalhos, pedido_de_centavos_do_openrouter())
        chamada_de_centavos(rodada, nome, resposta, descrever_o_openrouter)
    return float(info["limit"])


def conferir_as_chaves_do_openrouter(rodada, valores):
    if not valores.get("OPENROUTER_API_KEY"):
        rodada.rel.falha("OPENROUTER_API_KEY", "falta a linha OPENROUTER_API_KEY=")
    presentes = [nome for nome in CHAVES_DO_OPENROUTER if valores.get(nome)]
    limites = sum(conferir_o_openrouter(rodada, nome, valores[nome]) for nome in presentes)
    if rodada.teto is not None and limites > rodada.teto:
        rodada.rel.falha("OpenRouter", f"a soma dos limites das chaves ({usd(limites)}) passa do TETO_USD ({usd(rodada.teto)})")


def precos_da_fal(dados):
    return {p.get("endpoint_id"): p for p in (dados or {}).get("prices") or []}


def modelos_sem_preco(precos):
    return [m for m in MODELOS_DA_FAL if m not in precos]


def resumo_dos_precos_da_fal(precos):
    return "; ".join(f"{m} US$ {precos[m]['unit_price']} por {precos[m]['unit']}" for m in MODELOS_DA_FAL if m in precos)


def consulta_dos_precos_da_fal():
    return urllib.parse.urlencode([("endpoint_id", m) for m in MODELOS_DA_FAL])


def descrever_a_imagem_da_fal(dados):
    if not dados.get("images"):
        return None
    return "chamada de centavos gerou 1 imagem 256x256 no FLUX.1 schnell; custo de tabela até US$ 0,003"


def pedido_de_centavos_da_fal():
    return {"prompt": "a red apple on a white table", "image_size": {"width": 256, "height": 256},
            "num_inference_steps": 1, "num_images": 1, "enable_safety_checker": True}


def conferir_a_fal(rodada, chave):
    if ":" not in chave:
        rodada.rel.falha("FAL_KEY", "não parece uma chave da fal (elas têm a forma id:segredo)")
        return
    cabecalhos = {"Authorization": f"Key {chave}"}
    resposta = pedir("GET", f"{FAL_API}/models/pricing?{consulta_dos_precos_da_fal()}", cabecalhos)
    if not chave_aceita(rodada, "FAL_KEY", resposta, "a fal"):
        return
    precos = precos_da_fal(resposta[1])
    rodada.rel.ok("FAL_KEY", f"chave aceita; preços de hoje: {resumo_dos_precos_da_fal(precos)}")
    faltam = modelos_sem_preco(precos)
    if faltam:
        rodada.rel.falha("FAL_KEY", f"a fal não devolveu preço para {', '.join(faltam)}")
    if rodada.centavos:
        resposta = pedir("POST", f"{FAL_RUN}/fal-ai/flux/schnell", cabecalhos, pedido_de_centavos_da_fal())
        chamada_de_centavos(rodada, "FAL_KEY", resposta, descrever_a_imagem_da_fal)


def descrever_a_openai(dados):
    uso = dados.get("usage") or {}
    custo = sum(uso.get(campo, 0) * preco for campo, preco in PRECO_DO_GPT_4_1_MINI.items())
    return f"chamada de centavos respondeu (gpt-4.1-mini); custo de tabela {usd(custo)}"


def conferir_a_openai(rodada, chave):
    if not chave.startswith("sk-"):
        rodada.rel.falha("OPENAI_API_KEY", "não parece uma chave da OpenAI (elas começam com sk-)")
        return
    cabecalhos = {"Authorization": f"Bearer {chave}"}
    if not chave_aceita(rodada, "OPENAI_API_KEY", pedir("GET", f"{OPENAI}/models", cabecalhos), "a OpenAI"):
        return
    rodada.rel.ok("OPENAI_API_KEY", "chave aceita (a OpenAI não informa o limite de gasto pela API; confira no painel do projeto)")
    if rodada.centavos:
        corpo = {"model": "gpt-4.1-mini", "messages": [{"role": "user", "content": "Responda só: ok"}], "max_tokens": 5}
        chamada_de_centavos(rodada, "OPENAI_API_KEY", pedir("POST", f"{OPENAI}/chat/completions", cabecalhos, corpo), descrever_a_openai)


def conferir_as_chaves(rodada, valores):
    conferir_as_chaves_do_openrouter(rodada, valores)
    if valores.get("FAL_KEY"):
        conferir_a_fal(rodada, valores["FAL_KEY"])
    else:
        rodada.rel.falha("FAL_KEY", "falta a linha FAL_KEY=")
    if valores.get("OPENAI_API_KEY"):
        conferir_a_openai(rodada, valores["OPENAI_API_KEY"])
    for nome in sorted(set(valores) - LINHAS_CONHECIDAS):
        rodada.rel.aviso(nome, "linha que este teste não conhece; foi ignorada")


def rodar(arquivo, centavos):
    valores = ler_o_arquivo(arquivo)
    rel = Relatorio(v for n, v in valores.items() if n != "TETO_USD")
    rel.ok("arquivo", f"{arquivo} existe, é seu e tem permissão 600")
    print("Modo: " + ("com chamadas de centavos" if centavos else "grátis (nenhuma chamada paga; use --centavos para gastar menos de US$ 0,01)"))
    rodada = Rodada(rel, conferir_o_teto(valores, rel), centavos)
    try:
        conferir_as_chaves(rodada, valores)
    except Falha as erro:
        rel.falha("rede", erro)
    return rel.falhas


def main(argv=None):
    parser = argparse.ArgumentParser(description="Confere as chaves dos benchmarks sem imprimi-las.")
    parser.add_argument("--arquivo", default=ARQUIVO_PADRAO)
    parser.add_argument("--centavos", action="store_true",
                        help="faz também uma chamada paga mínima por chave (menos de US$ 0,01 no total)")
    args = parser.parse_args(argv)
    try:
        falhas = rodar(args.arquivo, args.centavos)
    except Falha as erro:
        print(f"FALHA  arquivo: {erro}")
        return 1
    print("Resultado: " + ("tudo certo" if falhas == 0 else f"{falhas} falha(s)"))
    return 0 if falhas == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
