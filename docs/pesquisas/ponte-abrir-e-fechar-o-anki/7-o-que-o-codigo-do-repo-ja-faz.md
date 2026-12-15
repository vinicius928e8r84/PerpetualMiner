# 7. O que o código do repo já faz

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md). O código lido é o do `main` em `210573a0`.

## Quem abre o Anki hoje: sempre a pessoa, por um botão

Hoje a extensão só abre o Anki quando a pessoa clica em "Abrir o Anki" (`BRG-38`, `lib/voz/catalogo-anki.js:102`). O botão aparece no painel, no popup e no Envio parado (`painel/painel-envio-parado.js:56-60`).

O caminho (`PercursoDoAbrir.conduzir`, `lib/abrir-o-anki.js:122-124`) é este:

1. Primeiro pede ao abridor que conserte. Se nenhum Anki está rodando, o conserto responde `fechado`.
2. Depois pede que abra.
3. Então espera a Conexão com o Anki responder, por até 2 min, olhando a cada 2 s (`PRAZO_DO_ANKI_MS`, `INTERVALO_MS`, `lib/abrir-o-anki.js:20-21, 47-53`).

**Esse Anki é da pessoa:** ela pediu, e espera ver a janela. A Ponte abre por outro motivo e sem pedido. Os dois jeitos de abrir convivem, e o Anki aberto pelo botão nunca é fechado pela Ponte ([parte 6](6-saber-que-foi-a-ponte-quem-abriu.md)).

## O abridor ([ADR 0052: o abridor sabe três coisas](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0052-the-opener-knows-three-things-and-is-registered-where-it-was-seen-to-work.md))

O abridor é um host de Native Messaging. Ele sabe três coisas: `conferir`, `abrir` e `consertar`. A Conexão o reescreve a cada `profile_did_open` e a cada escolha de perfil, já com o perfil marcado.

| | Mac (`complemento/abridor.py`) | Windows (`complemento/conserto_do_anki_windows.py`) |
|---|---|---|
| Como abre | `open -a "$ANKI" --args -p "$PERFIL"` (`abridor.py:181-188`) | `Start-Process` com `-p "<perfil>"` e a pasta da pessoa como pasta de trabalho, sem `-WindowStyle` (`AbrirOAnki`, l.10-21) |
| Rouba a tela? | **Sim.** Sem `-g`, o `open` ativa o Anki; sem `-j` e sem as variáveis `QT_MAC_*`, o Anki se ativa sozinho ([parte 1](1-abrir-sem-roubar-a-tela.md)) | **Sim.** Sem `-WindowStyle`, o `Start-Process` usa `Normal`, que ativa a janela (`PS-Process.cs:1801, 2470-2500`) ([parte 1](1-abrir-sem-roubar-a-tela.md)) |
| Confere se o perfil existe? | Não. Escreve o perfil marcado no último `profile_did_open`. Se a pessoa renomeou ou apagou o perfil depois, o Anki abre na tela de perfis (Experimento 4) | Igual |
| Confere se o Anki já roda? | Não, mas o caminho da extensão pede o conserto antes. Com o Anki rodando, o `open` só o traz para a frente (`man open`) | Igual. Um segundo `anki.exe` manda `"raise"` e sai, e o `-p` é ignorado (Experimentos 3 e 8) |
| Diz quando o Anki está pronto? | Não. Responde `{achou, abriu}` na hora (`abridor.py:190-197`), e quem espera é a extensão | Igual (`abridor.py:280-281`) |

**Para a Ponte, o abridor serve de ponto de partida.** Ele já sabe onde está o Anki e qual é o perfil marcado. Falta:

- abrir em segundo plano ([parte 1](1-abrir-sem-roubar-a-tela.md));
- conferir o perfil e o Anki rodando antes de abrir ([parte 2](2-o-perfil-certo-e-a-instancia-unica.md));
- guardar o processo que nasceu ([parte 6](6-saber-que-foi-a-ponte-quem-abriu.md)).

Onde esse código passa a morar é assunto do grilling [Grilling: quem é dono da porta 8766 e de cada dado, a Ponte ou o complemento](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1125).

## O conserto ([ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md))

O conserto roda só quando a extensão pede, e só faz algo se o Anki está rodando. Ele tem dois caminhos.

- **Complemento desativado** (`disabled` no `meta.json`): fecha o Anki pelo caminho normal, liga o complemento, guardando o `meta.json` de antes, e abre de novo.
  - No Mac, fecha com SIGTERM (`ligar_e_reiniciar`, `conserto_do_anki.py:120-127`). **Na tela de perfis, o SIGTERM é ignorado** (Experimentos 4 e 5, [parte 5](5-fechar-do-jeito-normal.md)). Então, se o Anki está parado ali, o conserto espera os 30 s (`ESPERA_PADRAO_S`, l.7) e responde `nao_fechou`.
  - No Windows, fecha com `CloseMainWindow()` (l.150). Ele não manda nada se a janela principal está desligada, o que acontece durante o fecho e talvez com uma caixa modal aberta. Então o conserto responderia `nao_fechou` ou `fechou`. Isso é leitura do código, **não provado** ([parte 5](5-fechar-do-jeito-normal.md)).
- **Anki travado** (a rota sem assinatura `POST /anki/responde` não responde por 30 s): mata à força só os processos donos da porta 8766, e abre de novo.
  - Matar à força pula a sincronização do fecho, mas não perde o que já foi gravado. A nota fica com `usn` -1 e sobe na próxima sincronização ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)).
  - Ao abrir de novo, rouba a tela, pelo mesmo `abrir_o_anki`/`AbrirOAnki`.
  - O custo que o 0019 já registra continua: um Cartão no meio da edição se perde.

