# Apêndice: os experimentos (continuação)

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). Continua o [apêndice: os experimentos](apendice-os-experimentos.md), que tem as ferramentas e os experimentos 1 a 7. As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15. Valem aqui as mesmas regras: VPS Linux, nenhum dado do dono, arquivos baixados tratados como não confiáveis.

## Experimento 8: o executável do PyInstaller

O PyInstaller 6.22.3 rodou num `venv` com Python 3.13.18 e `anki==26.11`, no modo pasta (`onedir`). Ele seguiu o [`previa.spec`](previa.spec), que junta os dados e os submódulos do `anki` e congela o `previa_sem_anki.py`. Na cópia desta pasta, o caminho do script foi ajustado para a mesma pasta.

- **Aviso no build:** `WARNING: Failed to collect submodules for 'anki.scheduler' because importing 'anki.scheduler' raised: ImportError: cannot import name 'SchedulerBase' from partially initialized module 'anki.scheduler.base' (most likely due to a circular import)`. A prévia não precisa desse módulo.
- **Tamanho:** a pasta `dist/previa` somou 73.198.142 bytes; o `.tgz` dela, 28.764.098 bytes. Não tem o Pillow.
- **A prévia rodou:**

  ```console
  $ pyi-build/dist/previa/previa
  python 3.13.18 anki 26.11 Qt carregado: False
  ...
  tempos (s): importar 2.36, abrir a coleção de rascunho 0.72, desenhar 0.053
  memória máxima (MB): 61
  (saída 0)
  ```

## Experimento 9: o tamanho da Ponte montada

O [`aparar_pbs.py`](aparar_pbs.py) rodou em cópias da PBS 3.14.11 do Mac arm64 e do Linux. Ele tira cabeçalhos C, documentação, pip e ensurepip, IDLE, Tk/Tcl, turtledemo e a pasta de configuração da compilação. A cópia do Linux aparada rodou a prévia e a imagem:

```console
$ python3 -I aparar_pbs.py pbs-aparado-linux/python
antes 98509314 bytes, depois 73592957 bytes
$ pbs-aparado-linux/python/bin/python3.14 -I -S previa_portatil.py pacotes314
...
anki 26.11 | sqlite 3.55.0 | site carregado: False | Qt carregado: False
tempos (s): importar 0.97, abrir a coleção de rascunho 0.10, desenhar 0.007
(saída 0)
$ pbs-aparado-linux/python/bin/python3.14 -I -S imagem_portatil.py pacotes314-pillow
python 3.14.11 | Pillow 13.0.0 | site carregado: False
PNG -> JPEG: 678 bytes, começa com ffd8ff
Qt carregado: False | importar: 0.35 s
(saída 0)
$ python3 -I aparar_pbs.py pbs-aparado-mac/python
antes 65193232 bytes, depois 45065091 bytes
```

O [`medir_pacote.py`](medir_pacote.py) mediu a Ponte montada de cada sistema. As pastas `desemp314-*` são as 13 rodas de cada sistema abertas, e `pillow-*-aberto`, a roda do Pillow aberta:

```console
$ python3 -I medir_pacote.py <embutível 3.14.11 aberto> desemp314-win_amd64 pillow-win-aberto
arquivos: 71525482 bytes; zip: 30552179 bytes
$ python3 -I medir_pacote.py <embutível 3.14.11 aberto> desemp314-win_amd64
arquivos: 56658625 bytes; zip: 23428175 bytes
$ python3 -I medir_pacote.py pbs-aparado-mac/python desemp314-macosx_12_0_arm64 pillow-mac-aberto
arquivos: 88319358 bytes; zip: 32459957 bytes
$ python3 -I medir_pacote.py pbs-aparado-mac/python desemp314-macosx_12_0_arm64
arquivos: 76352464 bytes; zip: 27610568 bytes
```

## Experimento 10: o `_rsbridge.pyd` do Anki e o do PyPI

```console
$ python3 -I seccoes_pe.py <Anki 26.11>/app_packages/anki/_rsbridge.pyd desemp314-win_amd64/anki/_rsbridge.pyd
<Anki 26.11>/app_packages/anki/_rsbridge.pyd
  25986344 bytes, sha256 42318599d2d19f9b
  9 seções (.text .rdata .data .pdata .fptable .ltfsmap .tls _RDATA .reloc), sha256 das seções 2dbae004a41d591e
  assinatura: 15656 bytes
desemp314-win_amd64/anki/_rsbridge.pyd
  25970688 bytes, sha256 8a570c4c6e762af5
  9 seções (.text .rdata .data .pdata .fptable .ltfsmap .tls _RDATA .reloc), sha256 das seções 2dbae004a41d591e
  assinatura: 0 bytes
```

As seções são as mesmas; a diferença de 15.656 bytes é a assinatura.

## Experimento 11: os roteiros, testados na VPS

Os roteiros [`roteiro_do_windows.ps1`](roteiro_do_windows.ps1) e [`roteiro_do_mac.sh`](roteiro_do_mac.sh) levam dentro de si o `previa_portatil.py` e o `imagem_portatil.py` desta pasta, e as listas de URLs e sha256 conferidas no experimento 1. Foram gerados por um script a partir dessas listas.

**O do Windows**, no PowerShell 7.7.1 para Linux:

- o analisador de sintaxe do PowerShell (`[System.Management.Automation.Language.Parser]::ParseFile`) não achou erro;
- uma cópia rodou com pastas de mentira no lugar de `%LOCALAPPDATA%`, `%ProgramFiles%` e `%TEMP%`. As diferenças da cópia são só estas:
  - imitações de `Get-AuthenticodeSignature` e `Get-CimInstance`;
  - a leitura do `Zone.Identifier` e a pergunta "é administrador?" trocadas por valores fixos;
  - o Python da PBS do Linux no lugar do `python.exe` e do `pythonw.exe`, e sem `-WindowStyle Hidden`;
  - o `tar` do Linux no lugar do `tar.exe`.

  Os passos correram do começo ao W5:
  - **W1 e W2:** sem `HKCU:` no Linux, o registro deu "não existe", e o roteiro seguiu;
  - **os pacotes:** baixou e conferiu as 14 rodas (as 13 e o Pillow). Uma conexão caiu (`Connection reset by peer`) e a nova tentativa passou;
  - **W3 e W4:** a prévia saiu com código 1, por `ImportError: cannot import name '_rsbridge'`, porque o `_rsbridge.pyd` do Windows não carrega no Linux. Era o esperado;
  - **o Defender e o `CodeIntegrity`:** os comandos não existem no Linux, e o roteiro anotou a falha e seguiu;
  - **W5:** `A pasta ... ainda existe? False`.

**O do Mac**, no bash do Linux, com imitações de `codesign`, `xattr`, `xcode-select`, `defaults`, `sw_vers`, `sysctl` e `shasum`, e com uma pasta pessoal de mentira:

- **M1 e M2:** sem `Anki.app` nem `AnkiProgramFiles`, deu "não existe";
- **M3:** sem `xcode-select`, deu "/usr/bin/python3 NÃO foi rodado";
- **M4:** baixou e conferiu a PBS do Mac e as 14 rodas, e tentou rodar a prévia. Deu `Exec format error`, porque o binário do Mac não roda no Linux. Era o esperado;
- **M5:** pulado, sem `COM_QUARENTENA=1`;
- **a limpeza:** a pasta de prova saiu.

Nenhum dos dois rodou num Windows ou num Mac de verdade. O que falta está na [parte 6](6-nao-provado-e-roteiro-do-windows.md).
