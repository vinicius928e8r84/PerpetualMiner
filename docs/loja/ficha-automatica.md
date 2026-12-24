# A ficha da Chrome Web Store é sincronizada por um comando, só quando ela muda

A ficha da loja (a descrição, as imagens, as justificativas de permissão e a política de privacidade) é a que está neste repositório. Quando um desses arquivos muda na `main`, quem publica roda um comando na VPS:

```
git pull --ff-only && node --env-file="$HOME/.config/pm-ficha-loja.env" scripts/ficha-da-loja/sincronizar.js
```

**Regra do dono (24/12/2026):** o robô não entra no painel de tempos em tempos. Ele só entra quando uma versão ou mudança nossa pede alteração na ficha. Por isso não há timer, cron nem workflow que o chame, e o próprio comando confere isso antes de abrir o navegador:

- a ficha do clone não é a de `origin/main` (o comando busca a `main` antes de comparar): diz quais arquivos diferem e para, para um clone velho ou editado não pôr texto velho na loja;
- a ficha do repositório é a mesma da última sincronização (registro local): termina sem abrir o navegador e sem tocar no Google;
- a ficha mudou, não há registro ou ficou uma pendência de envio: entra **uma vez**, sem laço e sem nova tentativa automática;
- o perfil não está logado: diz isso e para.

A API da loja não alcança a ficha (inventário em `docs/publicacao.md`), e o login do Google num runner do GitHub é bloqueado; por isso é a VPS, e não um workflow.

**A ficha em revisão segura o envio diário do pacote.** Enviar a ficha põe o item em revisão na loja, e o workflow que envia o pacote não envia por cima de uma revisão em andamento: ele espera ela acabar ([publicacao.md](publicacao.md)). Se uma versão nova está para sair, publique-a antes de rodar o comando.

**O comando nunca rodou no painel real.** Os testes o provam só contra um painel falso. Faltam o login único, o `--inspecionar` e o `--ensaio` (abaixo).

## De onde vem cada campo

| Campo do painel | Fonte no repositório | O script escreve? |
|---|---|---|
| Descrição | `docs/loja/descricao.txt` | Sim |
| Finalidade única, política de privacidade (endereço) | `docs/loja/ficha.json` | Sim |
| Justificativa de cada permissão | tabela de `docs/loja/permissoes.md` (uma linha por permissão do `manifest.json`) | Sim |
| Justificativa dos hosts ("Host permission use") | bloco `Campo "Host permission use"` de `docs/loja/permissoes.md` | Sim |
| Ícone, 5 capturas de tela, imagem promocional pequena e grande | `docs/loja/*.png` (nomes e tamanhos em `e2e/loja/imagens.js`; como refazer: `docs/loja/LEIA-ME.md`) | Sim, quando o conteúdo do arquivo muda (o script guarda a impressão SHA-256 de cada imagem que enviou) |
| Resumo | `description` do `manifest.json` | **Não**: a loja lê o resumo do pacote, então ele só muda quando uma versão nova da extensão é publicada e aprovada |
| Práticas de privacidade (tipos de dado, certificações), categoria, idioma, nome, site e suporte | `docs/loja/praticas-de-privacidade.md` (texto de apoio) | **Não**: continuam à mão no painel |

O texto é comparado sem contar quebra de linha nem espaço repetido.

## O que o script faz

`node --env-file="$HOME/.config/pm-ficha-loja.env" scripts/ficha-da-loja/sincronizar.js [--ensaio | --entrar | --inspecionar | --semear-imagens | --encerrar-pendencia]`

Só uma opção por vez. Opção desconhecida, ou mais de uma, para o comando antes de qualquer coisa.

