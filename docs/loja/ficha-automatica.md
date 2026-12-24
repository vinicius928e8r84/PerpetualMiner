# A ficha da Chrome Web Store se atualiza sozinha (timer da VPS)

A ficha da loja (a descrição, as imagens, as justificativas de permissão e a política de privacidade) é a que está neste repositório. Um timer na VPS roda `scripts/ficha-da-loja/sincronizar.js` a cada hora: ele abre o painel do desenvolvedor num navegador com um perfil que **já está logado**, compara cada campo com o repositório, preenche só o que difere, salva o rascunho e envia para revisão. Se nada difere, não toca em nada. A API da loja não alcança a ficha (inventário em `docs/publicacao.md`), e o login do Google num runner do GitHub é bloqueado; por isso é a VPS, e não um workflow.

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

`node scripts/ficha-da-loja/sincronizar.js [--ensaio | --entrar | --inspecionar | --semear-imagens]`

1. Lê as variáveis de ambiente (abaixo). Nunca lê senha nem cookie: usa o perfil como um navegador comum usa.
2. Abre `https://chrome.google.com/webstore/devconsole/<editor>/<id>/edit`. Se o Google mandar para a tela de login, para com a mensagem "o perfil do navegador não está logado" (nada é salvo).
3. Lê cada campo do painel e compara com o repositório; as imagens são comparadas com as impressões do arquivo de estado.
4. Sem diferença e sem envio pendente: termina sem salvar nem enviar.
5. Com diferença: preenche, troca as imagens que mudaram (as capturas antigas saem e as cinco do repositório entram, na ordem), clica em "Save draft" e só continua se o painel confirmar o rascunho; então "Submit for review" e só marca como enviado se o painel mostrar a ficha em revisão.
6. Se o painel não deixa enviar (uma revisão já em andamento, por exemplo), o rascunho fica salvo, o estado guarda "envio pendente" e a execução da hora seguinte só tenta o envio.

**Ensaio** (`--ensaio`): faz os passos 1 a 3, preenche o formulário, tira um print de cada aba (`listagem.png`, `privacidade.png` na pasta de evidências) e **para antes de salvar**. Nem as imagens são enviadas no ensaio.

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `PM_LOJA_PERFIL` (obrigatória) | Pasta do perfil persistente do Chromium, já logado. Fica fora do repositório (nunca commite) e com permissão só do dono (`chmod 700`) |
| `PM_LOJA_EDITOR` (obrigatória) | Identificador do editor na URL do painel (o trecho depois de `/devconsole/`) |
| `PM_LOJA_ID` | Id da extensão; o padrão é `ohpoogiccjmdgilgegholdidgfhjkadf` |
| `PM_LOJA_ESTADO` | Arquivo de estado (impressão das imagens enviadas e "envio pendente"); o padrão fica ao lado do perfil |
| `PM_LOJA_EVIDENCIAS` | Pasta dos prints do ensaio; o padrão fica ao lado do perfil |
| `PM_LOJA_REPO` | Só para o timer: o clone da `main` na VPS (por exemplo `/srv/pm/main`, o mesmo do cron da landing) |

## Instalar na VPS

1. Um clone da `main` (por exemplo `/srv/pm/main`) e as dependências do Playwright: `cd /srv/pm/main/e2e && npm ci && npx playwright install chromium` (na VPS sem tela, `npx playwright install-deps chromium` uma vez, como administrador).
2. O arquivo `~/.config/pm-ficha-loja.env` (`chmod 600`), sem segredo nenhum dentro:
   ```
   PM_LOJA_REPO=/srv/pm/main
   PM_LOJA_PERFIL=/srv/pm/loja-perfil
   PM_LOJA_EDITOR=<o identificador do editor>
   ```
