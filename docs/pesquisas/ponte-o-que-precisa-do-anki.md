# O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota

Pesquisa do ticket "[Pesquisa: rota a rota, o que a Conexão com o Anki faz hoje que precisa do Anki aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1119)" do mapa "[Mapa: a Ponte, a Conexão com o Anki fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118)". Só pesquisa: nada foi implementado.

"Ponte" é o nome provisório que o mapa dá ao processo separado que sobe com o computador e abre o Anki só para gravar. Essa é a opção C de "[Conexão com o Anki fechado](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1114)". O nome final sai de "[Grilling: o nome da Ponte e o lugar dela no glossário](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1131)".

Tudo foi lido e testado em **2026-12-15**. As versões foram estas:

- o código do repo no `main`, commit `210573a0`;
- o Anki **26.11**, fonte e documentação: tag `26.11`, commit `3bd44804`, de 2026-12-09, a última versão no dia;
- as bibliotecas `anki==26.11` e `aqt[qt]==26.11` (com PyQt6 6.11.0) do PyPI, e o Pillow 13.0.0.

Cada biblioteca rodou num ambiente separado na VPS, que é Linux. Foram dois Pythons: o 3.12.3 do sistema, com SQLite 3.45.1, e o 3.13.18, com SQLite 3.54.1.

Os experimentos usaram só coleções e pastas de perfil descartáveis em `/tmp`, com notas inventadas. Nenhum dado do dono foi usado. O Mac e o PC com Windows não foram usados, porque nenhuma pergunta daqui pedia um fato só deles. O que só eles provam está marcado **não provado**. Os scripts estão na pasta [`ponte-o-que-precisa-do-anki/`](ponte-o-que-precisa-do-anki/), e o que cada um mostrou está no [apêndice](ponte-o-que-precisa-do-anki/experimentos.md).

A regra de **como** ler o arquivo da coleção vem da pesquisa irmã "[Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122)". Essa pesquisa está em [`docs/pesquisas/ponte-ler-a-colecao.md`](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1122/docs/pesquisas/ponte-ler-a-colecao.md), na branch `research/ponte-1122`, e trata do `immutable=1`, da trava, do WAL e da coleção rebaixada. Aqui ela só é usada. Os pontos em que os achados daqui acrescentam algo a ela estão marcados.

## As quatro dependências

O ticket pergunta, para cada rota e cada Etapa, de qual destas quatro coisas ela precisa:

- **`mw`**: a janela principal do Anki e a thread principal dela (`mw.taskman.run_on_main`, em `qt/aqt/taskman.py:39`). Só existe com o Anki aberto e o complemento carregado.
- **coleção**: só o arquivo `collection.anki2` do Perfil do Anki e a pasta `collection.media` ao lado dele.
- **rede**: um serviço de fora, como a OpenAI, o ChatGPT, a voz do Google, o Openverse ou o AnkiWeb.
- **`user_files`**: a pasta de dados do complemento. O `pasta_de_dados.preparar` (`complemento/pasta_de_dados.py:7-13`) cria nela `fila`, `estado`, `custos`, `logs`, `chaves` e `prompts`. Os JSON da montagem (`no_ambiente`, `montagem_da_conexao.py:81-127`) também ficam lá.

Hoje, **tudo o que toca a coleção passa pelo `mw`**. O `ColecaoDoAnki._na_thread_principal` (`complemento/no_anki.py:47-64`) roda a leitura na thread principal do Anki, e as falhas são estas:

- sem `mw.col`, a leitura falha com `collection_not_open` (`no_anki.py:66-70`);
- se a thread principal não responde em 10 s, falha com `anki_busy` (`no_anki.py:12, 60-61`);
- as gravações, e algumas leituras, passam por `_se_pode_gravar` (`no_anki.py:143-154`), que confere o perfil marcado e recusa com `anki_syncing` durante a sincronização.

## Resposta curta

