# Funil do PerpetualMiner

Quantas pessoas veem a extensão, instalam, criam o primeiro Cartão e pagam. E onde se perde mais gente.

**Está tudo desligado.** Nenhum arquivo da extensão usa esta pasta, ela não vai no pacote da loja e nenhum servidor foi criado.

## Comece agora, sem ligar nada

1. Abra o painel da Chrome Web Store, na parte de estatísticas da extensão. Escolha um período.
2. Abra [painel.html](painel.html) no navegador, direto do disco.
3. Digite as visitas e as instalações em "Usar os seus números". Deixe o resto em branco.

A página mostra quanta gente passa de uma etapa para a outra. Ela abre com números de exemplo, com o aviso "EXEMPLO" no topo.

## O que já dá para saber de graça

| Etapa | Já existe? | Onde |
|---|---|---|
| Visita à página da loja | Sim | A [API da loja](https://developer.chrome.com/docs/webstore/api/reference/rest/v2/publishers.items/queryMetrics) dá as visitas por dia (`page-views`). O [Google Analytics ligado à loja](https://developer.chrome.com/docs/webstore/google-analytics) também mostra. |
| Instalação | Sim | O [painel da loja](https://developer.chrome.com/docs/webstore/metrics) mostra instalações e desinstalações por dia e exporta em CSV. A mesma API dá `installs` e `uninstalls`. |
| De onde a pessoa veio | Sim, com um cuidado | A API separa os números por `utm-source`. Só funciona se o link divulgado disser de onde é. Veja abaixo. |
| Visita ao site | Em parte | O site passa pela Cloudflare, que mostra visitantes por dia de graça. O número [inclui robôs](https://developers.cloudflare.com/analytics/account-and-zone-analytics/zone-analytics/), então serve de tendência. |
| Primeiro Cartão | Não | Ninguém sabe hoje. É a única etapa que precisa de código na extensão. |
| Pagamento | Não existe | O PerpetualMiner não cobra nada hoje. A etapa fica pronta, com zero. |

**Links para divulgar.** Use um por lugar. Mude só a última palavra: `youtube`, `reddit`, `github`, `ankiweb`, `landing` ou `indicacao`.

```
https://chromewebstore.google.com/detail/ohpoogiccjmdgilgegholdidgfhjkadf?utm_source=youtube
```

## O que tem nesta pasta

| Arquivo | O que faz |
|---|---|
| [painel.html](painel.html) | A página com as 4 etapas. Abre do disco e não usa a rede. |
| [CONTRATO.md](CONTRATO.md) | O que cada etapa conta, uma vez por quê, e o que nunca é guardado. |
| [ANTES-DE-LIGAR.md](ANTES-DE-LIGAR.md) | O que mudar na política e na ficha da loja antes de ligar. |
| `receptor/` | O servidor pequeno que soma por dia. |
| `extensao/primeiro-cartao.js` | A função que a extensão chamaria no primeiro Cartão. |

## Experimentar o receptor neste computador

```
node divulgacao/funil/receptor/rodar-aqui.mjs
```

Em outro terminal, conte um primeiro Cartão e guarde os totais:

```
curl -d "{\"formato\":1,\"etapa\":\"primeiro_cartao\",\"origem\":\"loja\",\"bilhete\":\"$(uuidgen | tr A-Z a-z)\"}" http://127.0.0.1:8799/contar
curl -H "Authorization: Bearer so-neste-computador" http://127.0.0.1:8799/totais > funil.json
```

Abra o `funil.json` no painel, em "Abrir o arquivo do receptor". Nada sai do computador, e os números somem quando o receptor fecha.

## Testes

```
node --test testes/test_funil_*.js
```
