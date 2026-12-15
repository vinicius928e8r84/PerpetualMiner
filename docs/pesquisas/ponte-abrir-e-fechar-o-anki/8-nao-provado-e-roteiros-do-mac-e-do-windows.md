# 8. O que ficou não provado, e os roteiros do Mac e do Windows

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md).

Tudo o que foi provado, foi provado numa VPS Linux, com o Anki 26.11 sem tela ([apêndice](apendice-os-experimentos.md)). Nada foi medido num Mac nem num Windows.

- **O Mac do dono** foi tentado quatro vezes pelo `no-mac.sh`. As quatro pararam na proteção de uso, porque a pessoa estava usando o Mac ([parte 1](1-abrir-sem-roubar-a-tela.md)).
- **O PC Windows** não pode ser usado por esta pesquisa.

## A lista do não provado

**No Mac:**

1. `open -g -j` com `QT_MAC_DISABLE_FOREGROUND_APPLICATION_TRANSFORM=1` e `QT_MAC_SET_RAISE_PROCESS=0` abre o Anki sem ele ir para a frente, no Anki 24.11 (Qt 6.6.2) e no 26.x (Qt 6.11.2) ([parte 1](1-abrir-sem-roubar-a-tela.md)).
2. Sem as variáveis, `open -g` sozinho não basta ([parte 1](1-abrir-sem-roubar-a-tela.md)).
3. Um Anki aberto com `-j` aparece quando a pessoa clica no ícone do Dock, e isso chega à Conexão como `ApplicationActive` ([parte 6](6-saber-que-foi-a-ponte-quem-abriu.md)).
4. `open -a` sem `-n`, com o Anki já aberto, não leva o `-p` ([parte 2](2-o-perfil-certo-e-a-instancia-unica.md)).
5. O "Encerrar" do Dock, ou um `quit` por Apple Event, fecha pelo caminho normal ([parte 5](5-fechar-do-jeito-normal.md)).

**No Windows:**

1. `CreateProcess` com `STARTF_USESHOWWINDOW` e `wShowWindow = 7` abre o Anki minimizado e sem foco. O `activateWindow()` do `loadProfile` só faz o botão piscar na barra de tarefas ([parte 1](1-abrir-sem-roubar-a-tela.md)).
2. `Start-Process`, com o padrão ou com `-WindowStyle Minimized`, ativa a janela ([parte 1](1-abrir-sem-roubar-a-tela.md)).
3. O balão "Sincronização da coleção concluída." aparece por 3 s por cima do que a pessoa faz ([parte 1](1-abrir-sem-roubar-a-tela.md)).
4. `CloseMainWindow()` fecha pelo caminho normal, e não faz nada com a janela desligada ([parte 5](5-fechar-do-jeito-normal.md)).
5. O `"raise"` de um duplo clique é descartado enquanto há uma caixa de progresso ([parte 6](6-saber-que-foi-a-ponte-quem-abriu.md)).
6. No Anki 26.11 instalado, o `sys.executable` não é o `Anki.exe`, e por isso o conserto de hoje não acha o Anki ([parte 7](7-o-que-o-codigo-do-repo-ja-faz.md)).
7. O item de login acha o `Anki.exe` do instalador novo em `%LOCALAPPDATA%\Programs\Anki` ou `%PROGRAMFILES%\Anki` ([parte 7](7-o-que-o-codigo-do-repo-ja-faz.md)).

**Nos dois:**

1. **A caixa "Verificando..." não aparece enquanto o Anki não tem foco** ([parte 1](1-abrir-sem-roubar-a-tela.md)). Na VPS, sem tela, a caixa apareceu (Experimento 6), então o adiamento nunca foi visto.
2. **A sincronização contra o AnkiWeb.** Não se sabe quanto ela leva ao abrir e ao fechar, nem quanto uma rede que não responde prende o fecho (até 60 s por transferência, pelo código). Também não se viu a nota com `usn` -1 subir na sincronização seguinte. Falta uma conta de teste do AnkiWeb ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)).
3. **Os tempos de abrir num computador de verdade.** Os da VPS vão de 2 s a 38 s, conforme o cache ([parte 3](3-quando-o-anki-esta-pronto-para-gravar.md)).
4. **Gravar pela Conexão nunca leva a uma sincronização completa.** Isso é leitura do código ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)).
5. **O desenho das partes 5 e 6.** São as conferências antes de fechar e a marca "a pessoa usou". Isso é desenho, não medida. Só o `mw.close()` por dentro foi provado.

## Roteiro do Mac

É para a tarefa [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), ou para qualquer hora em que o Mac fique parado.

**Quando:**

- ninguém mexeu no Mac nos últimos 2 min;
- nenhum Anki está aberto.

O script confere as duas coisas sozinho e, se alguma falha, não abre nada. O jeito mais simples é combinar com a pessoa uma hora em que ela fica longe do Mac.

