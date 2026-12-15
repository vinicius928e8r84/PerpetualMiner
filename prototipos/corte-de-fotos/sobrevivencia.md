<!-- @generated por corte.py. DO NOT EDIT: rode o roteiro de novo. -->

# A foto boa sobrevive ao corte por código? (#1144, parte grátis)

Foto boa: nota do rotulador grátis >= 75 e sem erro grave. Sobrevive: ainda há uma foto boa entre as k primeiras que a regra deixa. Só entram os Cartões que têm foto boa na lista.

### Consultas de cena no Openverse (até 24 fotos: 4 de cada consulta)

50 Cartões, 36 com foto boa na lista; 22.8 fotos por Cartão, 3.7 boas por Cartão com boa. Onde a lista passa de k fotos (de fato corta): k=4 em 36, k=8 em 35, k=12 em 34 Cartões.

| Regra | k=4 | k=8 | k=12 | Fotos boas mantidas em k=4 / 8 / 12 | Fotos que a regra deixa | Perde a foto boa sozinha |
|---|---:|---:|---:|---:|---:|---:|
| Sorteio (valor esperado, sem regra) | 18.3 de 36 | 27.0 de 36 | 31.3 de 36 | | | |
| Sem regra: as k primeiras da busca | 21 de 36 | 27 de 36 | 32 de 36 | 29% / 52% / 71% | 22.7 | 0 |
| Tirar repetidas (mesmo título e autor, ou foto quase igual) | 21 de 36 | 28 de 36 | 32 de 36 | 28% / 51% / 70% | 21.8 | 0 |
| Só foto quase igual (dHash) | 21 de 36 | 27 de 36 | 32 de 36 | 28% / 52% / 70% | 22.6 | 0 |
| Um por autor | 21 de 36 | 30 de 36 | 32 de 36 | 30% / 52% / 70% | 20.5 | 0 |
| Tamanho e proporção (lado menor ≥ 400 px, proporção 1:2 a 2:1) | 19 de 36 | 27 de 36 | 32 de 36 | 28% / 45% / 65% | 20.1 | 1 |
| Tamanho e proporção rígidos (≥ 600 px, 1:1,8 a 1,8:1) | 18 de 36 | 27 de 36 | 29 de 36 | 28% / 49% / 61% | 17.9 | 4 |
| Categoria e palavras proibidas nas etiquetas e no título | 22 de 36 | 30 de 36 | 31 de 36 | 30% / 55% / 71% | 21.3 | 1 |
| Etiqueta bate com a consulta: só essas (filtro estrito) | 24 de 36 | 32 de 36 | 34 de 36 | 31% / 55% / 73% | 18.8 | 0 |
| Etiqueta bate com a consulta: essas primeiro (sem tirar) | 24 de 36 | 32 de 36 | 34 de 36 | 31% / 55% / 73% | 22.7 | 0 |
| Rodízio das consultas (a 1ª de cada, depois a 2ª...) | 25 de 36 | 29 de 36 | 33 de 36 | 23% / 43% / 58% | 22.7 | 0 |
| Consulta 1 dobrada, depois o rodízio | 25 de 36 | 29 de 36 | 33 de 36 | 27% / 43% / 58% | 22.7 | 0 |
| Repetidas + tamanho + categoria, depois as k primeiras | 20 de 36 | 29 de 36 | 31 de 36 | 29% / 51% / 64% | 18.2 | 3 |
| Repetidas + tamanho + categoria + etiqueta primeiro | 25 de 36 | 29 de 36 | 31 de 36 | 33% / 51% / 64% | 18.2 | 3 |
| Repetidas + tamanho + categoria + rodízio | 25 de 36 | 28 de 36 | 32 de 36 | 25% / 41% / 57% | 18.2 | 3 |
| Repetidas + tamanho + categoria + etiqueta primeiro + rodízio | 25 de 36 | 28 de 36 | 32 de 36 | 25% / 42% / 58% | 18.2 | 3 |
| Etiqueta: quantas palavras batem, mais primeiro (sem tirar) | 28 de 36 | 33 de 36 | 34 de 36 | 32% / 52% / 69% | 22.7 | 0 |
| Rodízio, depois etiqueta primeiro | 25 de 36 | 32 de 36 | 34 de 36 | 23% / 48% / 62% | 22.7 | 0 |
| Repetidas + rodízio + etiqueta primeiro | 25 de 36 | 32 de 36 | 34 de 36 | 23% / 48% / 64% | 21.8 | 0 |
| Repetidas + etiqueta primeiro | 24 de 36 | 32 de 36 | 34 de 36 | 30% / 54% / 70% | 21.8 | 0 |
| Etiqueta primeiro + um por autor | 24 de 36 | 33 de 36 | 34 de 36 | 33% / 58% / 73% | 20.5 | 0 |
| SigLIP (texto: cena), a medida da pesquisa | 29 de 36 | 31 de 36 | 36 de 36 | 45% / 71% / 87% | 22.7 | 0 |
| SigLIP (texto: legenda) | 30 de 36 | 35 de 36 | 36 de 36 | 47% / 74% / 86% | 22.7 | 0 |
| SigLIP (texto: termo) | 30 de 36 | 32 de 36 | 32 de 36 | 52% / 79% / 90% | 22.7 | 0 |