1. **27 das 42 rotas não tocam o Anki.** A Ponte as faz sozinha, como estão hoje:
   - 12 só usam `user_files`: o Envio, os custos, o teto e duas rotas do Pareamento;
   - 13 usam a rede e `user_files`: a chave da OpenAI, o ChatGPT, o modelo, a voz e os termos;
   - 2 só usam o sistema: `/abrir-com-o-computador` e `/abrir-com-o-computador/estado`.

   A página `GET /auth/callback` também não toca o Anki.
2. **A Ponte faz sozinha as leituras da coleção, com o Anki fechado, lendo o arquivo.** São elas: os Baralhos, os números dos Baralhos, o Vocabulário (tem ou não tem; Novo, Recente ou Maduro), os tipos de nota da pessoa, a nota já gravada e a pasta de mídia.
   - Isso foi provado aqui. O `complemento/baralhos.py` do repo, sem mudança nenhuma, recebeu um leitor de umas 30 linhas que usa só o `sqlite3` do Python, sem a biblioteca `anki` e sem o aqt. Ele devolveu **o mesmo JSON** que o caminho de hoje pelo `mw`, no SQLite 3.45 e no 3.54.
   - Com o Anki aberto, o arquivo está trancado ou atrasado. A leitura então vai pelo complemento, de dentro do Anki, ou mostra a última leitura com a idade dela. Essa é a regra 3 da pesquisa da coleção.
3. **Há um acréscimo à regra de leitura da pesquisa da coleção.** No SQLite 3.54.1, **qualquer** `select` nas tabelas `fields` e `templates` falha sem uma colação `unicase` registrada, mesmo sem comparar nomes. O erro é `no query solution` ou `no such collation sequence: unicase`. No 3.45.1, só comparar, ordenar ou contar falha.
   - Por isso, "ler `id` e `name` e filtrar no código" não basta. A Ponte tem de registrar uma colação `unicase` em toda conexão (`create_collation`).
   - Mesmo assim, ela deve filtrar os nomes no código. O `casefold` do Python é só uma aproximação do `UniCase` do Rust que o Anki usa.
   - Qual SQLite vem no Python da Ponte é assunto de "[Pesquisa: com que Python a Ponte roda fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120)".
4. **A prévia do Cartão sai idêntica fora do Anki, mas precisa da biblioteca `anki`** (não do aqt).
   - O experimento leu do arquivo o tipo de nota (campos, modelos e CSS) e a nota. Depois renderizou com `Note.ephemeral_card` numa **coleção própria da Ponte**, descartável.
   - A frente, o verso e o CSS saíram iguais aos de `cartoes_do_anki.renderizado` na coleção original.
   - Hoje, a prévia do exemplo **grava**: `tipo_de_nota.garantir` cria o tipo de nota se ele falta. Na Ponte, mostrar a prévia não pode gravar.
5. **A imagem não precisa do Anki.**
   - O `AdaptadorQt` converteu as imagens sem `QApplication`, num processo sem o Anki. Isso foi provado só no Linux.
   - A Ponte, porém, não tem o Qt do Anki, e o PyQt6 ocupa 525 MB.
   - O `AdaptadorDoPillow`, que o motor já tem (`engine/image_utils.py:98`), converteu os mesmos quatro formatos. O Pillow ocupa 21 MB. A ADR 0050 já prevê o Pillow fora do Anki (`docs/adr/0050-the-engine-runs-inside-anki-on-the-standard-library-only.md:3`).
6. **Esperam a hora de gravar**: gravar a nota (com o guid fixo e a busca de duplicadas), criar o tipo de nota e os Baralhos, trocar a Frente, a correção da Criação e a mídia.
   - O guid já sai sem o Anki (`complemento/envio.py:31-32`).
   - A checagem do guid e a busca de duplicadas têm de ficar **dentro** da gravação, na mesma operação. Entre a leitura do arquivo e a gravação, o Anki pode ter mudado a coleção, por exemplo numa sincronização.
   - A biblioteca `anki` sem o aqt fez as gravações do Envio e da Frente (provado aqui): criar os tipos e os Baralhos, gravar o Cartão com a mídia, o guid fixo e a duplicada, e trocar a Frente. A gravação da correção da Criação não foi rodada. Mas o dono decidiu abrir o Anki para gravar. Sem o aqt, também não há a sincronização automática com o AnkiWeb, que é do aqt (`qt/aqt/main.py:1120-1125`).
