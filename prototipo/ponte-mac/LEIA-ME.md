# Prova real de uma Ponte mínima no Mac do dono

Protótipo do ticket [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132). Não é código de produção.

**Ainda não rodou no Mac.** O roteiro foi testado no Linux com o Python portátil de verdade (a versão Linux) e com o `launchctl` e as outras ferramentas da Apple simulados. Os dois pacotes do Mac foram baixados e o sha256 deles confere.

## O que ele faz no Mac

- Copia um Python próprio e a Ponte de brinquedo para `~/Library/Application Support/PerpetualMiner Prova 1132`.
- Registra o LaunchAgent `com.perpetualminer.prova-1132`, que sobe sozinho a cada entrada na sessão até o `desfazer`.
- Escuta só em `127.0.0.1:18732`. Nunca a 8766, nunca o Anki, nunca `sudo`.

**Aparece um aviso do macOS na tela do dono** no passo 1. Por isso, só rode depois de o chief combinar a hora com ele.

## O roteiro

Da raiz do repo, na VPS, sempre pela trava do Mac. Cada passo pede um nome de execução novo:

```bash
N=.agents/skills/verify-perpetualminer/scripts/no-mac.sh
R="--commit prototype/ponte-mac -- bash prototipo/ponte-mac/roteiro.sh"
bash $N ponte-1132-instalar  $R instalar
bash $N ponte-1132-conferir1 $R conferir
bash $N ponte-1132-conferir2 $R conferir
bash $N ponte-1132-desfazer  $R desfazer
```

| Passo | Quem | O que fazer | O que anotar |
|---|---|---|---|
| 0 | dono | fechar o Anki e estar com a sessão aberta | |
| 1 | chief | `instalar` | os dois tempos (subir e religar) |
| 2 | dono | capturar o aviso que apareceu, e a tela **Ajustes > Geral > Itens de Início e Extensões** | o texto do aviso; o nome e o desenvolvedor na lista |
| 3 | dono | sair da sessão e entrar de novo, sem abrir o Anki | se apareceu mais algum aviso |
| 4 | chief | `conferir` | a diferença entre a entrada na sessão e a última linha `subiu` |
| 5 | dono | pôr o Mac para dormir por 5 minutos e acordar | |
| 6 | chief | `conferir` | a linha `acordou`, e se o `pid` é o mesmo de antes |
| 7 | chief | `desfazer`, **sempre**, mesmo se algo falhar | tem de terminar em `SAIU TUDO` |
| 8 | dono | olhar de novo a lista do passo 2 | se a linha da prova sumiu |

As respostas ficam no `remoto.log` de cada execução. Se o Mac não responder no passo 7, a prova continua instalada: repita com um nome novo até sair.

## O que o resultado decide

- **Sobe e fica de pé** depois de sair da sessão e do sono: a instalação pelo complemento serve no Mac.
- **O nome na lista** decide se o Python renomeado basta, sem pagar assinatura da Apple.
- **Um aviso que assusta ou bloqueia** volta para o dono, na decisão sobre a instalação sem atrito.
