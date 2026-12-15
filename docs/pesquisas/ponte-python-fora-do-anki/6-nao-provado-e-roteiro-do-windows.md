# 6. Não provado, e o roteiro do Windows (para o chief)

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

O Mac e o PC com Windows não foram usados. O que só eles mostram está aqui. Os instaladores do Anki foram lidos byte a byte, sem rodar. Os Pythons e os pacotes rodaram só na VPS (Linux).

## Windows: o que está não provado

| # | O que falta provar | Onde se lê aqui | Quem prova |
|---|---|---|---|
| 1 | Numa instalação real do Anki 26.x, a pasta não tem `python.exe` nem `pythonw.exe`, e o `AnkiProgramFiles` sumiu depois da passagem do lançador para a 26.x | [parte 1](1-o-python-que-o-anki-traz.md), [parte 2](2-o-caminho-depois-de-atualizar-o-anki.md) (lido no `.msi`) | roteiro, W1. Ele só vê o estado do PC; não refaz a atualização |
| 2 | O `sys.executable` de dentro do Anki 26.11: `""`, pelo `Main.cpp` do molde, ou o `Anki.exe`, pela mensagem do commit do Anki | [parte 1](1-o-python-que-o-anki-traz.md) | passo à mão, abaixo |
| 3 | O embutível 3.14.11 roda a prévia e o Pillow com `-I -S` e os pacotes numa pasta solta | [parte 3](3-a-biblioteca-anki-fora-do-anki.md) (provado no Linux, com a PBS) | roteiro, W3 |
| 4 | O `pythonw.exe` roda a prévia sem abrir janela | [parte 4](4-as-tres-alternativas.md) | roteiro, W3: o roteiro anota o código de saída; o chief anota se piscou alguma janela |
| 5 | Com o Controle Inteligente de Aplicativos ligado, o `pythonw.exe` da Python Software Foundation roda, e os `.pyd` sem assinatura dos pacotes são barrados (ou não) | [parte 4](4-as-tres-alternativas.md), inferência a partir do caso do Anki | roteiro: o estado do Controle no começo e os eventos 3076 e 3077 do `CodeIntegrity` depois de W3 e W4. **Só diz algo se o estado for 1 ou 2** |
| 6 | O `python.exe` da PBS, sem assinatura, com o Controle ligado | [parte 4](4-as-tres-alternativas.md) | roteiro, W4 |
| 7 | O Defender não acusa nada nos dois Pythons nem nos pacotes | [parte 4](4-as-tres-alternativas.md) | roteiro, depois de W3 e W4 |
| 8 | O runtime C (`ucrtbase.dll`) está no Windows do dono | [parte 4](4-as-tres-alternativas.md) | roteiro, no começo |
| 9 | O que o comando `python` quer dizer no PC: nada, o apelido da Microsoft Store, ou um Python instalado | [parte 4](4-as-tres-alternativas.md) | roteiro, W2 (só lista; não roda nenhum deles) |
| 10 | O `sqlite3.dll` 3.50.4 do embutível se comporta, sem a `unicase`, como o 3.50.4 compilado aqui | [parte 3](3-a-biblioteca-anki-fora-do-anki.md) (inferência) | não coberto. A regra de registrar a `unicase` em toda conexão não depende disso |
| 11 | O nome e o editor que a lista de inicialização mostra para um atalho que chama o `pythonw.exe` | [parte 4](4-as-tres-alternativas.md) | não coberto aqui: é o W2 da [Pesquisa: o que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121) e a [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133) |
| 12 | Um executável do PyInstaller no Windows: se o Defender o acusa, e quanto pesa | [parte 4](4-as-tres-alternativas.md) | não coberto: nada foi montado no Windows, e a alternativa não é a recomendada |
| 13 | O diálogo de arquivos em uso que a atualização do Anki mostraria se a Ponte rodasse de dentro da pasta dele | [parte 2](2-o-caminho-depois-de-atualizar-o-anki.md) (lido no `.msi` e na Microsoft) | não coberto: provar pediria atualizar o Anki do dono |
| 14 | Windows arm64 | [parte 4](4-as-tres-alternativas.md) | não coberto: o roteiro para se o PC não for x64 |

### O passo à mão: o `sys.executable` de dentro do Anki

Só se o Anki do PC for o 26.09.4, o 26.09.5 ou o 26.11. Ele não muda nada no Anki.

1. Abra o Anki como sempre.
2. Na janela principal, aperte **Ctrl+Shift+;** (no Mac, **Command+Shift+;**). Em alguns teclados que não são em inglês, é **:** ou **+** no lugar do **;** (`docs-site/manual/misc.mdx:27-38`, tag 26.11).
3. Na parte de cima da janela que abre (o Debug Console), cole a linha abaixo e aperte **Ctrl+Return** (no Mac, **Command+Return**; `misc.mdx:43`). Sem o **Shift**:

   ```python
   import sys, aqt; print(aqt.appVersion, repr(sys.executable), repr(getattr(sys, "_base_executable", None)), sys.version)
   ```

