# A página da Conexão com o Anki no AnkiWeb

`pagina.html` é o corpo da página e `campos.json` guarda título, página de suporte, tags e licença: o workflow escreve esses textos no formulário de upload (<https://ankiweb.net/shared/addons/>) a cada envio, e o check **Publicação em dia** compara a página pública com eles. O que vale é o repositório: mudou o texto aqui, o próximo envio muda a página; mudou à mão no AnkiWeb, o envio desfaz. Campo a campo:

| Campo | Valor |
|---|---|
| Título | `PerpetualMiner · Sentence cards / Cartões de frases` |
| Description | o conteúdo de `pagina.html` |
| Support Page | `https://github.com/vinicius928e8r84/perpetualminer-suporte/blob/main/README.md` (confira que abre sem login antes de a página ir ao ar) |
| Tags | `english`, `russian`, `mining` |
| Versions | de 2.1.50 a 26.09; Tested Up To: 26.09 |
| License | AGPL-3.0 |
| Fotos | o Cartão iniciante, o Cartão de russo e o painel, tiradas do Anki e do painel reais, com frases de exemplo |
| Arquivo | `conexao/perpetualminer.ankiaddon`, de um commit verde |

## O envio é automático

Ninguém sobe o arquivo à mão: o workflow **Publicar no AnkiWeb** (`.github/workflows/publicar-no-ankiweb.yml`) faz o que a tabela acima descreve, sozinho. Ele roda quando o workflow Commit verde termina na `main`, todo dia às 04:30 de Fortaleza (07:30 UTC) e sob demanda (Actions › Publicar no AnkiWeb › Run workflow). A decisão é uma só: **a versão (`VERSAO`) do commit verde na ponta da `main` é maior que a que o download público do AnkiWeb serve para o complemento 1108882947?** Se não, ele só registra o motivo no resumo da execução.

Quando é maior, ele:

1. empacota com `python3 complemento/empacotar.py dist/perpetualminer.ankiaddon`, que só roda num commit verde (ADR 0017 e 0056);
2. entra no AnkiWeb pelo Playwright com os segredos `ANKIWEB_USUARIO` e `ANKIWEB_SENHA` (nunca em arquivo, em log nem no print: o workflow os mascara);
3. abre `https://ankiweb.net/shared/upload?id=1108882947`, anexa o arquivo e **escreve sempre** título, Description, Support Page, Tags e License com os textos do repositório (`campos.json` e `pagina.html`), mesmo que a página já tenha outro valor; o que a página não oferece, ele não toca. Quando a versão é a mesma que o AnkiWeb serve mas o texto da página pública difere do repositório, o workflow reenvia só por isso (e espera a página mostrar o texto novo);
4. guarda o print do formulário de envio (só o formulário, com a senha mascarada, sem a barra da conta) como artefato `ankiweb-tela-de-envio`, por 3 dias: o repositório é público, então confira o primeiro print antes de seguir; clica no botão exatamente `Save` e espera a resposta 200 do `POST /svc/shared/upload-addon` (o AnkiWeb envia por fetch, sem carregar documento novo) e a página ir para `/shared/info/1108882947`; sem a resposta, com outro status ou sem a mudança de página, o workflow falha. Depois do Save guarda um segundo print, `tela-de-envio-depois.png`, no mesmo artefato;
5. confere na página pública (o download que o AnkiWeb serve) que a versão nova está no ar, esperando até 5 minutos;
6. só então roda `python3 complemento/empacotar.py --mod-do-ankiweb dist/ankiweb/perpetualminer-do-ankiweb.ankiaddon` e guarda o arquivo que o AnkiWeb serve, com o `mod` que ele deu à página (ADR 0018), como artefato `ankiweb-arquivo-com-o-mod`, por 7 dias.

O workflow não abre PR nem commita na `main`: o Actions deste repositório não abre PR, e uma PR aberta com o `GITHUB_TOKEN` não dispara os checks. O arquivo com o `mod` fica no artefato; levá-lo ao `conexao/perpetualminer.ankiaddon` é uma decisão à parte (numa PR comum, depois de baixar o artefato ou de rodar `python3 complemento/empacotar.py --mod-do-ankiweb conexao/perpetualminer.ankiaddon`), e o arquivo versionado segue com o `mod` do próprio empacotamento até lá. **Se o passo 6 falhar depois do envio, a execução seguinte se recupera sozinha**: o AnkiWeb já serve a versão da `main`, então ela não reenvia nada, não pede segredo e refaz o artefato (`--mod-do-ankiweb`) em todo dia em que as duas versões são iguais.

### Os segredos ficam no Environment `publicacao`, não no repositório

`ANKIWEB_USUARIO` (o e-mail da conta dona do complemento) e `ANKIWEB_SENHA` vão em Settings › Environments › `publicacao` › Environment secrets, junto com `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` do servidor de relatos. O Environment tem "Deployment branches: main": um workflow numa outra branch (inclusive o Run workflow escolhido numa branch) não recebe os segredos. Os dois jobs que publicam (`publicar-no-ankiweb.yml` e `publicar-o-relato.yml`) declaram `environment: publicacao`; o Environment também pode pedir a aprovação do dono antes de cada execução. Sem os segredos, e com versão nova esperando, o workflow falha dizendo quais faltam.

A opção **Ensaio** do Run workflow entra no AnkiWeb, anexa o arquivo e para antes de enviar, guardando o print: é como se confere, sem publicar, que os campos e o login ainda são os que o script espera. Na primeira execução com versão nova, só o envio de verdade prova que o botão `Save` e a resposta do `upload-addon` batem com a página (os testes usam uma página falsa; o Save real só foi provado à mão); se não baterem, o workflow falha e o print do formulário fica guardado para ver o que mudou.

O check **Publicação em dia** (todo dia às 05:45 de Fortaleza e depois de cada workflow de publicação; ele fecha a issue sozinho quando tudo volta ao dia, e a issue traz o que está atrás, desde quando, o run que falhou e o comando para refazer; `docs/publicacao.md`) abre a issue `Publicação atrasada` se a `main` tem versão que o AnkiWeb ainda não serve há mais de 24 horas, contadas da **primeira** versão que ele não tem (o mesmo vale para o servidor de relatos e a extensão).

O porquê e o resto da decisão estão no ADR 0018 (`docs/adr/0018-ankiweb-com-atualizacao-automatica-ligada.md`).
