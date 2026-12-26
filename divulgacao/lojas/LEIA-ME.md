# Textos das lojas

Textos novos para a página do PerpetualMiner na Chrome Web Store e no AnkiWeb, em português e em inglês. Os do AnkiWeb foram aprovados e já estão em `docs/ankiweb/`, de onde o robô publica. O título e o resumo da Chrome Web Store em português também: estão no `manifest.json` e vão na próxima versão da extensão. A descrição se cola à mão no painel da loja, e a página em inglês ainda é proposta. **Nada desta pasta é publicado sozinho.**

Comece por [antes-e-depois.html](antes-e-depois.html): abra no navegador para ver o texto antigo ao lado do novo, com o motivo de cada mudança.

## Onde colar cada texto

| Texto | Onde vai |
|---|---|
| `chrome-web-store/<língua>/descricao.txt` | No painel da loja, aba **Listagem da loja**, campo **Descrição** |
| `chrome-web-store/<língua>/titulo.txt` e `resumo.txt` | Os em português já estão nos campos `name` e `description` do `manifest.json`: a loja lê os dois do pacote |
| `chrome-web-store/<língua>/legendas.txt` | A loja não tem campo de legenda. Servem para escrever em cima das capturas ou para posts |
| `ankiweb/pagina.html` e `ankiweb/campos.json` | Já copiados para `docs/ankiweb/`: o envio leva os dois ao AnkiWeb |
| `ankiweb/<língua>/` | As duas línguas em separado: título, resumo, descrição e legendas das fotos |

Para a loja mostrar a página em inglês, a extensão precisa das pastas `_locales/pt_BR` e `_locales/en`, que ela ainda não tem ([regra da loja](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)).

## A prova de cada frase

- [provas-loja.md](provas-loja.md) e [provas-ankiweb.md](provas-ankiweb.md): cada frase, com o arquivo que a prova.
- [provas-trechos.md](provas-trechos.md): o trecho exato de cada arquivo.

## Limites

O título da loja tem até [75 letras](https://developer.chrome.com/docs/extensions/reference/manifest/name) e o resumo até [132](https://developer.chrome.com/docs/extensions/reference/manifest/description). Os outros limites, em `fontes/limites.json`, são nossos, e cada um diz por quê.

## Como mudar um texto

1. Mude a frase em `fontes/` e diga qual prova de `fontes/provas.json` ela usa.
2. Rode `node divulgacao/lojas/montar.js`.
3. Se mudou o AnkiWeb, copie `ankiweb/pagina.html` e `ankiweb/campos.json` para `docs/ankiweb/`.
4. Se mudou o título ou o resumo da loja em português, mude também o `manifest.json`.
5. Rode `node testes/test_textos_das_lojas.js`. Ele falha se um texto passar do limite, se uma frase não tiver prova, se um número não estiver na prova, se aparecer uma palavra de `fontes/proibidos.json` ou se o app mudar e o trecho que provava a frase sumir.
