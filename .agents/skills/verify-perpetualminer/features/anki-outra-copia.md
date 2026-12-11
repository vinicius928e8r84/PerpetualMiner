# Another PerpetualMiner folder in the same Anki

The Anki loads every folder in `addons21`. Two copies (for example `1108882947` from AnkiWeb and `perpetualminer` installed by hand) fight for port 8766 and for the log. The Conexão looks for the others (`complemento/outras_copias.py`: folders whose `manifest.json` is named PerpetualMiner and that are not disabled in the Anki), says so, and never deletes anything. Contract: `complemento/contrato/duas-pastas.md`.

## Sub-features

- `anki-outra-copia-janela` (#1062–#1070) with another folder, the PerpetualMiner window in the Anki shows the ANK-06 notice (which folders, where to remove one, "O PerpetualMiner não apagou nada") and a tooltip with the same text comes out once when the add-on loads. Without another folder: no notice, no tooltip. It shows even when the Conexão did not start (port taken by the other copy).
- `anki-outra-copia-saude` `GET /health` carries `outrasCopias` (how many) only when there is another folder; the extension reads it as `ConexaoAnki.saude().outrasCopias` (`0` without the field).
- `anki-outra-copia-relato` the relato says `conexao.outrasCopias` (a number, never the folder names).
- `anki-outra-copia-registro` the add-on's log gets one WARNING naming the folders; each copy logs in its own file and neither takes the other's handler.

## How to get to it (user POV)

- Anki › Tools › Add-ons, then Tools › PerpetualMiner…, with two PerpetualMiner folders installed.

## Driving it

- Not driven by the e2e harness (the fakes do not model two folders). Covered by `complemento/test_aviso_de_outra_copia.py`, `test_outras_copias.py`, `test_registro_de_dois_complementos.py` and `testes/test_conexao_anki.js`. The real proof (a fresh install with the Anki closed, both folders present) is still missing.