7. **5 rotas precisam do próprio Anki, da janela ou do processo, e não da coleção.** São elas: `/anki/profile/open`, `/anki/browse`, `/atualizacao/agora`, `/atualizacao/reiniciar` e `/pareamento/comecar`. Na Ponte, elas mudam de forma.
   - Outras 3 usam o `mw` só para os perfis: `/anki/profiles`, `/anki/profile` e `/anki/responde`.
   - A lista de perfis sai do `prefs21.db`, com o Anki aberto ou fechado. Isso foi provado com o `ProfileManager` do aqt 26.11.
   - `/health` usa o `mw` só para dizer qual perfil está aberto.
8. **No Envio, a Ponte faz sozinha as Etapas Na fila, Criando cartões, Gerando áudio e Escolhendo imagens**, que usam rede e `user_files`. Esperando o Anki e Enviando ao Anki são a hora de gravar. Três coisas mudam:
   - (a) Hoje, o Envio nem começa sem a coleção: `TipoDoEnvio.conferir` cria o tipo de nota antes do primeiro Cartão.
   - (b) Hoje, o áudio e a imagem ficam **só na memória** até a gravação; só o texto vai para o disco. Se a Ponte gera tudo e espera o Anki abrir, ela tem de guardar esses arquivos em `user_files`. Senão, se ela cair, paga por eles de novo.
   - (c) A Etapa Preparando imagens (`extract_prompts`) nunca é posta pelo código.

## As partes

A tabela que o ticket pede (a rota ou a Etapa, do que depende hoje com arquivo e linha, e se a Ponte a faz sozinha ou espera a hora de gravar) está nas partes 1 e 2.

- [1. As rotas](ponte-o-que-precisa-do-anki/1-as-rotas.md): as 42, em sete grupos.
- [2. As Etapas do Envio](ponte-o-que-precisa-do-anki/2-as-etapas-do-envio.md), e o que mais toca o Anki fora das rotas.
- [3. A biblioteca `anki` sem o aqt](ponte-o-que-precisa-do-anki/3-a-biblioteca-anki-e-a-previa.md), e a prévia fora do Anki.
- [4. A leitura do arquivo: o que a pesquisa da coleção não cobre](ponte-o-que-precisa-do-anki/4-a-leitura-do-arquivo-e-os-perfis.md), e os perfis sem o `mw`.
- [Apêndice: os experimentos](ponte-o-que-precisa-do-anki/experimentos.md)
- [Fontes (todas lidas em 2026-12-15)](ponte-o-que-precisa-do-anki/fontes.md)

## O que ficou sem conferir

- O `AdaptadorQt` sem `QApplication` no Mac e no Windows. Isso não faz falta se a Ponte usar o Pillow.
- Se o `anki` do PyPI tem pacote para o Mac e o Windows, e de que tamanho. É assunto da pesquisa do Python da Ponte.
- Se o que a biblioteca grava com o Anki fechado sobe na próxima sincronização do Anki.
- O que o Anki faz quando `pm.save()` falha ao descarregar o perfil.
- Onde o `casefold` do Python e o `UniCase` do Rust diferem.
- `/anki/note-types` pelo arquivo, de ponta a ponta, e um Cartão num Baralho filtrado.
- A prévia do exemplo num tipo próprio da pessoa (o caso 3 de `/anki/card-preview`), pelo arquivo.
- As gravações da correção da Criação (`gravar_correcao`, `atualizar_a_criacao`) e da frase escrita na revisão, pela biblioteca sem o aqt.
- Uma prévia num tipo da pessoa com filtros de campo de outros complementos.
