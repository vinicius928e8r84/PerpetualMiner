# 2. O caminho muda quando o Anki atualiza? E como a Ponte acha o Python no próximo login

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). Os caminhos de código são do repositório do Anki, na tag citada. As tabelas do `.msi` foram lidas com `tabelas_msi.py`, `acoes_msi.py` e `upgrade_msi.py`, sem rodar o instalador ([apêndice](apendice-os-experimentos.md)).

## Resumo

- **Se a Ponte usar o Python do Anki, o caminho muda, some ou aparece conforme a versão do Anki que a pessoa tem naquele dia.** No próximo login, a Ponte teria de procurar de novo, numa lista que cresce a cada versão do Anki. E teria de aceitar que às vezes não há Python nenhum.
- **No Windows, ainda há um problema pior que o caminho.** Rodar a partir da pasta do Anki prende arquivos dessa pasta. Na próxima atualização do Anki, o instalador avisa que há arquivos em uso ou fecha a Ponte. É o "aviso do sistema" que o dono não quer.
- **Se a Ponte trouxer o próprio Python numa pasta dela, o caminho é nosso.** O item de login aponta para ele uma vez. Nenhuma atualização do Anki o toca.

## Windows

### O lançador (25.07 a 25.09.4): o `AnkiProgramFiles` some ao passar para a 26.x

- **O caminho é fixo enquanto a pessoa fica no lançador:** `%LOCALAPPDATA%\AnkiProgramFiles\.venv\Scripts\pythonw.exe` ([parte 1](1-o-python-que-o-anki-traz.md)). Mas o que está dentro muda:
  - a cada troca de versão, o lançador roda `uv sync --upgrade` (`qt/launcher/src/main.rs:321`, tag 25.09.4);
  - a versão do Python segue o `.python-version`, que é `3.13.5` no 25.09.4 e vira `3.9` se a pessoa escolhe uma versão do tempo do PyOxidizer (`main.rs:776`).
- **A atualização para a 26.x apaga a pasta.** O `.msi` do Anki 26.11 faz isto:
  - procura a pasta do Anki antigo na chave `HKCU\Software\Anki`, valor `Install_Dir64` (tabelas `AppSearch` e `RegLocator`, propriedade `OLD_ANKI_INSTALL_DIR`);
  - se a acha, roda a ação `uninstallOldAnki` (tabela `CustomAction`, tipo 34, posição 1499 da `InstallExecuteSequence`, condição `OLD_ANKI_INSTALL_DIR AND NOT Installed AND NOT REMOVE`): `cmd.exe /c "if exist "[OLD_ANKI_INSTALL_DIR]\uninstall.exe" (set ANKI_LAUNCHER=1 && "[OLD_ANKI_INSTALL_DIR]\uninstall.exe" /S)"`.
  - O desinstalador do lançador, com `ANKI_LAUNCHER` definido, só espera 2 s (`qt/launcher/win/anki.template.nsi`, tag 25.09.4, `un.onInit`, linhas 252 a 266). Depois, a seção `Uninstall` roda `RMDir /r "$LOCALAPPDATA\AnkiProgramFiles"` (linha 291) e `DeleteRegKey HKCU Software\Anki`.

  Então quem estava no lançador e passa para a 26.x perde o `.venv` e o Python da PBS que estava nele. Isso é leitura das tabelas e do script, **não provado** num PC. O roteiro do Windows só confere se a pasta existe (W1).
- **A pasta pode voltar, sem Python.** No 26.11, o Anki baixa as próprias atualizações para `AnkiProgramFiles\updates` (`rslib/src/updates.rs:26-36`). Então a pasta existir não quer dizer que há um `.venv` nela. Na fonte do 26.11 (`qt/aqt`, `qt/installer`, `pylib/anki` e `rslib/src`), essa é a única menção a `AnkiProgramFiles`.
- **O desinstalador do Anki 25.02 (PyOxidizer) não mexe no `AnkiProgramFiles`.** O `qt/bundle/win/anki.template.nsi` da 25.02 só remove a pasta de instalação (`RMDir "$INSTDIR"`, linha 256).

### Briefcase (26.05 em diante): mesmo caminho, arquivos trocados

- **A pasta é a mesma de versão para versão.** O `.msi` instala por usuário (`ALLUSERS=2`, `MSIINSTALLPERUSER=1`) em `%LOCALAPPDATA%\Programs\Anki` ([parte 1](1-o-python-que-o-anki-traz.md)).
- **Cada atualização é uma "major upgrade".** No 26.11:
  - a tabela `Upgrade` procura o mesmo `UpgradeCode` (`{F8DAE92C-75C4-5C37-9337-CE5208C5F179}`) até a versão 26.11.0, inclusive, e recusa instalar por cima de uma mais nova (`WIX_DOWNGRADE_DETECTED`);
  - o `ProductCode` é próprio da versão (`{0ECBD30F-8742-49FB-B29C-7C437FD4472F}` no 26.11);
  - `RemoveExistingProducts` está na posição 1501, logo depois de `InstallInitialize` (1500) e antes de `RemoveFiles` (3500) e `InstallFiles` (4000).

  A Microsoft lista essa posição entre as permitidas ("After the InstallInitialize action and before any actions that generate execution script"). Então a versão velha sai e a nova entra na mesma pasta. O efeito de cada posição está no texto da Microsoft. O de "antes de gravar os arquivos novos" é inferência a partir da ordem.
- **Quem dispara a atualização.** O próprio Anki: `download_github_update_and_install` (`qt/aqt/package.py:17-42`, tag 26.11) baixa o `.msi`, roda `msiexec /i` e fecha o Anki (`mw.app.quit()`, linha 42). Nessa hora, a Ponte está de pé, porque ela sobe com o computador.