**Como, da VPS, a partir de um commit que tenha a pesquisa:**

```sh
.agents/skills/verify-perpetualminer/scripts/no-mac.sh <id-novo> -- \
  python3 docs/pesquisas/ponte-abrir-e-fechar-o-anki/experimentos/medir-no-mac.py --so-conferir
.agents/skills/verify-perpetualminer/scripts/no-mac.sh <outro-id-novo> -- \
  python3 docs/pesquisas/ponte-abrir-e-fechar-o-anki/experimentos/medir-no-mac.py
```

- O primeiro só confere as sondas. O segundo abre o Anki.app quatro vezes, uma por jeito, com uma pasta base descartável e o perfil "Teste", sem conta do AnkiWeb.
- O script não toca na pasta `Anki2` da pessoa: guarda só a contagem e um hash, antes e depois, e não imprime nada dela.

**O que ler na saída, para cada jeito:**

- `linha_do_tempo`: o app da frente (`frente`) deve continuar o mesmo de `frente_antes`, e `anki_escondido` deve ser `true` nos jeitos com `-j`;
- `colecao_aberta_s`: quanto levou até o perfil abrir;
- `fecho.saiu_em_s` e `fecho.backup_novo`: quanto o SIGTERM levou para fechar, e se houve cópia de segurança.

Pelo código, o esperado é que `C_open_-n_-g_-j_sem_puxar` passe e que `A_open_-n_-g` falhe.

**Limites:**

- O Mac do dono tinha o Anki 24.11, com o Qt 6.6.2, no dia. Nesse Qt, a segunda ativação ao abrir roda em qualquer macOS ([parte 1](1-abrir-sem-roubar-a-tela.md)). Vale rodar de novo depois de o Anki ser atualizado para 26.x.
- O script não mede o clique no Dock, o balão nem a caixa "Verificando...", porque o perfil "Teste" não tem AnkiWeb. Isso fica para a prova real, com a pessoa olhando.

## Roteiro do Windows (o chief roda)

É para a tarefa [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133). O script nunca foi rodado: foi só conferido pelo analisador do PowerShell 7.7.1, na VPS.

1. **Em qualquer computador, fazer a pasta base:** `python3 fazer-a-base.py <pasta nova>`. Depois, copiar essa pasta para o Windows. Ela tem só um `prefs21.db`, com o perfil "Teste", sem AnkiWeb e sem aviso de atualização.
2. **No Windows, com nenhum Anki aberto, numa janela do PowerShell sem administrador:**
   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File medir-no-windows.ps1 -Anki "<caminho do anki.exe>" -Base "<pasta do passo 1>"
   ```
   O `-Anki` é a linha `$anki` do `abrir-o-anki.ps1` do abridor, na pasta `user_files\abridor` do complemento (`complemento/abridor.py:23, 237`; `complemento/pasta_de_dados.py:8`; `complemento/do_computador.py:21`).
3. **O script abre o Bloco de Notas.** Em cada jeito, ele pede para clicar no Bloco de Notas e digitar algo. Depois abre o Anki e anota a cada 0,25 s a janela da frente e as janelas do Anki. Os jeitos são:
   - `A_Start-Process_como_o_abridor_de_hoje`;
   - `B_Start-Process_-WindowStyle_Minimized`;
   - `C_CreateProcess_SW_SHOWMINNOACTIVE_7`.

   Depois fecha cada um com `CloseMainWindow()` e mede quanto ele leva para sair.
4. **O chief anota em `notas`, para cada jeito:** o botão piscou? A janela veio para a frente? Apareceu "Checking..."? O balão apareceu?
5. **Duas conferências à mão**, para a [parte 7](7-o-que-o-codigo-do-repo-ja-faz.md):
   - No mesmo `abrir-o-anki.ps1`, comparar a linha `$programaDoAnki` (`complemento/conserto_do_anki.py:159`) com a linha `$anki`. Se `$programaDoAnki` estiver vazio ou terminar em `pythonw.exe`, o conserto de hoje não acha o Anki.
   - Ver se a pasta do `anki.exe` tem um `pythonw.exe`.

Pelo código, o esperado é que só o C passe: a frente continua no Bloco de Notas, e a janela "Teste - Anki" fica minimizada.

## O que mais precisa de prova, e onde

- **A sincronização contra o AnkiWeb, ao abrir e ao fechar,** precisa de uma conta de teste. A conta do dono não pode ser usada. Sem ela, isso só se vê na prova real, com a pessoa olhando.
- **O que a extensão mostra em cada estado** (Anki fechado, abrindo, gravando, fechando, e a Remessa que ficou no computador) é do protótipo [Protótipo: o que a extensão mostra com a Ponte (Anki fechado, abrindo, gravando, fechando)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1130).
