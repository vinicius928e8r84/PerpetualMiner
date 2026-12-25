from complemento.baralhos import ColecaoIndisponivel, PerfilSumiu

from .colecao_fechada import ColecaoFechada


class ColecaoDaPonte:
    def __init__(self, perfis, copia, leitor=ColecaoFechada):
        self._perfis = perfis
        self._copia = copia
        self._leitor = leitor
        self._fixo = None

    def fixar_o_perfil(self, fixo):
        self._fixo = fixo

    def perfis(self):
        return self._perfis.nomes()

    def perfil_aberto(self):
        try:
            return self._perfil_a_ler()
        except ColecaoIndisponivel:
            return None

    def _perfil_a_ler(self):
        existentes = self.perfis()
        marcado = self._fixo.marcado() if self._fixo is not None else None
        if marcado is None and len(existentes) == 1:
            return existentes[0]
        if marcado is None:
            raise ColecaoIndisponivel("anki_profile_not_chosen")
        if marcado not in existentes:
            raise PerfilSumiu(marcado)
        return marcado

    def _fechada(self):
        return self._leitor(self._perfis.colecao(self._perfil_a_ler()), self._copia)

    def nomes_dos_baralhos(self):
        return self._fechada().nomes_dos_baralhos()

    def cartoes_do_baralho(self, nome):
        return self._fechada().cartoes_do_baralho(nome)

    def entrar_no_perfil_fixo(self):
        return False

    trocar_para_o_perfil_fixo = entrar_no_perfil_fixo

    def _so_o_anki_aberto_faz(self, *_):
        raise ColecaoIndisponivel("anki_closed")

    tipo_de_nota = tipos_de_nota = guids_existentes = adicionar_nota = gravar_cartao = _so_o_anki_aberto_faz
    cartao_renderizado = nota_gravada = abrir_no_navegador = arquivo_de_midia = _so_o_anki_aberto_faz
    criar_tipo_de_nota = modelos_do_tipo_de_nota = trocar_o_modelo = criar_baralhos_da_instalacao_nova = _so_o_anki_aberto_faz
    frases_a_corrigir = gravar_correcao = gravar_frase_escrita = _so_o_anki_aberto_faz
