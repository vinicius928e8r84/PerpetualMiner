# A Conexão com o Anki fora do Anki

Esta pasta é a construção da [spec](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1259). **Nada aqui vai para quem usa ainda:** não entra no pacote da extensão nem no do complemento, não se instala e não sobe com o computador.

## Ler a coleção com o Anki fechado

- `colecao_fechada.py` tem a mesma interface de leitura da `ColecaoDoAnki` do complemento. A consulta e as contas são as do complemento, e por isso as respostas são iguais.
- `arquivo_da_colecao.py` faz o arquivo se apresentar como a coleção do Anki. Ele abre com `mode=ro&immutable=1`: o SQLite não toma trava, não cria arquivo ao lado e não impede o Anki de abrir.
- `quem_usa_a_colecao.py` diz se outro processo está com o arquivo. No Mac, pergunta pela trava que o Anki segura (`F_GETLK`); no Windows, pergunta ao Restart Manager (`RmGetList`) e procura um Anki rodando (`anki_rodando.py`). Lá, um arquivo aberto para leitura não pode ser trocado: se a Ponte lesse com o Anki rodando, ele falharia ao restaurar um backup.

| Situação | O que a leitura faz |
|---|---|
| O Anki está com a coleção aberta | Recusa com `collection_in_use`. Quem lê então é o complemento. |
| O arquivo mudou no meio | Joga fora o que leu e tenta de novo, até 3 vezes. |
| O Anki caiu e deixou dados por juntar (`-wal`) | Lê uma cópia dos dois arquivos, na pasta de dados da Ponte. |
| Outra ferramenta deixou uma gravação pela metade (`-journal`) | Tenta de novo, até 3 vezes; se continuar, recusa com `collection_unfinished_write`. |
| Arquivo estragado ou vazio por dentro | Recusa com `collection_unreadable`. |
| Coleção rebaixada pelo Anki (esquema 11) | Lê os Baralhos do formato antigo. |
| Esquema que este código não conhece | Recusa com `collection_unknown_schema`. |

A cópia (`copia_da_colecao.py`) é feita uma vez e serve a todas as leituras enquanto o original não muda. Se sumir, é feita de novo. Ela é apagada quando a Ponte sai e na primeira leitura depois que o `-wal` some ou o Anki abre. Se a Ponte morrer antes disso, a próxima apaga ao começar. Quem desinstalar a Ponte precisa apagar também essa pasta, `copia-da-colecao`: depois de uma queda, ela guarda a coleção inteira.

## O processo

`python -m ponte --dados <pasta> --porta <porta de teste> [--anki <pasta do Anki>]` serve as rotas da Conexão com o Anki fechado, com a montagem do complemento. Só escuta em `127.0.0.1`, recusa a porta 8766 (a da Conexão de hoje) e trabalha a fila de Envios da pasta que recebeu.

- `perfis_do_anki.py` acha a pasta do Anki e os perfis pelo `prefs21.db`, também só para leitura.
- `colecao_da_ponte.py` lê o perfil marcado. Sem perfil marcado, só escolhe sozinha quando há um único. O que só o Anki aberto faz responde `anki_closed`.
- Com a porta ocupada, espera e tenta de novo, sem fechar ninguém. O log guarda só a primeira recusa, para a espera não apagar o resto dele.

## O canal com o complemento

Quem grava é sempre o Anki. O complemento liga para a Ponte em `127.0.0.1`, pergunta se há algo a fazer e devolve a resposta; o Anki não escuta em porta nenhuma.

- `segredo_do_canal.py` cria o segredo do canal em `canal.json`, na pasta de dados da Ponte, legível só pela pessoa. Ele não é o segredo da extensão e não abre as rotas dela.
- `atendente_da_ponte.py` serve as rotas `/complemento/*`. Elas usam a assinatura do Pareamento e recusam todo pedido que traga `Origin`, porque só um navegador manda esse cabeçalho.
- `canal.py` guarda os pedidos e entrega cada um ao Anki ligado. Um segundo Anki não toma o lugar do primeiro.
- `lado_do_anki.py` é a ponta do complemento. Só faz as ações da lista `ACOES`, no perfil que o pedido diz, e pelas mesmas funções que o complemento usa hoje.
- `embrulho.py` leva os valores pelo JSON sem mudar o tipo deles.

| Situação | O que acontece |
|---|---|
| Anki aberto no perfil marcado | A leitura e a gravação vão pelo canal. |
| Anki aberto em outro perfil | A leitura vai pelo arquivo do perfil marcado; a gravação é recusada com `anki_other_profile`. |
| Anki fechado | A leitura vai pelo arquivo; a gravação responde `anki_closed` na hora. |
| O Anki morre com um pedido na mão | A gravação falha em até 15 s. Tentar de novo não dobra o Cartão: a procura pelo `guid` e a gravação são uma operação só dentro do Anki. |
| A Ponte cai e volta | O complemento se liga de novo sozinho, em cerca de 1 s. |

Ainda falta: usar a última leitura guardada quando o complemento não responde, abrir e fechar o Anki, e o complemento de verdade ligar o `LadoDoAnki`. Nada disso está no pacote do complemento.

## O Envio

`envio_da_ponte.py` faz o Envio do complemento em duas partes: primeiro prepara todos os Cartões, sem o Anki; depois pede ao Anki que grave os que ficaram prontos.

| Na tela | O que o estado do Envio registra | Quando |
|---|---|---|
| Cartão pronto | `ready: true` no Cartão | Texto, áudio e imagem já estão em disco, em `estado/<Envio>/`. |
| (esperando o Anki) | `stage: wait_anki` | Todos foram preparados e o Anki ainda não respondeu. |
| Guardando | `stage: send_to_anki` | O pedido de gravar vai sair para o Anki. |
| Guardado | `status: added` ou `duplicate` no Cartão | O Anki respondeu que gravou, ou que já tinha. |

- **Não paga de novo:** o que já chegou fica em disco até o Anki confirmar. Um pedido que ainda estava no ar quando a Ponte morreu é feito outra vez.
- **Apagar tudo** leva o áudio e a imagem junto com o texto.
- **O tipo de nota** é conferido antes de gastar quando o Anki está aberto. Com ele fechado, só na hora de gravar: se não serve, o Envio para com `note_type_missing`, e os Cartões ficam prontos para a nova tentativa.
- A imagem é convertida pelo Pillow (`imagem_pelo_pillow.py`), que a instalação da Ponte terá de trazer. Sem ele, a foto que precisa de conversão não entra.

## Testes

- `node scripts/testar.mjs ponte` roda tudo com arquivos inventados.
- `test_ponte_no_contrato.py` passa os exemplos de leitura de `complemento/contrato/` pela Ponte e exige a mesma resposta.
- `test_com_o_anki_de_verdade.py` precisa da biblioteca `anki` e fica de fora sem ela. O workflow `ponte.yml` a instala e roda no Linux, no Mac e no Windows.
- `test_envio_na_ponte.py` passa os testes do Envio do complemento pela Ponte e a mata em cada passo, com IA, voz e fotos falsas.
- `test_envio_pelo_canal.py` faz o Envio inteiro pelo processo da Ponte, com o Anki inventado e com a biblioteca `anki`.
- `test_colecao_pelo_canal.py` passa a Ponte e o canal pelo contrato que os adaptadores da coleção do complemento já cumprem.
- `test_gravar_com_o_anki_de_verdade.py` grava com a biblioteca `anki` em outro processo, que morre antes de gravar ou logo depois.