3. O login único (a seção seguinte).
4. `sh /srv/pm/main/scripts/ficha-da-loja/instalar-o-timer.sh` copia `ficha-da-loja.service` e `ficha-da-loja.timer` para `~/.config/systemd/user/`, liga o timer (a cada hora, com até 5 minutos de atraso aleatório; `Persistent=true` recupera uma hora perdida com a VPS desligada) e liga o `linger` para ele rodar sem ninguém logado.
5. Conferir: `systemctl --user list-timers ficha-da-loja.timer` e, depois da primeira hora, `journalctl --user -u ficha-da-loja.service -n 50`. Para rodar já: `systemctl --user start ficha-da-loja.service`.

## O login único no perfil (quem faz é o chefe ou o dono, uma vez)

A senha é digitada pela pessoa, na janela do navegador, e só ali. O script nunca vê senha nem cookie.

1. Entre na VPS com uma tela: `ssh -X usuario@vps` (ou um VNC).
2. Carregue o ambiente e abra o navegador do perfil: `set -a; . ~/.config/pm-ficha-loja.env; set +a; node /srv/pm/main/scripts/ficha-da-loja/sincronizar.js --entrar`.
3. Na janela, entre com a conta do Google que é dona da loja (inclusive a verificação em duas etapas) até aparecer o painel da loja com o PerpetualMiner. Feche a janela.
4. **Antes de ligar o timer**, confira o painel real. Os rótulos dos campos que o script procura (`ABAS`, `TEXTOS`, `IMAGENS` e `BOTOES` em `scripts/ficha-da-loja/painel.js`) seguem os textos do painel em inglês: o menu, os campos da aba Privacy, os botões, o diálogo de envio e o status foram conferidos em telas do painel de dezembro de 2026; os rótulos da aba Store listing (a descrição e as imagens) ainda não. Os testes provam o script contra um painel falso, não contra o do Google:
   - `node scripts/ficha-da-loja/sincronizar.js --inspecionar` lista os campos, botões e abas que o painel mostra; ajuste os rótulos que não casarem;
   - `node scripts/ficha-da-loja/sincronizar.js --ensaio` preenche e tira os prints, sem salvar: abra `listagem.png` e `privacidade.png` e veja que são os textos do repositório nos campos certos.
5. Só então rode `node scripts/ficha-da-loja/sincronizar.js` uma vez à mão e depois instale o timer. Na primeira execução as imagens vão todas (o estado está vazio); se o dono já sabe que as imagens do painel são as do repositório, `--semear-imagens` registra isso antes e elas não são reenviadas.

Se o Google deslogar o perfil (acontece depois de semanas, troca de senha ou desconfiança de acesso), o timer falha com "o perfil do navegador não está logado", o check **Publicação em dia** acusa a diferença depois de 24 horas, e basta refazer o passo 2 e 3.

## O check

O item **Ficha da Chrome Web Store** de `Publicação em dia` lê a página **pública** (`chromewebstore.google.com/detail/<id>?hl=pt-BR`, sem login) e compara com o repositório: a descrição, o resumo, o endereço da política de privacidade, o número de capturas e a presença do ícone e das duas imagens promocionais. A página pública não mostra as justificativas de permissão nem a finalidade única, e as imagens só são contadas, não comparadas: o que o script escreve e o check não vê fica registrado no estado do script. Se a página não puder ser lida (rede, resposta de erro, o Google mudou a página), o item diz "não deu para conferir", e não "em dia". O relógio do atraso conta do commit da `main` que mudou o campo; o resumo avisa que só muda com uma versão nova do pacote.

## Riscos aceitos

- Automatizar o painel é automatizar uma tela que o Google pode mudar sem aviso: o script falha alto (diz o campo que não achou, não salva nada), e o check acusa a diferença.
- O Google pode pedir de novo o login ou desconfiar de um navegador automatizado; então o único conserto é refazer o login único.
- Cada envio da ficha vira uma revisão da loja. Uma revisão em andamento (da ficha ou de uma versão do pacote) pode travar o botão de enviar; o script tenta de novo na hora seguinte.