1. Lê as variáveis de ambiente (abaixo), busca a `main` e confere que os arquivos da ficha são os de `origin/main`. Nunca lê senha nem cookie: usa o perfil como um navegador comum usa.
2. Calcula a impressão (SHA-256) do que ele escreve na ficha: os textos, as justificativas e as imagens. Se é a do registro local e não há envio pendente, termina aqui, sem abrir o navegador.
3. Abre `https://chrome.google.com/webstore/devconsole/<editor>/<id>/edit`. Se o Google mandar para a tela de login, para com a mensagem "o perfil do navegador não está logado" (nada é salvo).
4. Lê cada campo do painel e compara com o repositório; as imagens são comparadas com as impressões do registro local.
5. Sem diferença: lê a situação na aba Status do painel. Em revisão, ou publicada sem rascunho: guarda no registro que esta ficha está sincronizada e termina. Rascunho não enviado que foi o comando que salvou: envia (passo 6, só o envio). Rascunho que o comando não salvou, ou situação que ele não reconhece: não envia nem conta a ficha como sincronizada; diz isso e para.
6. Com diferença: preenche, troca as imagens que mudaram (as capturas antigas saem e as cinco do repositório entram, na ordem), grava no registro "envio pendente", clica em "Save draft" e só continua se o painel confirmar o rascunho; então "Submit for review" e só registra a ficha como sincronizada se o painel a mostrar em revisão.
7. Se o painel não deixa enviar (uma revisão já em andamento, por exemplo), o rascunho fica salvo, o registro guarda "envio pendente" e o script termina. Nada é tentado de novo sozinho: quando a revisão acabar, rode o comando outra vez, e ele só faz o envio.

**Pendência que o comando não consegue resolver** (`--encerrar-pendencia`): se a aba Status não diz o bastante, por exemplo porque já havia uma revisão antes do rascunho, o comando para e oferece esta opção. Confira no painel da loja que a ficha foi enviada ou publicada e rode com ela: o registro passa a contar aquela ficha como sincronizada, sem abrir o navegador.

**Registro ilegível:** o comando para e diz o arquivo. Só a falta do arquivo conta como primeira execução.

O `--ensaio` segue a mesma regra do passo 2. O `--entrar` e o `--inspecionar` abrem o navegador sempre: são o preparo feito por uma pessoa.

**Ensaio** (`--ensaio`): faz os passos 1 a 4, preenche o formulário, tira um print de cada aba (`listagem.png`, `privacidade.png` na pasta de evidências, que só o dono lê) e **para antes de salvar**. A barra da conta fica fora do print, e todo e-mail da página é coberto. Nem as imagens são enviadas no ensaio.

## Variáveis de ambiente

Os caminhos são por extenso (o `~` não é expandido nesse arquivo) e fora do repositório; senão o comando para.

| Variável | Para quê |
|---|---|
| `PM_LOJA_PERFIL` (obrigatória) | Pasta do perfil persistente do Chromium, já logado. Fica fora do repositório (nunca commite) e com permissão só do dono (`chmod 700`) |
| `PM_LOJA_EDITOR` (obrigatória) | Identificador do editor na URL do painel (o trecho depois de `/devconsole/`) |
| `PM_LOJA_ID` | Id da extensão; o padrão é `ohpoogiccjmdgilgegholdidgfhjkadf` |
| `PM_LOJA_ESTADO` | Registro local (impressão da última ficha sincronizada, impressão das imagens enviadas e "envio pendente"); o padrão fica ao lado do perfil |
| `PM_LOJA_EVIDENCIAS` | Pasta dos prints do ensaio; o padrão fica ao lado do perfil. Se já existir, tem de ser só do dono (`chmod 700`) |

## Preparar a VPS (uma vez)

1. Um clone da `main` (por exemplo `/srv/pm/main`, o mesmo do cron da landing) e as dependências do Playwright: `cd /srv/pm/main/e2e && npm ci && npx playwright install chromium` (na VPS sem tela, `npx playwright install-deps chromium` uma vez, como administrador).
2. O arquivo `~/.config/pm-ficha-loja.env` (`chmod 600`), sem segredo nenhum dentro e com os caminhos por extenso:
   ```
   PM_LOJA_PERFIL=/srv/pm/loja-perfil
   PM_LOJA_EDITOR=<o identificador do editor>
   ```

