# Prova real de uma Ponte mínima no PC Windows do dono

Protótipo do ticket [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133). Não é código de produção.

**Ainda não rodou no Windows.** O roteiro foi testado no PowerShell 7 do Linux, com as partes do Windows simuladas (o atalho, a assinatura, o Defender) e um Python portátil do Linux no lugar do `pythonw.exe`. O pacote do Windows foi baixado e o sha256 dele confere. Falta provar no PC: o Windows PowerShell 5.1, o atalho de verdade e o `pythonw.exe`.

## O que ele faz no PC

- Copia o Python do python.org e a Ponte de brinquedo para `%LOCALAPPDATA%\PerpetualMiner Prova 1133`.
- Põe o atalho `PerpetualMiner Prova 1133` na pasta Inicializar, que sobe sozinho a cada entrada na sessão até o `desfazer`.
- Escuta só em `127.0.0.1:18733`. Nunca a 8766, nunca o Anki, sem administrador.

Só rode depois de o chief combinar a hora com o dono.

## O roteiro

Copie `ponte.py` e `roteiro.ps1` para uma mesma pasta do PC e, no Windows PowerShell comum, nessa pasta:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\roteiro.ps1 instalar
powershell -NoProfile -ExecutionPolicy Bypass -File .\roteiro.ps1 conferir
powershell -NoProfile -ExecutionPolicy Bypass -File .\roteiro.ps1 desfazer
```

| Passo | Quem | O que fazer | O que anotar |
|---|---|---|---|
| 0 | dono | fechar o Anki | |
| 1 | chief | `instalar` | o texto inteiro que ele escreve |
| 2 | chief | esperar 2 minutos olhando a tela; abrir **Configurações > Aplicativos > Inicialização** | captura de qualquer aviso; o nome e o editor que aparecem na lista |
| 3 | dono | sair da sessão e entrar de novo, sem abrir o Anki | se alguma janela piscou ou algum aviso apareceu |
| 4 | chief | `conferir` | a diferença entre a entrada na sessão e a última linha `subiu` |
| 5 | chief | `desfazer`, **sempre**, mesmo se algo falhar | tem de terminar em `SAIU TUDO` |
| 6 | chief | olhar de novo a lista do passo 2 e apagar a pasta copiada | se a linha da prova sumiu |

Se o `instalar` rodar por SSH, ele mede a subida, para a Ponte e deixa só o atalho: ela volta quando o dono entrar na sessão. Nesse caso, a linha "janela aberta" não vale, porque a sessão do SSH não tem tela. Rodar por SSH ainda não foi testado no PC.

Cole a saída dos três comandos no ticket. O Windows não religa a Ponte se ela cair: a pasta Inicializar só age na entrada da sessão.

## O que o resultado decide

- **Sobe e fica de pé** depois de sair e entrar: a instalação pelo complemento serve no Windows.
- **O nome na lista** diz se a pessoa vê "PerpetualMiner" ou "Python".
- **Um bloqueio ou aviso** volta para o dono, na decisão sobre a instalação sem atrito.
