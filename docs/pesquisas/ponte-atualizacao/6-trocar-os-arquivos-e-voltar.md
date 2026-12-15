# 6. Trocar os arquivos de uma Ponte viva, e voltar se a nova não sobe

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## O que prende um arquivo no Windows, e o que não prende

- **`DeleteFile`.** Pela documentação da Microsoft, a função falha se o arquivo está aberto "for normal I/O or as a memory-mapped file", a menos que tenha sido aberto com `FILE_SHARE_DELETE`. Fora isso, ela só marca o arquivo para apagar quando o último handle fecha.
- **`MoveFileEx`.** "When moving a directory, the destination must be on the same drive." A troca adiada para o próximo boot (`MOVEFILE_DELAY_UNTIL_REBOOT`) grava em `HKEY_LOCAL_MACHINE\…\PendingFileRenameOperations` e "can be used only if the process is in the context of a user who belongs to the administrators group or the LocalSystem account". A Ponte roda como o usuário, então essa saída não serve.
- **O Linux e o Mac (POSIX) são outra conversa.** O `unlink` tira o nome mesmo com o arquivo aberto ("the removal of the file contents shall be postponed until there are no such references to the file", POSIX.1-2024). Por isso o Linux não reproduz o `WinError 32`.
- **O que o repo já viu no Windows do dono:**
  - #539 e [ADR 0019](../../adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md): um processo cuja **pasta de trabalho** é `user_files\abridor` prende a pasta. O Remover falha com `WinError 32`, e o `rename` de `user_files` dá "Acesso negado".
  - #502: o **log aberto** (`user_files\logs\complemento.log`) faz o `shutil.rmtree` falhar com `WinError 32`, e sobra um complemento removido pela metade.
- **O Python não prende o `.py` que importou.** O CPython lê o código-fonte e o bytecode com `_io.open_code(...)` dentro de um `with` (`FileLoader.get_data`, `Lib/importlib/_bootstrap_external.py:1036-1042` no 3.9.25 e `:1215-1221` no 3.13.18). O arquivo fecha logo depois da leitura.
  - No Experimento 2, um processo com um pacote de dois módulos importado tinha **0 arquivos abertos e 0 mapeamentos** na pasta da versão, no 3.9.25 e no 3.13.18.
  - O que sobra apontando para a pasta é a pasta de trabalho, se ela for lá dentro.

**Conclusão: no Windows, o que prende a pasta de uma Ponte viva são a pasta de trabalho e os arquivos que a própria Ponte abre (log, fila, estado), não o código.** No Windows isto é a hipótese do roteiro W1 (**não provado**).

## Por que não sobrescrever a pasta que está rodando

Mesmo onde sobrescrever funciona, ele mistura versões.

- **O complemento importa módulos seus no meio do caminho.** Um exemplo é `from .motor import (...)` dentro de uma função (`complemento/motor_do_envio.py:8`). Há outro em `complemento/__init__.py:9`.
- **O processo velho carregaria código novo.** Sobrescrito o `.py`, esse `import` leria o arquivo novo dentro do processo velho. No Experimento 4 (o roteiro do Windows rodado na VPS), caso W1d, sobrescrever um `.py` já importado com `os.replace` não deu erro nenhum. Nada avisa.

## O desenho que a leitura sustenta

1. **Uma pasta por versão.** A pasta da Ponte (a de decisão 2 do mapa) tem:
   - `versoes/<versao>/`, só com código;
   - um `atual.json` com a versão em uso, a anterior e as recusadas;
   - uma pasta de trabalho, o log e os dados **fora** de `versoes/`.

   O pacote novo é desempacotado em `versoes/<versao>.parcial/` e só então renomeado para `versoes/<versao>/`.
2. **O ponteiro é gravado com `os.replace`.** Pela doc do Python: "If successful, the renaming will be an atomic operation (this is a POSIX requirement)". Um ponteiro novo nunca fica pela metade. No Windows, o `os.replace` sobrescreve o destino. O repo já grava assim o `atualizacao.json` da Conexão (`RegistroDaAtualizacao`, `complemento/atualizacao.py:47`) e outros arquivos (`complemento/gravacao_de_json.py:13`).
3. **A Ponte velha lança a nova e sai.**
   - O item de login de hoje não reinicia um processo que sai. No Mac, o plist só tem `Label`, `ProgramArguments` e `RunAtLoad` (`complemento/item_de_login.py:106`). No Windows, é um atalho na pasta Inicializar.
   - O launchd do Mac reiniciaria com `KeepAlive` ("launchd should always try to keep this job running", doc da Apple), mas o Windows não tem nada parecido no atalho.
   - Então a Ponte velha lança a nova como processo separado e sai. No Experimento 4, caso W3, o processo lançado seguiu vivo depois que o processo que o lançou saiu. No Windows, com `DETACHED_PROCESS`, isso é o roteiro W3 (**não provado**).
4. **A porta 8766 passa de uma para a outra.**
   - Na VPS (Experimento 4, caso W2), a nova ouviu na mesma porta **na hora** quando as duas ligam `SO_REUSEADDR`, como o servidor da Conexão faz fora do Windows (`allow_reuse_address = os.name != "nt"`, `complemento/servidor.py:210`).
   - Sem essa opção nas duas, a porta só voltou depois de **cerca de 1 min** (63,2 s e 64,0 s em duas rodadas, tentando a cada 1 s), o tempo em que o Linux guarda a conexão que a velha fechou.
   - No Windows o servidor não liga a opção, e o tempo é o roteiro W2 (**não provado**).
5. **A nova tem prazo para responder.**
   - Ela tem de responder `GET /health` com a versão dela em 5 s.
   - Se responde, o `atual.json` passa a apontar para ela, e a anterior fica guardada.
   - Se não responde, ela é encerrada, o `atual.json` volta, a versão entra nas recusadas e a anterior sobe de novo.
   - No Experimento 3, a troca levou de **0,11 a 0,44 s**. A volta levou de **5,15 a 5,77 s** (os 5 s de prazo mais a anterior subir) e terminou com a anterior respondendo. O mesmo pacote ruim foi recusado na tentativa seguinte.
6. **A pasta da versão velha sai depois.** Ela é apagada na subida seguinte, aceitando falhar. Ela nunca é apagada pela própria versão que está rodando.

## O que a troca tem de respeitar no Anki

- **A Ponte não pode deixar arquivo aberto, nem pasta de trabalho, dentro de `addons21/<id>/`.** Isso inclui o `user_files` do complemento. Senão, a atualização do complemento pelo Anki falha no Windows:
  - o `rename` de `user_files` (`backupUserFiles`, `qt/aqt/addons.py:748-752`) daria "Acesso negado";
  - a pasta não iria para a lixeira (`deleteAddon`, l. 526-527).

  Seria o mesmo estrago de #502 e #539. É mais uma razão para a decisão 2 do mapa: a Ponte roda de uma cópia numa pasta do usuário.
- **A volta de versão não desfaz dados.** Se uma versão nova muda o formato da fila ou do estado, voltar para a anterior pode deixá-la lendo um formato que não conhece. Uma versão nova só pode mudar dados de um jeito que a anterior ainda leia, ou guarda uma cópia antes. Isso cruza com [#1125 (o dono da porta e dos dados)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1125) e [#1129 (a passagem e a desinstalação)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1129).
- **O Python do Anki é outro assunto.** Se a Ponte roda com o Python do Anki ([#1120](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120)), quem troca o `python.exe` é a atualização do Anki, e não a da Ponte. A troca daqui só mexe em `.py`.
