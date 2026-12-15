# 3. Mac: App Nap e o sono

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

## App Nap vale para apps

O guia de eficiência de energia da Apple tem um capítulo sobre o App Nap. Ele é antigo (atualizado em 2016-09-13), mas é a fonte que a Apple ainda publica. Segundo ele, o sistema pode pôr um **app** em App Nap quando o app não está fazendo trabalho pedido pela pessoa. O guia cita três exemplos desse trabalho: atualizar a tela, tocar música e baixar um arquivo. O app é candidato quando:

- não está em primeiro plano;
- não atualizou nada visível há algum tempo;
- não está tocando áudio;
- não pegou nenhuma "assertion" de energia, nem do IOKit nem do `NSProcessInfo`.

No App Nap, o sistema faz três coisas:

- baixa a prioridade do processo;
- espaça os timers;
- limita a leitura e a escrita em disco.

O próprio Anki traz uma função para desligar o App Nap. É a `qt/mac/appnap.swift`, que chama `beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "AppNap is disabled")`. Essa opção quer dizer "trabalho pedido pela pessoa, mas o sistema pode dormir quando ocioso". Na tag 26.11 e no `main` de 2026-12-14, **nenhum código Python do Anki chama a função** ([apêndice, Experimento 7](apendice-os-experimentos.md)). O `Info.plist` do Anki 26.11 também não tem `NSAppSleepDisabled`.

## Para um agente do `launchd`, quem manda é o `ProcessType`

A Ponte como agente de login não é um app com janela. A página de manual `launchd.plist(5)` descreve a chave `ProcessType`:

- **Sem a chave**, o sistema aplica *"light resource limits to the job, throttling its CPU usage and I/O bandwidth"*.
- **`Standard`** é o mesmo que não pôr a chave.
- **`Background`** é para trabalho que a pessoa não pediu, com limites maiores.
- **`Adaptive`** alterna entre `Background` e `Interactive` conforme a atividade por XPC. A Ponte fala HTTP, não XPC, e não se beneficia.
- **`Interactive`** roda *"with the same resource limitations as apps, that is to say, none"*. A página pede que só se use quando a resposta de um app depende disso.

A Ponte responde à extensão: a pessoa clica e espera um Cartão. Se o limite leve de CPU do padrão atrasa a resposta de forma que se note, é **não provado**. É uma pergunta de medição para a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), que pode comparar sem a chave e com `Interactive`.

## O sono

Nenhuma fonte lida diz que um agente impede o Mac de dormir, nem que deveria. A opção que o próprio Anki escolheu, `userInitiatedAllowingIdleSystemSleep`, deixa o sistema dormir. Com o Mac dormindo, nada roda, nem a Ponte nem o navegador. A Ponte não precisa de nenhuma "assertion" para o trabalho dela, e uma "assertion" que impedisse o sono custaria bateria.

## O que a pessoa vê

Nada. Nem o App Nap nem o `ProcessType` mostram aviso. O custo é zero, e o risco é de atraso, não de aviso.