4. Copie para o ticket o que aparecer na parte de baixo. A primeira coisa é a versão do Anki (`aqt.appVersion`, `qt/aqt/__init__.py:82`).

Se sair `''`, vale o `Main.cpp` e a [parte 1](1-o-python-que-o-anki-traz.md) está certa. Se sair o caminho do `Anki.exe`, vale a mensagem do commit. O `complemento/do_computador.py` usa o `sys.executable`, e isso aparece nas Sugestões do relatório.

## O roteiro do Windows

O arquivo é [`roteiro_do_windows.ps1`](roteiro_do_windows.ps1). Ele pode ser rodado sozinho ou dentro da [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133).

### Como rodar

- Abra o **Windows PowerShell** comum, sem "Executar como administrador". Nenhum passo precisa de administrador.
- Na pasta do arquivo, rode:

  ```powershell
  powershell -NoProfile -ExecutionPolicy Bypass -File .\roteiro_do_windows.ps1
  ```

- Leva alguns minutos e baixa cerca de 61 MB.
- O resultado vai para `%TEMP%\resultado-1120.txt`. Cole o arquivo inteiro no ticket.
- **Não mude o estado do Controle Inteligente de Aplicativos para o teste.** O roteiro só o lê.

### O que ele faz

- **O computador** (só lê):
  - a versão do Windows e a arquitetura;
  - se existe o `ucrtbase.dll` em `System32`;
  - o estado do Controle Inteligente (`VerifiedAndReputablePolicyState`: 0 desligado, 1 bloqueando, 2 avaliação);
  - se a janela é de administrador (o esperado é `False`).
- **W1. O Anki** (só lê):
  - procura em `%LOCALAPPDATA%\Programs\Anki`, em `%ProgramFiles%\Anki` e no `Install_Dir64` de `HKCU\Software\Anki`;
  - anota a versão do `anki.exe`, todo `python*.exe` e `python*._pth` até 3 níveis, e a assinatura do `app_packages\anki\_rsbridge.pyd`;
  - lista o `%LOCALAPPDATA%\AnkiProgramFiles`, se existir.
- **W2. O Python do sistema** (só lê): o que `python`, `python3`, `py` e `pythonw` querem dizer no `PATH`, e se cada um é um apelido (*reparse point*, como os da Microsoft Store). Não roda nenhum.
- **Os pacotes:**
  - baixa as 13 rodas do `anki==26.11` para Python 3.14 e o Pillow 13.0.0 do PyPI;
  - confere o sha256 de cada uma e as abre numa pasta;
  - anota o estado da assinatura (Authenticode) de cada `.pyd`, `.dll` e `.exe` dos pacotes.
- **W3. O embutível 3.14.11 do python.org:**
  - baixa e confere o sha256;
  - anota a assinatura e a marca `Zone.Identifier` do `python.exe`, do `pythonw.exe` e do `python314.dll`;
  - roda a prévia duas vezes e a imagem pelo Pillow com `python.exe -I -S`, e a prévia mais uma vez com o `pythonw.exe` escondido;
  - lê as detecções do Defender desde o começo do roteiro e os eventos 3076 e 3077 do log `Microsoft-Windows-CodeIntegrity/Operational`.
- **W4. A PBS 3.14.11:** o mesmo, com o `tar.exe` do Windows para abrir o `.tar.gz`, e sem a imagem.
- **W5. Limpeza:** apaga a pasta `%LOCALAPPDATA%\PonteProva1120` e confere que saiu. Roda mesmo se um passo anterior der erro.

Cada script que roda é um dos desta pasta ([`previa_portatil.py`](previa_portatil.py) e [`imagem_portatil.py`](imagem_portatil.py)), copiado para dentro do roteiro. A prévia só abre uma coleção de rascunho numa pasta temporária.

### O que ele não faz

- não abre o Anki, não roda nada do Anki e não toca nos perfis nem nas coleções;
- não registra nada para subir com o Windows;
- não abre porta nenhuma (nunca a 8766);
- não muda o Controle Inteligente nem o Defender;
- se ler o log `CodeIntegrity` ou as detecções do Defender pedir administrador, ele anota o erro e segue.

### Como ler o resultado

- **Controle Inteligente em 1 (bloqueando):**
  - a prévia do W3 rodou, e não há evento 3077: o `pythonw.exe` assinado e os `.pyd` sem assinatura passam. A recomendação fica como está;
  - houve evento 3077 num `.pyd`: os `.pyd` sem assinatura são barrados. Vale a escolha (a), (b) ou (c) da [parte 4](4-as-tres-alternativas.md).
- **Em 2 (avaliação):** os eventos 3076 dizem o que seria barrado, sem barrar.
- **Em 0 ou vazio:** o roteiro não diz nada sobre o Controle. O ponto 5 continua não provado.