**Como o conserto acha o Anki.** Ele procura os processos do programa que a Conexão anotou: `EXECUTAVEL` no Mac, `$programaDoAnki` no Windows. Esse programa é o `sys.executable` de dentro do Anki (`complemento/do_computador.py:14, 21`; `abridor.py:89`).

- **No Windows, a partir do instalador novo, o `sys.executable` não é o processo do Anki.**
  - O `Anki.exe` do instalador novo roda o Python dentro do próprio processo (`Main.cpp:103, 184, 255-275` do modelo `briefcase-windows-VisualStudio-template` que o Anki 26.11 fixa, `0c95589a`).
  - Ele aponta o `sys.executable` para o `pythonw.exe` da pasta do Anki, se esse arquivo existe, ou o deixa vazio (`Main.cpp:231-243`).
  - Pelo modelo, o empacotamento apaga os `python*.exe` quando `allow_subprocesses` é falso (`briefcase.toml`, `cleanup_paths`). Falso é o padrão (`cookiecutter.json`), e o `pyproject.toml` do instalador do Anki não muda isso (`qt/installer/app/pyproject.toml`).
  - Nos dois casos, o programa anotado não é o `Anki.exe` que roda. Então `ProcessosDoAnki` não acharia nada, e o conserto responderia `fechado` com o Anki travado.
  - Isso é leitura do código, **não provado**: ninguém olhou o `sys.executable` num Anki 26.11 instalado no Windows.
- **O `FilhosDoAnki` e o `LaunchersDoAnki`** (`conserto_do_anki_windows.py:23-102`) tratam o launcher do uv: um `pythonw.exe` do `.venv` que roda o CPython como filho.
  - Esse launcher existe nas tags 25.09.4 e 26.05.
  - Saiu do Anki pelo PR "feat: Remove the uv launcher and old packaging code", juntado em 2026-06-17 (`0d7b3fdd`). A tag 26.08.1 já não tem `qt/launcher`.
- **No Mac, o `sys.executable` do instalador novo não foi lido.** O stub do Mac é um binário pronto (`stub_binary_revision = "17"`, `qt/installer/app/pyproject.toml`).

A Ponte precisa saber se um Anki roda ([parte 6](6-saber-que-foi-a-ponte-quem-abriu.md)). Para isso, ela deve procurar pelo caminho do programa que ela mesma abre (o `Anki.exe`, ou o executável dentro do `.app`), e não pelo `sys.executable`.

## O item de login (`complemento/item_de_login.py`)

O item de login abre o Anki quando a pessoa entra no computador:

- no Mac, um LaunchAgent com `open <Anki.app>` (`_como_abrir_no_mac`, l.79-81);
- no Windows, um atalho na pasta Inicializar ([ADR 0057: o atalho do item de login é escrito byte a byte](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0057-the-shortcut-file-of-the-login-item-is-written-byte-by-byte.md)).

É o oposto do que a Ponte quer: com a Ponte, o Anki só abre para gravar.

- **Os dois procuram primeiro `ANKI_LAUNCHER`** (`aplicativo_do_anki_no_mac`, l.72-76; `programa_do_anki_no_windows`, l.84-95). Essa variável era posta pelo launcher do uv, e o `aqt` a lia (`qt/aqt/package.py:125` na 26.05). Na 26.08.1 e na 26.11, o `aqt` não a lê mais.
- **No Windows, depois vem o `sys.executable`, se ele termina em `anki.exe`.** Pelo que diz acima, no instalador novo ele não termina. Por fim vêm `%LOCALAPPDATA%\Programs\Anki\anki.exe` e `%PROGRAMFILES%\Anki\anki.exe`.
- O modelo do instalador novo instala numa pasta chamada `Anki` (`INSTALLFOLDER`, com `formal_name = "Anki"`), e o executável é `Anki.exe` (`binary_path`, `cookiecutter.json`). Então o último passo deve achar o Anki. Isso também é **não provado**.

## A Conexão com o Anki, por dentro (`complemento/no_anki.py`, `envio.py`)

O que a Ponte reaproveita como está:

- o `perfil` no `/health` (`servidor.py:31-38`), o sinal de pronto da [parte 3](3-quando-o-anki-esta-pronto-para-gravar.md);
- `anki_syncing` e `anki_busy`, e a Etapa "Esperando o Anki", que tenta de novo a cada 2 s (`envio.py:145-170`, `esperas.py:10`);
- entrar no perfil marcado quando o Anki está na tela de perfis, sem passar por cima de uma janela modal (`no_anki.py:81-111`);
- `POST /anki/responde`, que separa o Anki ocupado do Anki travado ([ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md)).

O que falta, e é o que esta pesquisa pede:

- uma rota que feche o Anki por dentro, com as conferências da [parte 5](5-fechar-do-jeito-normal.md);
- a marca "a pessoa usou", com os ganchos da [parte 6](6-saber-que-foi-a-ponte-quem-abriu.md).

## O bridge, aposentado

O bridge foi tirado pelo PR [Aposentar a Conexão de hoje: sai o bridge e tudo o que só rodava no Windows (#179)](https://github.com/vinicius928e8r84/PerpetualMiner/pull/302). Ele abria o Anki com a janela normal (`wShowWindow = 1` e `ShellExecuteW(…, 1)`, ou seja `SW_SHOWNORMAL`, `bridge/anki_session.py:369, 392` em `2f3cadc0^`) e esperava até 90 s (`anki_wait_timeout_sec`, l.58). Ele não tentava abrir sem roubar a tela, nem fechar depois.
