# Cortar por código de 24 para ~8 fotos antes do juiz (#1144)

Protótipo descartável (mapa #1035). Pergunta: só com código, sem modelo, dá para baixar as até 24 fotos da busca para ~8 (ou 4)
antes do Jev sem perder a foto boa, e quanto o Jev fica mais barato?

## O que tem aqui

- `corte.py`: a parte grátis. Lê os dados da pesquisa de busca de imagem (`research/busca-imagem`) e os metadados do Openverse
  (etiquetas, tamanho, autor) e mede, por regra e por k = 4, 8, 12, em quantos Cartões a foto boa ainda está entre as k.
  Saída: `sobrevivencia.md` e `sobrevivencia.json`. Foto boa aqui = nota >= 75 e sem erro grave do rotulador grátis da pesquisa.
- `astra.py`: pede aos juízes fortes a nota de cada foto da lista (mesma pergunta e mesmo formato do `rotular.py` do #1138).
  Saída: `forte.jsonl` (Opus 5.5 e Fable 5.2 pela assinatura, US$ 0). O Astra foi tentado, mas a cota da assinatura acabou
  (ver abaixo); sobraram 7 respostas dele em `astra.jsonl`, sem uso na tabela.
- `jev_corte.py`: o Jev ajustado do #1138 (um pedido por foto: `serve0` + `nivel0`, lado menor 280 px) em cada foto da lista de 24.
  Saída: `jev_corte.jsonl` e `gasto-typesafe.jsonl`.
- `avaliar.py`: escolhe com o Jev (maior nota, corte 0,60) entre as k primeiras que cada regra deixa e confere com os fortes.
  Saída: `resultado-pago.md` e `resultado-pago.json`.

Como cada foto é um pedido do Jev, a nota de uma foto não depende das outras: a lista de 8 é as 8 notas já pagas, e o custo dela é
a soma do que a TypeSafe cobrou por essas 8 fotos (não foi um pedido novo por k).

## Rodar

    P=/tmp/pesq-busca/venv/bin/python   # qualquer Python com Pillow
    $P -I corte.py --busca <busca-imagem> --bench <benchmark-da-foto>
    $P -I astra.py --busca <busca-imagem> --rotular --provedor claude-bridge --modelo claude-opus-5-5 --saida forte.jsonl
    $P -I jev_corte.py --busca <busca-imagem> --jev <benchmark-da-foto do jev-ajuste> --gastar
    $P -I avaliar.py --busca <busca-imagem> --bench <benchmark-da-foto>

Precisa do cache da pesquisa (`/tmp/pesq-busca/cache`: respostas do Openverse e as fotos baixadas), que só existe na máquina da pesquisa.

## Os scripts não estão neste branch

O gancho de pré-push da casa barra `.py` de protótipo (saúde do código, sem depuração). Os scripts (`corte.py`, `astra.py`,
`jev_corte.py`, `avaliar.py`) estão no bundle `~/reservas-privadas/corte-fotos-1512.bundle` (branch `prototype/corte-fotos-1144`,
commit 6842c949); aqui ficam só os dados e as tabelas.