### Por que a Ponte não pode rodar de dentro da pasta do Anki no Windows

- **O que prende os arquivos.** Rodar `python.exe` da pasta do Anki, ou carregar o `python313.dll` ou o `_rsbridge.pyd` de lá, mantém esses arquivos abertos enquanto a Ponte roda. Isso vale para a próxima versão do Anki, que deve trazer `python.exe` e `pythonw.exe` ([parte 1](1-o-python-que-o-anki-traz.md)).
- **O que o Windows Installer faz com arquivos presos.**
  - O `.msi` do 26.11 tem as caixas `FilesInUse` e `MsiRMFilesInUse` e a propriedade `WixUIRMOption=UseRM`.
  - A Microsoft descreve a caixa: "A FilesInUse dialog box alerts the user of processes currently running files that must be overwritten or deleted by the installation."
  - Sobre o Restart Manager: "Applications that use Windows Installer 4.0 for installation and servicing on Windows Vista automatically use the Restart Manager to reduce system restarts. The default behavior on Windows Vista is to shut down applications rather than shut down and restart the operating system whenever possible."
- **O resultado, para a pessoa.** Na atualização do Anki, aparece uma lista de programas a fechar, com a Ponte nela (ou com "Python"), ou a Ponte é fechada pelo instalador. Se o instalador fecha a Ponte, ela só volta no próximo login, a não ser que algo a suba de novo. Isso é inferência da documentação, **não provado** num PC.
- **O mesmo vale ao contrário.** Se a Ponte usasse os arquivos do `AnkiProgramFiles` no tempo do lançador, a passagem para a 26.x tentaria apagar uma pasta com arquivos presos.

## Mac

- **PyOxidizer (2.1.50 a 25.02) e Briefcase de 26.05 a 26.09.3:** não há Python para achar ([parte 1](1-o-python-que-o-anki-traz.md)).
- **O lançador (25.07 a 25.09.4).**
  - O caminho é `~/Library/Application Support/AnkiProgramFiles/.venv/bin/python`.
  - O Mac não tem desinstalador, e a fonte do 26.11 não apaga essa pasta (a única menção a `AnkiProgramFiles` é a de `updates.rs:29`).
  - Então, depois de passar para a 26.x, o `.venv` velho **fica**, com o Python da PBS 3.13.5 e o `anki` da versão do lançador. Ele roda, mas é uma sobra: nada o atualiza, e a pessoa pode apagá-lo. O manual diz "Removing that folder will cause the launcher to behave like a fresh install." (`docs-site/manual/files.mdx:95`). Isso é leitura da fonte, **não provado** num Mac.
- **Briefcase da 26.09.4 em diante.**
  - A atualização baixa o `.dmg` e o abre (`args = ["open"]`, `qt/aqt/package.py:22-23`). A pessoa arrasta o `Anki.app` novo por cima do velho.
  - O caminho do Python inclui a versão do Python: `Anki.app/Contents/Frameworks/Python.framework/Versions/3.13/bin/python3.13`. Quando o Anki passar para o 3.14, o caminho muda.
  - Existe um atalho estável: `Versions/Current` aponta para `3.13` no 26.11 (lido no `.dmg`). Então `Python.framework/Versions/Current/bin/python3` resiste a essa troca, enquanto o Briefcase mantiver esse formato.
  - O `Anki.app` também pode estar em `~/Applications`, ou com outro nome. Hoje, o complemento acha o `.app` pelo caminho do executável que está rodando, ou por `ANKI_LAUNCHER` (`aplicativo_do_anki_no_mac`, `complemento/item_de_login.py:72-76`). Fora do Anki, a Ponte não tem esse executável.
  - Se a Ponte estiver rodando o Python de dentro do `Anki.app` enquanto a pessoa troca o app, o que o Finder mostra é **não provado**.

## Como a Ponte acha o Python no próximo login

**Com o Python do Anki**, a Ponte teria de refazer a busca a cada login, nesta ordem:

1. o `Anki.app` em `/Applications` e em `~/Applications`, com `Versions/Current/bin/python3` (Mac, 26.09.4 em diante);
2. no Windows, `python.exe` e `pythonw.exe` na pasta do Anki (só na próxima versão; nenhuma versão lançada até 2026-12-15 os traz);
3. o `.venv` do `AnkiProgramFiles` (Mac, sobra do lançador; Windows, só enquanto a pessoa fica no lançador);
4. senão, nenhum Python, e a Ponte não sobe.

Isso é a mesma lógica do `programa_do_anki_no_windows` (`complemento/item_de_login.py:84`), que já acha o `anki.exe` por quatro caminhos. Só que aqui a resposta muda de tipo a cada versão, e no Windows ela prende arquivos do Anki.

**Com o Python da Ponte**, o caminho é o da pasta da Ponte, por exemplo `%LOCALAPPDATA%\<Ponte>\python\pythonw.exe` ou `~/Library/Application Support/<Ponte>/python/bin/python3.14`. O item de login grava esse caminho uma vez. O nome da pasta depende de [Grilling: o nome da Ponte e o lugar dela no glossário](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1131).

- **O que muda o caminho:** só nós. Por exemplo, uma troca do Python da Ponte, feita como as versões da Ponte na [Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124): uma pasta por versão e um ponteiro.
- **A versão do Anki da pessoa não importa para a biblioteca da Ponte.**
  - A prévia roda numa coleção própria da Ponte ([parte 3](3-a-biblioteca-anki-fora-do-anki.md)).
  - A coleção da pessoa é lida com o `sqlite3`, não com a biblioteca.
  - O esquema é o 18 do 2.1.50 ao 26.11, segundo a [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122).