## O login único no perfil (quem faz é o dono, uma vez)

A senha é digitada pela pessoa, na janela do navegador, e só ali. O script nunca vê senha nem cookie. Com a VPS preparada, leva uns 5 minutos.

1. Entre na VPS com uma tela: `ssh -X usuario@vps` (ou um VNC).
2. Abra o navegador do perfil: `cd /srv/pm/main && node --env-file="$HOME/.config/pm-ficha-loja.env" scripts/ficha-da-loja/sincronizar.js --entrar`.
3. Na janela, entre com a conta do Google que é dona da loja (inclusive a verificação em duas etapas) até aparecer o painel da loja com o PerpetualMiner. Feche a janela.

## Antes da primeira sincronização de verdade

Os rótulos dos campos que o script procura (`ABAS`, `STATUS`, `TEXTOS`, `IMAGENS` e `BOTOES` em `scripts/ficha-da-loja/painel.js`) seguem os textos do painel em inglês: o menu, os campos da aba Privacy, os botões, o diálogo de envio e o status foram conferidos em telas do painel de dezembro de 2026; os rótulos da aba Store listing (a descrição e as imagens) e a aba Status de um item sem rascunho ainda não. Depois do login, com o mesmo comando:

1. `--inspecionar` lista os campos, botões e abas que o painel mostra e a situação lida na aba Status, sem a barra da conta e sem e-mail; ajuste os rótulos que não casarem.
2. `--ensaio` preenche e tira os prints, sem salvar: abra `listagem.png` e `privacidade.png` e veja que são os textos do repositório nos campos certos.
3. Na primeira execução as imagens vão todas (o registro está vazio). Se o dono já sabe que as imagens do painel são as do repositório, `--semear-imagens` registra isso antes e elas não são reenviadas.

Se o Google deslogar o perfil (acontece depois de semanas, troca de senha ou desconfiança de acesso), o comando diz "o perfil do navegador não está logado" e para: refaça o login único e rode o comando de novo.

## O check

O check nunca entra no painel: só lê a página pública e, quando ela difere, diz o comando a rodar. O item **Ficha da Chrome Web Store** de `Publicação em dia` lê a página **pública** (`chromewebstore.google.com/detail/<id>?hl=pt-BR`, sem login) e compara com o repositório: a descrição, o resumo, o endereço da política de privacidade, o número de capturas e a presença do ícone e das duas imagens promocionais. A página pública não mostra as justificativas de permissão nem a finalidade única, e as imagens só são contadas, não comparadas: o que o script escreve e o check não vê fica no registro local do script. Se a página não puder ser lida (rede, resposta de erro, o Google mudou a página), o item diz "não deu para conferir", e não "em dia". O relógio do atraso conta do commit da `main` que mudou o campo; o resumo avisa que só muda com uma versão nova do pacote.

## Riscos aceitos

- Automatizar o painel é automatizar uma tela que o Google pode mudar sem aviso: o script falha alto (diz o campo que não achou, não salva nada), e o check acusa a diferença.
- O Google pode pedir de novo o login ou desconfiar de um navegador automatizado; então o único conserto é refazer o login único.
- Cada envio da ficha vira uma revisão da loja. Uma revisão em andamento (da ficha ou de uma versão do pacote) pode travar o botão de enviar; o rascunho fica salvo até alguém rodar o comando de novo.
- O registro local não vê o que alguém mudou à mão no painel nem uma revisão recusada: nesses casos o comando diz que a ficha não mudou, e a correção é no painel.
- Os termos da Chrome Web Store (item 4.4.2) só permitem o acesso pela interface que o Google oferece e não dizem se um navegador automatizado nela vale. O risco recai sobre a conta que publica; entrar só quando a ficha muda o reduz, sem o eliminar.