### Motor de verdade (3 consultas de 8 fotos, 20 Cartões)

20 Cartões, 14 com foto boa na lista; 23.7 fotos por Cartão, 2.5 boas por Cartão com boa. Onde a lista passa de k fotos (de fato corta): k=4 em 14, k=8 em 14, k=12 em 14 Cartões.

| Regra | k=4 | k=8 | k=12 | Fotos boas mantidas em k=4 / 8 / 12 | Fotos que a regra deixa | Perde a foto boa sozinha |
|---|---:|---:|---:|---:|---:|---:|
| Sorteio (valor esperado, sem regra) | 4.9 de 14 | 8.1 de 14 | 10.3 de 14 | | | |
| Sem regra: as k primeiras da busca | 5 de 14 | 7 de 14 | 9 de 14 | 14% / 40% / 63% | 24.0 | 0 |
| Tirar repetidas (mesmo título e autor, ou foto quase igual) | 5 de 14 | 8 de 14 | 9 de 14 | 17% / 46% / 66% | 23.1 | 0 |
| Só foto quase igual (dHash) | 5 de 14 | 7 de 14 | 9 de 14 | 14% / 43% / 63% | 23.9 | 0 |
| Um por autor | 5 de 14 | 9 de 14 | 9 de 14 | 20% / 51% / 69% | 21.6 | 0 |
| Tamanho e proporção (lado menor ≥ 400 px, proporção 1:2 a 2:1) | 7 de 14 | 8 de 14 | 10 de 14 | 23% / 49% / 71% | 20.3 | 1 |
| Tamanho e proporção rígidos (≥ 600 px, 1:1,8 a 1,8:1) | 7 de 14 | 9 de 14 | 12 de 14 | 23% / 51% / 77% | 18.1 | 2 |
| Categoria e palavras proibidas nas etiquetas e no título | 6 de 14 | 7 de 14 | 10 de 14 | 20% / 40% / 69% | 22.5 | 0 |
| Etiqueta bate com a consulta: só essas (filtro estrito) | 6 de 14 | 9 de 14 | 10 de 14 | 29% / 69% / 77% | 19.7 | 0 |
| Etiqueta bate com a consulta: essas primeiro (sem tirar) | 6 de 14 | 9 de 14 | 10 de 14 | 29% / 69% / 77% | 24.0 | 0 |
| Rodízio das consultas (a 1ª de cada, depois a 2ª...) | 6 de 14 | 7 de 14 | 8 de 14 | 17% / 31% / 40% | 24.0 | 0 |
| Consulta 1 dobrada, depois o rodízio | 6 de 14 | 7 de 14 | 8 de 14 | 17% / 31% / 40% | 24.0 | 0 |
| Repetidas + tamanho + categoria, depois as k primeiras | 7 de 14 | 8 de 14 | 11 de 14 | 29% / 49% / 71% | 18.5 | 1 |
| Repetidas + tamanho + categoria + etiqueta primeiro | 8 de 14 | 9 de 14 | 12 de 14 | 40% / 63% / 74% | 18.5 | 1 |
| Repetidas + tamanho + categoria + rodízio | 5 de 14 | 9 de 14 | 10 de 14 | 14% / 40% / 54% | 18.5 | 1 |
| Repetidas + tamanho + categoria + etiqueta primeiro + rodízio | 6 de 14 | 9 de 14 | 11 de 14 | 20% / 43% / 57% | 18.5 | 1 |
| Etiqueta: quantas palavras batem, mais primeiro (sem tirar) | 7 de 14 | 10 de 14 | 12 de 14 | 37% / 71% / 89% | 24.0 | 0 |
| Rodízio, depois etiqueta primeiro | 6 de 14 | 8 de 14 | 10 de 14 | 23% / 40% / 57% | 24.0 | 0 |
| Repetidas + rodízio + etiqueta primeiro | 6 de 14 | 8 de 14 | 10 de 14 | 23% / 40% / 60% | 23.1 | 0 |
| Repetidas + etiqueta primeiro | 6 de 14 | 9 de 14 | 11 de 14 | 31% / 69% / 80% | 23.1 | 0 |
| Etiqueta primeiro + um por autor | 6 de 14 | 9 de 14 | 10 de 14 | 34% / 69% / 77% | 21.6 | 0 |

