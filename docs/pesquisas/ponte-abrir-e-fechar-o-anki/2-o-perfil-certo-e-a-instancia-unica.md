# 2. O perfil certo (`-p`) e a instância única

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md). O código é o do Anki 26.11; o 24.11 tem a mesma lógica nos pontos citados.

## O que o `-p` faz

- `-p`/`--profile` é *"profile name to load"* (`qt/aqt/__init__.py:491`). Antes de abrir a janela, o Anki chama `pm.openProfile(opts.profile)` (l.842-843). Se o nome não está na lista de perfis, ou se carregar falha, ele marca `invalid_profile_provided_on_commandline` (`qt/aqt/profiles.py:151-158`).
- O `setupProfile` decide o que abre (`qt/aqt/main.py:296-319`):
  - **Na primeira vez do Anki** (`firstRun`), ele carrega `profiles()[0]` por cima do `-p`.
  - **Com um `-p` válido**, carrega esse perfil.
  - **Com um `-p` inválido**, vai para a **tela de perfis**.
  - **Sem `-p`**, carrega o único perfil ou o último carregado (`last_loaded_profile_name`). Se não acha nenhum dos dois, vai para a tela de perfis.
- **A tela de perfis rouba a tela.** Ela faz `show()`, `activateWindow()` e `raise_()` (`main.py:343-345`).
- **Num Anki parado na tela de perfis, a Conexão não serve para gravar:** `perfil_aberto` dá `None`, e gravar falha com `collection_not_open` (`complemento/no_anki.py:63-69`).
- **E o SIGTERM é ignorado ali**, o que vem na [parte 5](5-fechar-do-jeito-normal.md).
- **Provado na VPS:**
  - **Experimento 2:** `-p` de um perfil que existe abre direto nele.
  - **Experimento 4:** `-p NaoExiste` deixa o Anki na tela de perfis. O `/health` responde com `"perfil": null` em 5,4 s, e continua `null` depois de 20 s.

**A regra para a Ponte.** Antes de abrir, ler os perfis no `prefs21.db`, só leitura e com `immutable=1`, como manda a pesquisa [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122).

- **Se o Perfil do Anki marcado está na lista:** abrir com `-p "<marcado>"`.
- **Se não está:** não abrir. O Envio já sabe dizer "o perfil sumiu" (`profile_missing`, `complemento/baralhos.py:37-42`).

Isso cumpre a armadilha que o [ADR 0016: o Perfil do Anki é guardado pela Conexão](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md) já anota: *o abridor não pode receber `-p` de um perfil que não existe*.

Se o Anki cair na tela de perfis mesmo assim, por exemplo porque o perfil sumiu entre a leitura e a abertura, a Conexão com o Anki já entra no perfil marcado. Ela faz isso quando o Envio espera com `collection_not_open`, e só se não há janela modal aberta (`complemento/envio.py:165-176`, `complemento/no_anki.py:81-111`). Entrar no perfil passa pelo mesmo `loadProfile`, que puxa a janela para a frente (parte 1); as mesmas variáveis do Mac valem para ele. Fora disso, a Ponte fecha esse Anki por dentro ([parte 5](5-fechar-do-jeito-normal.md)).

## A instância única: o `-p` só vale para o primeiro Anki

- **O primeiro Anki abre um `QLocalServer` com uma chave**, `KEY = ANKI_SINGLE_INSTANCE_KEY or "anki" + checksum(usuário do sistema)` (`qt/aqt/__init__.py:335-338`). A chave não depende da pasta base (`-b`).
- **Um segundo Anki** conecta nessa chave, com espera de 30 s (`TMOUT`). Ele manda só `"raise"`, ou o caminho de um arquivo a importar, e sai (`secondInstance`, l.373-391, chamado na l.760). **O `-p` do segundo não viaja.**
- **Provado na VPS:**
  - **Experimento 3:** com o Anki aberto no perfil "User 1", um segundo Anki com `-p Outro` sai em 2,47 s, com código 0 e *"Already running; reusing existing instance."*. O primeiro continua em "User 1".
  - **Experimento 8:** um segundo Anki sem argumentos (o duplo clique no atalho) sai em 2,83 s. Um complemento-sonda no primeiro recebe `appMsg` = `"raise"`.
- **No Mac**, um `open -a Anki` sem `-n` com o Anki já aberto não cria processo: o `-n` existe justamente para *"Open a new instance ... even if one is already running"* (`man open`). Então o `--args -p` não chega ao Anki que já roda. Isso é **inferência do `man open`, não provada**.

**O que isso quer dizer para a Ponte:**

- **Se o Anki já está aberto,** abrir de novo nunca troca o perfil. No Windows ainda traz a janela para a frente (`onAppMsg`: `showMinimized`, `setWindowState(WindowActive)`, `showNormal`, em `qt/aqt/main.py:1815-1819`).
- **A Ponte só abre o Anki quando ele não está rodando.** Com ele aberto, ela usa o que está aberto, e o Envio espera se o perfil é outro, como no 0016.
