import re

TEXTOS = {
    "ANK-01.parado": "PerpetualMiner…",
    "ANK-01.enviando": "PerpetualMiner · {feitos} de {total}",
    "ANK-02.titulo": "PerpetualMiner",
    "ANK-02.conexao": "Conexão com o Anki",
    "ANK-02.ligada": "Ligada",
    "ANK-02.desligada": "Desligada. O motivo está no registro da pasta user_files (Ferramentas › Extensões › Ver arquivos).",
    "ANK-02.versao": "Versão",
    "ANK-02.perfil": "Perfil",
    "ANK-02.semPerfil": "Nenhum perfil aberto",
    "ANK-02.envio": "Envio",
    "ANK-02.semEnvio": "Nenhum Envio ainda",
    "ANK-02.progresso": "{feitos} de {total} {total|cartão|cartões}",
    "ANK-02.baralho": "Baralho {baralho}",
    "ANK-02.erro": "Último erro",
    "ANK-02.semErro": "Nenhum erro",
    "ANK-02.falhou": "{n} {n|cartão não entrou|cartões não entraram} no Baralho {baralho} · {codigo}",
    "ANK-02.fechar": "Fechar",
    "ANK-02.desconectar": "Desconectar navegadores",
    "ANK-03.comecou": "Enviando {total} {total|cartão|cartões} ao Baralho {baralho}",
    "ANK-03.terminou": "{n} {n|cartão enviado|cartões enviados} ao Baralho {baralho}",
    "ANK-03.naoTerminou": "O Envio ao Baralho {baralho} não terminou",
    "ANK-04.esperando": "Esperando o Envio de agora terminar",
    "ANK-06.outraCopia": "Há mais de uma cópia do PerpetualMiner no Anki: esta está na pasta {esta} e há também {outras}. As cópias disputam a mesma porta, e só uma delas atende a extensão. Em Ferramentas › Extensões, escolha qual das duas pastas citadas aqui manter, remova a outra (Ver arquivos mostra a pasta) e reinicie o Anki. O PerpetualMiner não apagou nada.",
    "ANK-05.codigo": "Código para conectar o PerpetualMiner: {codigo}. Vale por 5 minutos",
    "ANK-05.cancelar": "Cancelar",
    "ANK-05.conectado": "PerpetualMiner conectado",
    "ENV-07.naFila": "Na fila",
    "ENV-07.criandoCartoes": "Criando cartões",
    "ENV-07.preparandoImagens": "Preparando imagens",
    "ENV-07.gerandoAudio": "Gerando áudio",
    "ENV-07.escolhendoImagens": "Escolhendo imagens",
    "ENV-07.esperandoOAnki": "Esperando o Anki",
    "ENV-07.enviandoAoAnki": "Enviando ao Anki",
    "ENV-07.concluido": "Concluído",
    "ENV-07.concluidoEmParte": "Concluído em parte",
    "ENV-07.falhou": "Não concluído",
    "ENV-10.jaEstavam": "{n} já {n|estava|estavam} lá",
    "ENV-10.naoEntraram": "{n} não {n|entrou|entraram}",
}

_MODELO = re.compile(r"\{([^{}]+)\}")


def _preencher(modelo, valores, id_):
    def trocar(achado):
        nome, *formas = achado.group(1).split("|")
        valor = valores[nome]
        if formas:
            if not isinstance(valor, int):
                raise TypeError("o valor %r do texto %s escolhe o plural, então precisa ser número" % (nome, id_))
            return formas[0] if abs(valor) == 1 else formas[1]
        return "{:,}".format(valor).replace(",", ".") if isinstance(valor, int) else str(valor)

    return _MODELO.sub(trocar, modelo)


def texto(id_, **valores):
    return _preencher(TEXTOS[id_], valores, id_)
