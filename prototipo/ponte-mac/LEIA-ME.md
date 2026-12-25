# Prova real de uma Ponte mínima no Mac do dono

Protótipo do ticket [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132). Não é código de produção.

**Ainda não rodou no Mac.** O roteiro foi testado no Linux com o Python portátil de verdade (a versão Linux) e com o `launchctl` e as outras ferramentas da Apple simulados. Os dois pacotes do Mac foram baixados e o sha256 deles confere.

## O que ele faz no Mac

- Copia um Python próprio e a Ponte de brinquedo para `~/Library/Application Support/PerpetualMiner Prova 1132`.
- Registra o LaunchAgent `com.perpetualminer.prova-1132`, que sobe sozinho a cada entrada na sessão até o `desfazer`.
- Escuta só em `127.0.0.1:18732`. Nunca a 8766, nunca o Anki, nunca `sudo`.

**Aparece um aviso do macOS na tela do dono** no passo 1. Por isso, só rode depois de o chief combinar a hora com ele.

## O roteiro

Um comando só, da raiz deste worktree, na VPS. Ele instala, mede, espera o dono, confere, tira tudo e escreve o resultado:

```bash
bash prototipo/prova.sh mac             # a prova inteira
bash prototipo/prova.sh mac rapida      # sem o dono: instala, confere e tira logo
bash prototipo/prova.sh mac desfazer    # só tira; pode ser repetido
```

Depois de "INSTALADA", o dono fotografa o aviso e a lista **Ajustes > Geral > Itens de Início e Extensões**, sai da sessão e entra, e põe o Mac para dormir por 1 minuto. No fim, olha se a linha da prova sumiu da lista.

Ele compara o Anki antes e depois: nome, tamanho e data dos arquivos (sem abrir nenhum), o programa e quem usa a porta 8766. Só `ANKI INTOCADO` vale como prova, e por isso o Anki fica fechado. Se o dono não vier em 2 horas, a prova sai sozinha. Se a máquina sumir e o desfazer não conseguir, ele avisa que ela continua instalada; mesmo assim, ela deixa de subir 24 horas depois da instalação.

## O que o resultado decide

- **Sobe e fica de pé** depois de sair da sessão e do sono: a instalação pelo complemento serve no Mac.
- **O nome na lista** decide se o Python renomeado basta, sem pagar assinatura da Apple.
- **Um aviso que assusta ou bloqueia** volta para o dono, na decisão sobre a instalação sem atrito.
