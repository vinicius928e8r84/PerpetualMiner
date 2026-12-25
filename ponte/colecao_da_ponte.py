from complemento.baralhos import ColecaoIndisponivel, PerfilSumiu

from .colecao_fechada import ColecaoFechada


class ColecaoDaPonte:
    def __init__(self, perfis, copia, canal, leitor=ColecaoFechada):
        self._perfis, self._copia, self._canal = perfis, copia, canal
        self._leitor = leitor
        self._fixo = None

    def fixar_o_perfil(self, fixo):
        self._fixo = fixo

    def perfis(self):
        return self._perfis.nomes()

    def perfil_aberto(self):
        if self._canal.ligado():
            return self._canal.perfil()
        try:
            return self._perfil_a_ler()
        except ColecaoIndisponivel:
            return None

    def _perfil_a_ler(self):
        existentes = self.perfis()
        marcado = self._marcado()
        if marcado is None and len(existentes) == 1:
            return existentes[0]
        if marcado is None:
            raise ColecaoIndisponivel("anki_profile_not_chosen")
        if marcado not in existentes:
            raise PerfilSumiu(marcado)
        return marcado

    def conferir_o_perfil(self):
        if self._marcado() is not None or self._canal.perfil() is None:
            self._perfil_a_ler()

    def _fechada(self):
        return self._leitor(self._perfis.colecao(self._perfil_a_ler()), self._copia)

    def _marcado(self):
        return self._fixo.marcado() if self._fixo is not None else None

    def _ler(self, acao, *argumentos):
        aberto = self._canal.perfil()
        if aberto is None or self._o_marcado_e_outro(aberto):
            return getattr(self._fechada(), acao)(*argumentos)
        return self._canal.pedir(acao, argumentos, aberto)

    def _o_marcado_e_outro(self, aberto):
        marcado = self._marcado()
        return marcado != aberto and marcado in self.perfis()

    def _pedir_ao_anki(self, acao, *argumentos):
        return self._canal.pedir(acao, argumentos, None)

    def _gravar(self, acao, *argumentos):
        if self._marcado() is None:
            self._marcar_o_aberto()
        return self._canal.pedir(acao, argumentos, self._marcado())

    def _marcar_o_aberto(self):
        aberto = self._canal.pedir("perfil_aberto", (), None)
        if aberto is None:
            raise ColecaoIndisponivel("collection_not_open")
        if self._fixo is not None:
            self._fixo.marcar_se_falta(aberto)

    def _mudar_de_perfil(self, acao):
        return self._canal.ligado() and self._canal.pedir(acao, (), self._marcado())

    def entrar_no_perfil_fixo(self):
        return self._mudar_de_perfil("entrar_no_perfil_fixo")

    def trocar_para_o_perfil_fixo(self):
        return self._mudar_de_perfil("trocar_para_o_perfil_fixo")

    def nomes_dos_baralhos(self):
        return self._ler("nomes_dos_baralhos")

    def cartoes_do_baralho(self, nome):
        return self._ler("cartoes_do_baralho", nome)

    def cartao_renderizado(self, tipo_de_nota, campos):
        return self._pedir_ao_anki("cartao_renderizado", tipo_de_nota, campos)

    def nota_gravada(self, guid):
        return self._pedir_ao_anki("nota_gravada", guid)

    def abrir_no_navegador(self, guid):
        return self._pedir_ao_anki("abrir_no_navegador", guid)

    def arquivo_de_midia(self, nome, limite_de_bytes):
        return self._pedir_ao_anki("arquivo_de_midia", nome, limite_de_bytes)

    def tipo_de_nota(self, nome):
        return self._gravar("tipo_de_nota", nome)

    def tipos_de_nota(self):
        return self._gravar("tipos_de_nota")

    def modelos_do_tipo_de_nota(self, nome):
        return self._gravar("modelos_do_tipo_de_nota", nome)

    def trocar_o_modelo(self, nome, modelo, css):
        return self._gravar("trocar_o_modelo", nome, modelo, css)

    def criar_tipo_de_nota(self, definicao):
        return self._gravar("criar_tipo_de_nota", definicao)

    def criar_baralhos_da_instalacao_nova(self, nomes):
        return self._gravar("criar_baralhos_da_instalacao_nova", nomes)

    def guids_existentes(self, guids):
        return self._gravar("guids_existentes", guids) if guids else set()

    def adicionar_nota(self, nota):
        return self._gravar("adicionar_nota", nota)

    def gravar_cartao(self, nota, frente):
        return self._gravar("gravar_cartao", nota, frente)

    def frases_a_corrigir(self, lang, limite):
        return self._gravar("frases_a_corrigir", lang, limite)

    def gravar_correcao(self, guid, escrita, correcao):
        return self._gravar("gravar_correcao", guid, escrita, correcao)