### Busca do benchmark (até 24 fotos, sem separar por consulta)

50 Cartões, 27 com foto boa na lista; 13.6 fotos por Cartão, 3.4 boas por Cartão com boa. Onde a lista passa de k fotos (de fato corta): k=4 em 27, k=8 em 25, k=12 em 18 Cartões.

| Regra | k=4 | k=8 | k=12 | Fotos boas mantidas em k=4 / 8 / 12 | Fotos que a regra deixa | Perde a foto boa sozinha |
|---|---:|---:|---:|---:|---:|---:|
| Sorteio (valor esperado, sem regra) | 17.1 de 27 | 23.8 de 27 | 25.8 de 27 | | | |
| Sem regra: as k primeiras da busca | 17 de 27 | 25 de 27 | 27 de 27 | 33% / 57% / 84% | 14.4 | 0 |
| Tirar repetidas (mesmo título e autor, ou foto quase igual) | 19 de 27 | 25 de 27 | 26 de 27 | 34% / 63% / 80% | 13.0 | 1 |
| Só foto quase igual (dHash) | 18 de 27 | 25 de 27 | 27 de 27 | 33% / 55% / 83% | 14.3 | 0 |
| Tamanho e proporção (lado menor ≥ 400 px, proporção 1:2 a 2:1) | 16 de 27 | 24 de 27 | 25 de 27 | 28% / 51% / 76% | 12.7 | 2 |
| Tamanho e proporção rígidos (≥ 600 px, 1:1,8 a 1,8:1) | 17 de 27 | 25 de 27 | 25 de 27 | 28% / 52% / 75% | 11.3 | 2 |
| SigLIP (texto: cena), a medida da pesquisa | 25 de 27 | 27 de 27 | 27 de 27 | 60% / 87% / 99% | 14.4 | 0 |
| SigLIP (texto: legenda) | 21 de 27 | 25 de 27 | 27 de 27 | 48% / 77% / 95% | 14.4 | 0 |
| SigLIP (texto: termo) | 22 de 27 | 27 de 27 | 27 de 27 | 51% / 87% / 97% | 14.4 | 0 |
