# A página da Conexão com o Anki no AnkiWeb

`pagina.html` é o corpo da página, pronto para colar. O resto é o formulário de upload em <https://ankiweb.net/shared/addons/>, campo a campo:

| Campo | Valor |
|---|---|
| Título | `PerpetualMiner · Cartões de frases com IA` |
| Description | o conteúdo de `pagina.html` |
| Support Page | `https://github.com/vinicius928e8r84/PerpetualMiner/issues` (confira que abre sem login antes de a página ir ao ar) |
| Tags | `english`, `russian`, `mining` |
| Versions | de 2.1.50 a 26.09; Tested Up To: 26.09 |
| License | AGPL-3.0 |
| Fotos | o Cartão iniciante, o Cartão de russo e o painel, tiradas do Anki e do painel reais, com frases de exemplo |
| Arquivo | `conexao/perpetualminer.ankiaddon`, de um commit verde |

## O envio é automático

Ninguém sobe o arquivo à mão: o workflow **Publicar no AnkiWeb** (`.github/workflows/publicar-no-ankiweb.yml`) faz o que a tabela acima descreve, sozinho. Ele roda quando o workflow Commit verde termina na `main`, todo dia às 05:35 de Fortaleza (08:35 UTC) e sob demanda (Actions › Publicar no AnkiWeb › Run workflow). A decisão é uma só: **a versão (`VERSAO`) do commit verde na ponta da `main` é maior que a que o download público do AnkiWeb serve para o complemento 1108882947?** Se não, ele só registra o motivo no resumo da execução.

Quando é maior, ele:

1. empacota com `python3 complemento/empacotar.py dist/perpetualminer.ankiaddon`, que só roda num commit verde (ADR 0017 e 0056);
2. entra no AnkiWeb pelo Playwright com os segredos `ANKIWEB_USUARIO` e `ANKIWEB_SENHA` (nunca em arquivo, em log nem no print: o workflow os mascara);
3. abre `https://ankiweb.net/shared/upload?id=1108882947`, anexa o arquivo e **deixa os campos da tabela acima como a página já os tem**: só preenche um campo (título, Description, Support Page, Tags, License) se ele estiver vazio, com o valor da tabela e o `pagina.html`; o que a página não oferece, ele não toca;
4. guarda o print do formulário de envio (só o formulário, sem a barra da conta nem o login) como artefato `ankiweb-tela-de-envio`;
5. confere na página pública (o download que o AnkiWeb serve) que a versão nova está no ar, esperando até 5 minutos;
6. só então roda `python3 complemento/empacotar.py --mod-do-ankiweb conexao/perpetualminer.ankiaddon` (o `mod` que o AnkiWeb deu à página, ADR 0018) e abre a PR `Conexão X.Y.Z: arquivo com o mod do AnkiWeb`, sem commitar na `main`.

Os segredos, em Settings › Secrets and variables › Actions: `ANKIWEB_USUARIO` (o e-mail da conta dona do complemento) e `ANKIWEB_SENHA`. Sem eles, e com versão nova esperando, o workflow falha dizendo quais faltam. A opção **Ensaio** do Run workflow entra no AnkiWeb, anexa o arquivo e para antes de enviar, guardando o print: é como se confere, sem publicar, que os campos e o login ainda são os que o script espera. Na primeira execução com versão nova, só o envio de verdade prova que o botão de envio e o aviso de recusa do AnkiWeb batem com a página; se não baterem, o workflow falha e o print do formulário fica guardado para ver o que mudou.

O check diário **Publicação em dia** (05:45 de Fortaleza) abre a issue `Publicação atrasada` se a versão da `main` passou de 24 horas sem chegar ao AnkiWeb (e o mesmo para o servidor de relatos e a extensão).

O porquê e o resto da decisão estão no ADR 0018 (`docs/adr/0018-ankiweb-com-atualizacao-automatica-ligada.md`).
