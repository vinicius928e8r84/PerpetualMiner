# Anki instalado no GitHub Actions

Branch de prova: não vai para a main.

- `.github/actions/anki-real`: instala o Anki oficial (`versao:`) no Windows ou no macOS e define `PM_ANKI_CMD`.
- `anki_real.py` (`Mundo`): pasta própria, rede de fora cortada, fornecedores falsos (`gancho/`, um complemento auxiliar), `instalar`, `abrir`, `no_anki`, `fechar`, `acabar`. O job precisa de `psutil`.
- `conexao.py`, `ida_e_volta.py`, `outros_cenarios.py`, `conteudo.py`, `placar.py`, `cenarios.py`: a prova da 0.4.59 sobre a 0.4.58.

Para reusar: copie a ação e `prova/maquinas/{anki_real.py,gancho/}` para a sua branch, herde de `Mundo` e dê ao workflow um nome e uma branch próprios.