## Mac: o que está não provado

1. **O `python3.13` de dentro do `Anki.app`, chamado de fora,** roda com `app_packages` no caminho? E o que ele diz como `sys.executable`? ([parte 1](1-o-python-que-o-anki-traz.md)). Roteiro M1.
2. **A sobra do lançador** em `~/Library/Application Support/AnkiProgramFiles` depois da passagem para a 26.x ([parte 2](2-o-caminho-depois-de-atualizar-o-anki.md)). Roteiro M2, só se o dono usou o lançador.
3. **O `/usr/bin/python3`:** a versão e o SQLite, se as ferramentas de linha de comando já estiverem instaladas. Sem elas, o que o Mac faz ao chamá-lo **não foi lido** e o roteiro não o chama. Roteiro M3.
4. **A PBS 3.14.11 no Mac:** roda a prévia e o Pillow com `-I -S` e os pacotes numa pasta solta? Fica sem quarentena quando baixada pelo `curl`? A assinatura ad hoc aparece como lida aqui? Roteiro M4.
5. **A PBS aparada** (sem Tk, pip, cabeçalhos) também roda no Mac. Provado só no Linux ([parte 4](4-as-tres-alternativas.md)); o roteiro roda a PBS inteira.
6. **A quarentena:** uma cópia da PBS marcada como download do navegador é bloqueada até **Open Anyway**. Roteiro M5, **só com o dono sabendo**, porque pode aparecer um aviso na tela dele.
7. **O nome no painel de itens de login** para um executável da PBS renomeado (por exemplo, `Ponte`). Não está no roteiro: pede registrar um agente de login, o que é da [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132).
8. **O macOS mínimo:** os binários dizem macOS 11.0 ([parte 3](3-a-biblioteca-anki-fora-do-anki.md)). Isso não se prova num Mac novo.
9. **O `Anki.app` trocado com a Ponte rodando de dentro dele** ([parte 2](2-o-caminho-depois-de-atualizar-o-anki.md)). Só importa para a opção D da [parte 5](5-recomendacao-e-riscos.md), e não está no roteiro.

## O roteiro do Mac

O arquivo é [`roteiro_do_mac.sh`](roteiro_do_mac.sh). Ele fica para a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), que já usa o Mac pela trava do `no-mac.sh`. Esta pesquisa não usou o Mac.

- **Como rodar:** `bash roteiro_do_mac.sh`. Com `COM_QUARENTENA=1 bash roteiro_do_mac.sh`, roda também o M5, **só com o dono sabendo**.
- **O resultado** vai para `${TMPDIR}resultado-1120.txt`.
- **A pasta de prova** é `~/Library/Application Support/PonteProva1120`. Ela sai no fim, mesmo com erro (`trap ... EXIT`), e o roteiro confere que saiu.
- **O que ele faz:**
  - **M1:** lê o `Anki.app` em `/Applications` e em `~/Applications`. Se houver `python3.13`, anota a assinatura e roda a prévia com ele, com `-B` para não gravar nada dentro do app;
  - **M2:** só lista a sobra do lançador;
  - **M3:** roda o `/usr/bin/python3` só se `xcode-select -p` responder;
  - **M4:** baixa a PBS 3.14.11 da arquitetura do Mac, as 13 rodas e o Pillow, confere os sha256, anota os atributos estendidos (`xattr -l`) e a assinatura (`codesign -dv`), e roda a prévia duas vezes e a imagem;
  - **M5:** só com `COM_QUARENTENA=1`. Põe numa cópia da PBS a quarentena de um download do Safari e tenta rodá-la.
- **O que ele não faz:** não abre o Anki, não grava dentro do `Anki.app`, não toca nos perfis, não registra agente de login e não abre porta nenhuma (nunca a 8766).

Os dois roteiros foram testados na VPS, com os downloads e os sha256 de verdade:

- **o do Mac**, com imitações de `codesign`, `xattr`, `xcode-select`, `defaults`, `sw_vers`, `sysctl` e `shasum`, e com uma pasta pessoal de mentira. Os passos correram até a limpeza, e a pasta de prova saiu. A PBS do Mac não roda no Linux (`Exec format error`), como esperado;
- **o do Windows**, no PowerShell 7.7.1 para Linux. Primeiro, o analisador de sintaxe do PowerShell; depois, uma cópia com imitações do que só existe no Windows (a assinatura, o `Zone.Identifier`, a pergunta de administrador) e com o Python do Linux no lugar do `python.exe`. Os passos correram até o W5, e a pasta de prova saiu. A prévia falhou ao carregar o `_rsbridge.pyd` do Windows no Linux, como esperado.

Nenhum dos dois rodou num Mac ou num Windows de verdade. O detalhe está no [apêndice](apendice-os-experimentos.md).
