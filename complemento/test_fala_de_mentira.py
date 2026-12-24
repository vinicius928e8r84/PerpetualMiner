import base64
import time

TOKENS_DO_PEDIDO = 90
TOKENS_DO_AUDIO = 40
TOKENS_DO_TEXTO = 5
CUSTO_DA_FALA_DE_MENTIRA = (TOKENS_DO_PEDIDO * 2.5 + TOKENS_DO_AUDIO * 64 + TOKENS_DO_TEXTO * 10) / 1_000_000
SAIDA_COM_VOZ = ["text", "audio"]


def audio_da_openai(voz, texto):
    return ("mp3-da-openai|%s|%s" % (voz, texto)).encode("utf-8")


def texto_a_falar(corpo):
    return corpo["messages"][-1]["content"].split('"""\n', 1)[1].rsplit('\n"""', 1)[0]


def uso_da_fala():
    return {"prompt_tokens": TOKENS_DO_PEDIDO, "completion_tokens": TOKENS_DO_AUDIO + TOKENS_DO_TEXTO,
            "prompt_tokens_details": {"audio_tokens": 0}, "completion_tokens_details": {"audio_tokens": TOKENS_DO_AUDIO}}


class FalaDeMentira:
    dito_pela_voz = staticmethod(lambda texto: texto)
    uso_da_fala = staticmethod(uso_da_fala)
    demora_da_fala = 0

    def _fala_pelo_chat(self, autorizacao, corpo, erro):
        texto, voz = texto_a_falar(corpo), corpo["audio"]["voice"]
        self.falas.append((autorizacao, {"model": corpo["model"], "voice": voz, "input": texto, "store": corpo.get("store"), "instrucao": corpo["messages"][0]["content"]}))
        time.sleep(self.demora_da_fala)
        if self.recusa_da_fala:
            status, codigo = self.recusa_da_fala
            return erro(status, "recusado para %s" % autorizacao, "x", codigo)
        if (corpo["modalities"], corpo["audio"]["format"]) != (SAIDA_COM_VOZ, "mp3"):
            return erro(400, "This model requires audio output.", "invalid_request_error", "invalid_value")
        audio = {"data": base64.b64encode(audio_da_openai(voz, texto)).decode("ascii"), "transcript": self.dito_pela_voz(texto)}
        return 200, {"choices": [{"message": {"role": "assistant", "content": None, "audio": audio}}], "usage": self.uso_da_fala()}
