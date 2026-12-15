# 3. Via 3: um lançamento no GitHub

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## O que o GitHub já tem hoje

Lido em 2026-12-15:

- **Os lançamentos de hoje são só da extensão.** O repo é público. O último lançamento é `extensao/v5.0.9`, de 2026-12-15T03:52:25Z, criado pelo `publicar-na-loja.yml`. Esse fluxo roda depois do "Commit verde" na `main` e todo dia às 08:30 UTC (`.github/workflows/publicar-na-loja.yml:3-9`).
- **O arquivo do lançamento.** O único arquivo é `perpetualminer-5.0.9.zip`, com 642.748 bytes. Ele traz `conexao/perpetualminer.ankiaddon`, com a Conexão 0.4.58.
- **O `sha256` da API confere.** A API dá o campo `digest` de cada arquivo: `sha256:40c6acce…56d6af`. O `sha256sum` do arquivo baixado deu o mesmo valor.
- **Os downloads.** O download por `https://github.com/<repo>/releases/download/<tag>/<arquivo>` redireciona (302) para `release-assets.githubusercontent.com`. O endereço `…/releases/latest/download/<arquivo>` também redireciona, para o lançamento marcado como o último.
- **O limite de pedidos.** O limite da API sem login é **60 pedidos por hora**, contados por IP de origem (docs do GitHub, "Rate limits for the REST API"). A resposta de `/releases/latest` veio com `x-ratelimit-limit: 60` e `cache-control: public, max-age=60, s-maxage=60`.
- **Um só "último" por repo.** O "latest release" é "the most recent non-prerelease, non-draft release, sorted by the created_at attribute" (docs do GitHub, "REST API endpoints for releases"). Se a Ponte tiver lançamentos próprios, a Ponte não pode usar `latest`, porque ele pode ser o da extensão. Ela teria de listar `/releases` e filtrar pelo prefixo da tag, ou a Ponte iria dentro do lançamento da extensão.
- **Os lançamentos de hoje não são imutáveis** (`immutable: false`). Num lançamento imutável, "Release assets cannot be modified or deleted", a tag não se move, e o GitHub cria "a release attestation". A doc do GitHub ensina a conferir essa atestação com o GitHub CLI (`gh release verify` e `gh release verify-asset`). O `gh` não está no computador da pessoa nem no Python do Anki, então a Ponte não a conferiria; o que sobra é a imutabilidade dos arquivos.

## A que tempo chega

- **Uma Ponte velha fica no ar no máximo um intervalo de consulta.** A Ponte sobe com o computador e consulta, por exemplo, ao subir e de 6 em 6 h, como a Conexão faz hoje. O prazo conta a partir do lançamento, com o computador ligado.
- **Cabe com folga no limite.** Quatro consultas por dia por computador ficam bem abaixo dos 60 pedidos por hora, mesmo com vários computadores atrás do mesmo IP.
- **A Ponte chega antes da extensão.** O lançamento no GitHub não passa pela revisão da Chrome Web Store, e a extensão passa ("For most extensions, review is completed within a few days, but it can take up to a few weeks", docs da Chrome Web Store, "Review process"). A Ponte nova vai conversar com a extensão anterior por dias, então tem de aceitar a extensão anterior. Isso é assunto de [#1128 (as versões casadas)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1128).

## O que o `sha256` prova, e o que não prova

O `digest` é calculado pelo GitHub sobre o arquivo que alguém subiu.

- **O que ele prova:** que o arquivo chegou inteiro, sem truncar nem corromper.
- **O que ele não prova:** quem subiu. Quem tem uma credencial com permissão de escrever no repo cria o lançamento, e o `digest` sai certo para o arquivo dele.
- **No experimento:** um pacote alterado, com o `sha256` calculado sobre ele mesmo, passou na conferência do `sha256` e só caiu na da assinatura (Experimento 3, caso 4, no [apêndice](apendice-os-experimentos.md)).
- **A comparação com hoje:** só com o `sha256`, a via 3 fica no nível de hoje. Hoje, quem tem a senha do AnkiWeb que o CI usa (`ANKIWEB_USUARIO` e `ANKIWEB_SENHA`, `.github/workflows/publicar-no-ankiweb.yml:59-60`) publica uma Conexão para todos.
- **A diferença:** a Ponte é um processo que roda sempre, e não só quando o Anki abre. A [parte 5](5-conferir-o-que-chegou.md) mostra como uma assinatura nossa sobe esse nível.

## O que a via 3 pede

- **De segurança:**
  - HTTPS só para `api.github.com`, `github.com` e `release-assets.githubusercontent.com`;
  - conferir o `digest`;
  - de preferência, conferir uma assinatura nossa ([parte 5](5-conferir-o-que-chegou.md));
  - ligar os lançamentos imutáveis no repo.
- **De código:**
  - **no CI:** um passo que empacota a Ponte de forma reproduzível, como o `.ankiaddon` da [ADR 0056](../../adr/0056-the-add-on-package-is-reproducible-and-its-version-is-given-at-the-merge.md), assina o pacote e cria o lançamento a partir de um commit verde ([ADR 0017](../../adr/0017-o-que-vai-para-a-loja-sai-de-um-commit-verde.md));
  - **na Ponte:** a consulta periódica com `urllib`, o download com limite de tamanho, a conferência e a [troca](6-trocar-os-arquivos-e-voltar.md);
  - **também na Ponte:** uma rota "atualizar agora", como o `POST /atualizacao/agora` de hoje (`lib/pedido-ao-anki.js:163`).
- **O que mais pesa:**
  - a Ponte passa a baixar e rodar código da internet sozinha, em todos os computadores;
  - o pedido periódico mostra ao GitHub o IP de cada computador com a Ponte;
  - se o Defender ou o Gatekeeper olham com desconfiança um processo que baixa `.py` e os roda, isso está **não provado**. Os avisos do sistema são assunto de [#1121](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121).
