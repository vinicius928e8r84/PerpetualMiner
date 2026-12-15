# 5. Como saber se o Anki está aberto, e em que perfil

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md).

| Sinal | Diz o quê | Confunde com outro programa? | Atrapalha o Anki? | Veredito |
|---|---|---|---|---|
| **Trava do SQLite no `collection.anki2` do perfil** | se **essa coleção** está aberta agora | só com outro programa SQLite que trave o arquivo; o PID que a trava devolve resolve isso | Mac: `F_GETLK` não toma trava; Windows: `RmGetList` só pergunta ao sistema (não provado) | **recomendado** |
| Processo pelo programa que a Conexão anotou (o conserto) | se o Anki está rodando | não (programa anotado e, no Windows, a cadeia do `aqt.run()`) | não | complemento da trava: confere o PID; sozinho não diz o perfil, e o Anki na tela de perfis não segura coleção nenhuma |
| Processo pelo nome ou pelo título da janela (o `bridge/` antigo) | se "algo Anki" roda | sim | não | descartado |
| Socket de instância única (`anki` + sha1 do usuário) | se o Anki está rodando | não | **sim**: conectar sem escrever prende a linha principal do Anki até 30 s (`waitForReadyRead(TMOUT)`, `qt/aqt/__init__.py:411-420`), e mandar `raise` traz a janela para a frente; o nome muda com `ANKI_SINGLE_INSTANCE_KEY` (desde o 26.05) | descartado |
| `collection.anki2-wal` existe | quase nada sozinho | sim: o leitor `mode=ro` deixa um `-wal` vazio (Experimento 3), e um Anki morto deixa um cheio | não | só com a trava: `-wal` > 0 sem trava = fechou mal |
| `GET /health` da Conexão | se o Anki com a Conexão responde | não | não | bom para "o Anki está de pé", mas não diz que a coleção está fechada quando não responde |
| `last_loaded_profile_name` | o último perfil carregado | — | não (`immutable`) | não diz o que está aberto |

**Como funciona a trava no Mac** (provado no Linux, Experimento 5).

- O SQLite do Anki, e o de qualquer Python, usa no Mac o VFS `unix` com travas POSIX em disco local. O `autolockIoFinder` só troca de estilo de trava para `afpfs`, `smbfs`, `webdav` e `nfs` (`src/os_unix.c:5998-6040`); o APFS cai no caso padrão, que são travas POSIX.
- `fcntl(fd, F_GETLK, {F_WRLCK, início 0x40000000, 512 bytes})` devolve `F_UNLCK` com a coleção fechada.
- Com o Anki de teste aberto, devolve trava de escrita em `0x40000002`, de 510 bytes, com o **PID do Anki**. Com outro leitor SQLite no meio de uma leitura, devolve trava de leitura com o PID dele.
- O `struct flock` do Mac tem outra ordem de campos que o do Linux: `l_start, l_len, l_pid, l_type, l_whence`, e `F_GETLK` = 7 (`bsd/sys/fcntl.h:285, 452-458` do XNU). Quem implementar empacota o struct conforme o sistema.
- Uma armadilha das travas POSIX: fechar qualquer descritor do arquivo derruba as travas que o **próprio processo** tinha nele (https://www.sqlite.org/howtocorrupt.html, 2.2). A Ponte não segura trava nenhuma, porque o `immutable` não trava, então a sonda não a afeta. A Ponte só não pode abrir a coleção em outro modo ao mesmo tempo.

**O perfil aberto** é o perfil cujo `collection.anki2` está travado pelo PID do Anki. Basta sondar o arquivo do perfil marcado: travado quer dizer que a leitura vai pela Conexão; livre quer dizer que a Ponte lê o arquivo. Para dizer qual outro perfil está aberto, sonda-se cada perfil de `prefs21.db`.

**No Windows**, `F_GETLK` não existe. `LockFileEx` com `LOCKFILE_FAIL_IMMEDIATELY` só *testa tomando*: se o Anki abre nesse microssegundo, falha, porque o `busy_timeout` dele é 0. O Restart Manager (`RmGetList`, https://learn.microsoft.com/en-us/windows/win32/api/restartmanager/nf-restartmanager-rmgetlist) devolve os processos que estão usando um arquivo, com PID e nome, sem abrir nem travar nada. Ele é o candidato, **não provado**, e o roteiro está na [parte 8](8-nao-provado-e-roteiro-do-windows.md).

