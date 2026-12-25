# A Conexão com o Anki fora do Anki

Esta pasta é a construção da [spec](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1259). **Nada aqui vai para quem usa ainda:** não entra no pacote da extensão nem no do complemento, não se instala e não sobe com o computador.

## Ler a coleção com o Anki fechado

- `colecao_fechada.py` tem a mesma interface de leitura da `ColecaoDoAnki` do complemento. A consulta e as contas são as do complemento, e por isso as respostas são iguais.
- `arquivo_da_colecao.py` faz o arquivo se apresentar como a coleção do Anki. Ele abre com `mode=ro&immutable=1`: o SQLite não toma trava, não cria arquivo ao lado e não impede o Anki de abrir.
- `quem_usa_a_colecao.py` diz se outro processo está com o arquivo. No Mac, pergunta pela trava que o Anki segura (`F_GETLK`); no Windows, pergunta ao Restart Manager (`RmGetList`).

| Situação | O que a leitura faz |
|---|---|
| O Anki está com a coleção aberta | Recusa com `collection_in_use`. Quem lê então é o complemento. |
| O arquivo mudou no meio | Joga fora o que leu e tenta de novo, até 3 vezes. |
| No Windows, sempre | Lê uma cópia, na pasta de dados da Ponte. Lá, um arquivo aberto pelo SQLite não pode ser trocado, e o Anki falharia ao restaurar um backup. |
| O Anki caiu e deixou dados por juntar (`-wal`) | Lê uma cópia dos dois arquivos, na pasta de dados da Ponte. |
| Outra ferramenta deixou uma gravação pela metade (`-journal`) | Tenta de novo, até 3 vezes; se continuar, recusa com `collection_unfinished_write`. |
| Arquivo estragado ou vazio por dentro | Recusa com `collection_unreadable`. |
| Coleção rebaixada pelo Anki (esquema 11) | Lê os Baralhos do formato antigo. |
| Esquema que este código não conhece | Recusa com `collection_unknown_schema`. |

A cópia (`copia_da_colecao.py`, por `copiar_sem_prender.py`, que deixa outro programa gravar no original e trocá-lo enquanto copia) é feita uma vez e serve a todas as leituras enquanto o original não muda. Ela é apagada quando o `-wal` some (menos no Windows), quando o Anki abre e quando a Ponte sai. Se a Ponte morrer antes disso, a próxima apaga ao começar.

## O processo

`python -m ponte --dados <pasta> --porta <porta de teste> [--anki <pasta do Anki>]` serve as rotas da Conexão com o Anki fechado, com a montagem do complemento. Só escuta em `127.0.0.1`, recusa a porta 8766 (a da Conexão de hoje) e não trabalha a fila de Envios.

- `perfis_do_anki.py` acha a pasta do Anki e os perfis pelo `prefs21.db`, também só para leitura.
- `colecao_da_ponte.py` lê o perfil marcado. Sem perfil marcado, só escolhe sozinha quando há um único. O que só o Anki aberto faz responde `anki_closed`.
- Com a porta ocupada, espera e tenta de novo, sem fechar ninguém.

## Testes

- `node scripts/testar.mjs ponte` roda tudo com arquivos inventados.
- `test_ponte_no_contrato.py` passa os exemplos de leitura de `complemento/contrato/` pela Ponte e exige a mesma resposta.
- `test_com_o_anki_de_verdade.py` precisa da biblioteca `anki` e fica de fora sem ela. O workflow `ponte.yml` a instala e roda no Linux, no Mac e no Windows.
