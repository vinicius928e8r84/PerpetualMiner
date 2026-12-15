# Protótipo: busca de imagem (#1043)

Mede, sem gastar, se outra forma de buscar acha foto melhor para o Cartão. O relatório está em
`docs/pesquisas/busca-de-imagem.md`. Nada aqui entra no motor: o motor roda no Anki só com a biblioteca
padrão do Python, e estes roteiros usam torch e Pillow.

## Onde estão os roteiros

Os roteiros Python abaixo **não estão nesta branch**: as regras do repositório (sem comentário, limites de saúde do código) barram código de pesquisa descartável. Eles estão num pacote do git, fora do repositório: `/home/factory/reservas-privadas/busca-imagem-1512.bundle`. Para abrir: `git clone /home/factory/reservas-privadas/busca-imagem-1512.bundle busca-imagem` e olhar `prototipos/busca-imagem/` na branch `pi/pesq-busca-imagem`. Aqui ficam os dados medidos (`*.json`, `*.jsonl`, `resumo.md`) e a página de voto (`pagina.html`, `pagina.js`, `pagina.css`, `pagina.modelo.html`). Um e-mail que vinha no nome de um fotógrafo foi trocado por `[removido]` em `candidatas.jsonl`.

## A ordem dos roteiros

| Passo | Roteiro | O que faz | Sai em |
|---|---|---|---|
| 1 | `consultas.py` | Pede a uma IA de texto grátis a cena e 6 consultas em inglês para cada Cartão. | `consultas.json` |
| 2 | `buscar.py` | Busca no Openverse e no Commons, por estratégia. | `candidatas.jsonl` |
| 3 | `baixar.py` | Baixa as fotos para o cache, fora do repo. | `/tmp/pesq-busca/cache/fotos` |
| 4 | `siglip.py` | Dá a cada foto a nota de embedding (SigLIP 2, na CPU). | `siglip.json` |
| 5 | `julgar.py` | O rotulador grátis dá nota de 0 a 100 e "erro grave" a cada foto. | `notas.jsonl` |
| 6 | `analise.py` (texto em `resumo.py`) | Conta os Cartões com foto boa por estratégia. | `resultado.json`, `resumo.md` |
| 7 | `pagina.py` | Monta a página de voto do dono. | `pagina.html` |
| 8 | `cena.py` | Mede se o quadro da cena (filme livre, legenda dele) serve de imagem do Cartão. | `cena.json` |
| 9 | `audio_da_cena.py` | Mede se o áudio cortado pelo tempo da legenda deixa ouvir o Termo (reconhecedor aberto, na CPU). | `audio_da_cena.json` |

`rede.py` faz os pedidos, com cache em disco. `frases.json` é a cópia do conjunto de teste congelado (v2).
`geradas.json` aponta as 7 imagens geradas que o benchmark da imagem (#1044) já tinha.

## A trava de custo zero

`rede.perguntar` só aceita modelo com o id terminado em `:free` e para a rodada se a resposta trouxer
`usage.cost` maior que zero. Cada pedido fica em `/tmp/pesq-busca/cache/ia-gratis.jsonl`, com o custo.
As buscas usam o Openverse sem chave (1.000 pedidos por dia) e o Commons (sem chave).

## Para rodar de novo

```
python3 -m venv /tmp/pesq-busca/venv && /tmp/pesq-busca/venv/bin/pip install torch transformers pillow sentencepiece protobuf
python3 -I consultas.py && python3 -I buscar.py && python3 -I baixar.py --paralelo 10
HF_HUB_OFFLINE=1 /tmp/pesq-busca/venv/bin/python siglip.py          # depois do primeiro download do modelo
/tmp/pesq-busca/venv/bin/python julgar.py --modelo meta/muse-ember-1.1:free --fotos bench --paralelo 6
/tmp/pesq-busca/venv/bin/python julgar.py --modelo meta/muse-ember-1.1:free --fotos cena24 --paralelo 6
/tmp/pesq-busca/venv/bin/python julgar.py --modelo meta/muse-ember-1.1:free --fotos topo --paralelo 6
python3 -I analise.py && python3 -I pagina.py --saida /tmp/protos-web/busca-imagem/index.html
```

`buscar.py`, `analise.py` e `pagina.py` leem dados do benchmark da foto (branch `prototype/benchmark-da-foto`):
copie `prototipos/benchmark-da-foto/` de lá para `/tmp/pesq-busca/bench`. O voto do dono de 15/12 fica em
`/tmp/votos/votos-foto-dono-1512.json` e a página daquele voto em `/tmp/protos-web/bench-foto/pagina.html`.

Os arquivos grandes (`candidatas.jsonl`, `notas.jsonl`, `siglip.json`) são gerados: não edite à mão.
`python3 -I buscar.py --enxugar` deixa em `candidatas.jsonl` só as fotos medidas (a busca inteira tem 6 MB).
