# Outra pasta do PerpetualMiner no mesmo Anki

O Anki carrega todas as pastas de `addons21`. Duas cópias do PerpetualMiner (por exemplo `1108882947`, do AnkiWeb, e `perpetualminer`, instalada à mão) disputam a mesma porta; cada uma grava o próprio registro, sem tirar o handler da outra.
A Conexão acha as outras (`complemento/outras_copias.py`: pastas com `manifest.json` de nome `PerpetualMiner`, menos as desativadas no Anki), avisa e **nunca apaga nada**.

| Onde | O que |
|---|---|
| `GET /health` | `outrasCopias`: quantas são. Só vem quando há outra; sem ela o campo não existe |
| Anki | a janela do PerpetualMiner mostra o aviso (ANK-06) e um tooltip sai uma vez ao carregar |
| Registro | uma linha `WARNING` com os nomes das pastas |
| Extensão | `ConexaoAnki.saude().outrasCopias` (`0` sem o campo; uma Conexão antiga demais para contar também dá `0`, então olhe a `versao`) |
| Relato | `conexao.outrasCopias`, só o número, nunca os nomes das pastas |
