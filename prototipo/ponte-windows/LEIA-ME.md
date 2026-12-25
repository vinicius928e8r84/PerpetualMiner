# Prova real de uma Ponte mínima no PC Windows do dono

Protótipo do ticket [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133). Não é código de produção.

**Ainda não rodou no Windows.** O roteiro foi testado no PowerShell 7 do Linux, com as partes do Windows simuladas (o atalho, a assinatura, o Defender) e um Python portátil do Linux no lugar do `pythonw.exe`. O pacote do Windows foi baixado e o sha256 dele confere. Falta provar no PC: o Windows PowerShell 5.1, o atalho de verdade e o `pythonw.exe`.

## O que ele faz no PC

- Copia o Python do python.org e a Ponte de brinquedo para `%LOCALAPPDATA%\PerpetualMiner Prova 1133`.
- Põe o atalho `PerpetualMiner Prova 1133` na pasta Inicializar, que sobe sozinho a cada entrada na sessão até o `desfazer`.
- Escuta só em `127.0.0.1:18733`. Nunca a 8766, nunca o Anki, sem administrador.

Só rode depois de o chief combinar a hora com o dono.

## O roteiro

Um comando só, da raiz deste worktree, na VPS. Ele instala, mede, espera o dono, confere, tira tudo e escreve o resultado:

```bash
bash prototipo/prova.sh windows             # a prova inteira
bash prototipo/prova.sh windows rapida      # sem o dono: instala, confere e tira logo
bash prototipo/prova.sh windows desfazer    # só tira; pode ser repetido
```

Vai por SSH para `windows-pc` (outro apelido em `PM_PC_SSH`). Depois de "INSTALADA", o dono fotografa a lista **Configurações > Aplicativos > Inicialização**, sai da sessão e entra, e diz se alguma janela piscou. No fim, olha se a linha da prova sumiu da lista.

Por SSH não há tela: a linha "janela aberta" não vale, e a Ponte só volta quando o dono entra na sessão. O Windows não a religa se ela cair.

Ele compara o Anki antes e depois: nome, tamanho e data dos arquivos (sem abrir nenhum), o programa e quem usa a porta 8766. Só `ANKI INTOCADO` vale como prova, e por isso o Anki fica fechado. Se o dono não vier em 2 horas, a prova sai sozinha. Se a máquina sumir e o desfazer não conseguir, ele avisa que ela continua instalada; mesmo assim, ela deixa de subir 24 horas depois da instalação.

## O que o resultado decide

- **Sobe e fica de pé** depois de sair e entrar: a instalação pelo complemento serve no Windows.
- **O nome na lista** diz se a pessoa vê "PerpetualMiner" ou "Python".
- **Um bloqueio ou aviso** volta para o dono, na decisão sobre a instalação sem atrito.
