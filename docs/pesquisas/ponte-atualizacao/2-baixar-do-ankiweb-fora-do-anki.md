# 2. Via 2: baixar o `.ankiaddon` do AnkiWeb fora do Anki

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

## Os termos

Os termos do AnkiWeb (https://ankiweb.net/account/terms, lidos em 2026-12-15) têm uma seção "Access to the Service". Ela diz:

> You may access AnkiWeb directly through your browser, and through the synchronization functionality incorporated into the approved clients (Anki, AnkiMobile, AnkiDroid, and AnkiUniversal).
> Because other clients can cause problems, AnkiWeb does not currently allow access from browser extensions or other third-party clients. Instead, please use AnkiConnect […]

A seção de complementos diz "you may download add-ons that others have shared". Ela não diz por qual programa, e a seção de acesso diz quais são os aprovados.

- **A Ponte seria um cliente de terceiros do AnkiWeb.** Ela é um processo nosso, fora do Anki, mesmo rodando com o Python do Anki. Ela teria de pedir `/svc/desktop/check-for-update` ou `/shared/download/<id>`. A leitura simples dos termos não deixa.
- **Hoje a Conexão fala com o AnkiWeb de outro jeito.** Ela roda dentro do Anki e pede ao próprio Anki (as funções de `aqt.addons`). Foi a leitura da [ADR 0018](../../adr/0018-ankiweb-com-atualizacao-automatica-ligada.md): "what the terms ban is third-party clients".
- **Isto é leitura de texto, não parecer jurídico.** Só a Ankitects responde com certeza.

## Como seria, e por que é frágil

Mesmo sem os termos, a via seria frágil.

- **O download depende da versão do Anki.** O Anki baixa de `https://ankiweb.net/shared/download/{id}?v=2.1&p={_current_version}` (`download_addon`, `qt/aqt/addons.py:1112-1115`, Anki 26.11). A Ponte teria de inventar um `p=`, que é a versão do Anki.
  - Sem a consulta, o AnkiWeb respondeu **404** a um `HEAD /shared/download/1108882947` (2026-12-15).
  - Com `?v=2.1&p=250900`, respondeu **303** para `/svc/shared/download-addon/1108882947?t=…&minpt=50&maxpt=260900&bidx=0`.
  - O repo já carrega essa consulta como uma constante (`complemento/empacotar.py:91`).
- **Não há como conferir o arquivo.** O AnkiWeb não expõe hash nem assinatura: nem na página do complemento, nem nos cabeçalhos do redirecionamento. O Anki também não confere nada além de o arquivo ser um zip com um `manifest.json` válido (`install` e `readManifestFile`, `qt/aqt/addons.py:431-472`). A única garantia é o HTTPS até `ankiweb.net`.
- **O arquivo do AnkiWeb só existe depois do upload.** O AnkiWeb serve um arquivo com o `manifest.json` diferente do que o CI sobe: o `mod` passa a ser o horário que o AnkiWeb dá à página ([ADR 0056](../../adr/0056-the-add-on-package-is-reproducible-and-its-version-is-given-at-the-merge.md)). O repo consegue reproduzir esse arquivo (`--mod-do-ankiweb`). Mas um `sha256` dele só pode ser publicado depois do upload, e em outro lugar que não o AnkiWeb.

## O que a via 2 pediria

- **De segurança:** um `sha256` (ou uma assinatura) do arquivo que o AnkiWeb serve, publicado depois do upload em outro lugar, que é o GitHub da via 3. Ou seja, a via 2 não se sustenta sozinha.
- **De código:** imitar o pedido do Anki (`v=` e `p=`), seguir o redirecionamento e conferir o arquivo.
- **Veredito: fora**, pelos termos. Ela também depende de uma consulta interna do Anki que pode mudar sem aviso.
