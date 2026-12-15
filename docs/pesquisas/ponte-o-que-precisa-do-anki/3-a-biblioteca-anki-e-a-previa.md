# 3. A biblioteca `anki` sem o aqt

Parte da pesquisa [O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota](../ponte-o-que-precisa-do-anki.md). Os arquivos citados sem pasta estão em `complemento/`; os scripts citados estão [nesta pasta](./) e no [apêndice](experimentos.md).

- A biblioteca do Anki (`pylib/anki` no 26.11) **não importa o `aqt` em lugar nenhum** (grep na fonte).
- Num ambiente só com `anki==26.11`, sem aqt e sem PyQt6, o `ponte_sem_aqt.py` rodou numa coleção nova quase tudo o que o `ColecaoDoAnki` faz na coleção (o que ficou de fora vem logo abaixo). O `mw` era falso: `run_on_main` chamava a função direto. Funcionaram:
  - `tipo_de_nota.preparar`, que criou os tipos e os Baralhos;
  - `gravar_cartao`, com quatro resultados: `added`; `added` de novo com o mesmo guid, sem uma segunda nota; `duplicate` para a mesma Frase com outro guid; e `added`;
  - o guid gravado, que é o nosso;
  - `guids_existentes`, `numeros_dos_baralhos` e `vocabulario`, com o filtro `status=mature`;
  - `previa_da_nota`, que virou a imagem da pasta de mídia em `data:`;
  - `previa_do_exemplo`, `trocar_a_frente` e `frases_a_corrigir` (esta só leu; não havia Frase da Criação).

  Não foram rodados `gravar_correcao`, `atualizar_a_criacao` nem `gravar_frase_escrita`.
- O repo já tinha uma prova parecida em outras versões. Num Python 3.9 com `anki` 2.1.50, 2.1.66 e 25.09.5, um Envio completo pelo `no_anki.ColecaoDoAnki` deu `35 PASS / 0 FAIL` (`.agents/skills/verify-perpetualminer/features/anki-cartao.md:26`).
- **Tamanho:** no Linux x86_64, a pasta `anki` ocupa 31 MB, e 38 MB com as dependências. O aqt ocupa 3,3 MB e o PyQt6, 525 MB. No Mac e no Windows, isso não foi conferido; é assunto da pesquisa do Python da Ponte.
- **Tempo** (`tempo_da_previa.py`, cinco rodadas, VPS):

  | Passo | Tempo |
  |---|---|
  | importar a biblioteca e o complemento | 0,36 a 3,38 s (o mais lento, com o disco frio) |
  | abrir uma coleção nova | 0,08 a 1,45 s |
  | primeira prévia, que cria o tipo | 0,020 a 0,178 s |
  | segunda prévia do mesmo tipo | 0,002 a 0,003 s |

Gravar sozinha com o Anki fechado seria possível, mas o dono decidiu abrir o Anki para gravar (opção C). Para o mapa, ficam estes fatos:

- **A sincronização com o AnkiWeb é do aqt.** O Anki sincroniza ao abrir e ao fechar a coleção (`docs-site/manual/syncing.mdx:41-42`), em `maybe_auto_sync_on_open_close` (`qt/aqt/main.py:1120-1125`), chamado em 566 e 703. A biblioteca tem as chamadas (`sync_collection`, `pylib/anki/collection.py:1164`), mas quem as faz ao abrir e ao fechar é o aqt, com a chave do AnkiWeb guardada no perfil (`sync_auth`, `qt/aqt/profiles.py:681-688`). **Não provado:** que o que ela grava suba na próxima sincronização do Anki.
- **A biblioteca toma a trava exclusiva enquanto a coleção está aberta.** O Anki abre o arquivo com `busy_timeout` 0 e `locking_mode exclusive` (`rslib/src/storage/sqlite.rs:62, 64`). Com a coleção aberta pela biblioteca, um segundo `Collection()` falhou com `DBError: Anki already open, or media currently syncing.` (provado). Se o Anki abrisse nesse momento, `loadCollection` (`qt/aqt/main.py:648-668`) mostraria "Anki was unable to open your collection file…" e voltaria à tela de perfis. Por isso, **para ler a coleção da pessoa, o `sqlite3` com `immutable=1` é melhor que a biblioteca**. A biblioteca só serve numa coleção própria da Ponte.
- **`Collection(caminho)` cria uma coleção nova se o arquivo não existe** (`open_or_create`, `sqlite.rs:476-540`). Um caminho errado criaria uma coleção vazia na pasta do perfil.
- **A biblioteca acompanha o esquema.** Uma biblioteca de esquema mais velho recusa o arquivo com `FileTooNew` (`sqlite.rs:487`). Uma de esquema mais novo atualiza o arquivo (`sqlite.rs:505`). O esquema máximo é 18 (`rslib/src/storage/upgrades/mod.rs:9`) do 2.1.50 ao 26.11 (pesquisa da coleção, parte 3), e o `manifest.json` do complemento pede `min_point_version` 50.
- **Abrir e fechar a coleção sem gravar não muda o arquivo:** o mesmo tamanho, o mesmo sha256 e nenhum `-wal` (`abrir_muda_o_arquivo.py`, provado duas vezes).
- **A documentação do Anki recomenda a biblioteca** em vez de ler ou gravar o `.anki2` direto (`docs-site/addons/command-line-use.mdx:5-7`). Para gravar, isso vale. Para ler com o Anki talvez abrindo, a trava acima pesa mais.

## A prévia fora do Anki

O `previa_fora.py` respondeu se a prévia de uma nota já gravada sai igual sem abrir a coleção da pessoa com a biblioteca. O experimento teve três passos:

1. Com `sqlite3` puro (`mode=ro&immutable=1`, com a colação), leu do arquivo:
   - o tipo de nota da nota pelo guid, de `notetypes`;
   - os campos, de `fields`;
   - os modelos, de `templates`, decodificando o blob `config` com `anki.notetypes_pb2.Notetype.Template.Config`;
   - o CSS, de `Notetype.Config.css`;
   - os valores da nota, separados por `\x1f`.
2. Recriou o tipo numa **coleção própria e descartável** e renderizou com `cartoes_do_anki.renderizado`, ou seja, `ephemeral_card(0).render_output()` (`pylib/anki/notes.py:94`, `pylib/anki/cards.py:161`).
3. Comparou com o mesmo `renderizado` na coleção original.

Resultado com o tipo `PerpetualMiner Inglês` (19 campos, 1 modelo, CSS de 871 caracteres):

| Parte | Igual? | Tamanho |
|---|---|---|
| frente | sim | 50 |
| verso | sim | 105 |
| CSS | sim | 871 |

O que a renderização usa do Anki:

- Os filtros de campo vêm do gancho `field_filter`, chamado em `apply_custom_filters` (`pylib/anki/template.py:308-329`). Depois da renderização, roda o `card_did_render` (`template.py:254`).
- O LaTeX se registra na própria biblioteca (`pylib/anki/latex.py:179`).
- O aqt só acrescenta o filtro `tts-voices` (`qt/aqt/tts.py:149-165`), que lista as vozes do sistema. Ele não aparece nos tipos de nota da Conexão.

**Não testado:** um tipo próprio da pessoa que use esse filtro ou filtros de outros complementos. Esses filtros só existem dentro do Anki, então a prévia fora dele mostraria o campo sem eles.
