# 2. As Etapas do Envio

Parte da pesquisa [O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota](../ponte-o-que-precisa-do-anki.md). Os arquivos citados sem pasta estão em `complemento/`; os scripts citados estão [nesta pasta](./) e no [apêndice](experimentos.md).

As Etapas seguem a ordem do glossário (`glossary.md:89-90`). O código de cada uma está em `janela._ETAPAS` (`janela.py:12-20`).

| Etapa (código) | Precisa hoje de | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|---|
| Começo do Envio, antes da primeira Etapa | coleção pelo `mw`; grava | `Trabalho.fazer` (`envio.py:187-204`) → `TipoDoEnvio.conferir` (`tipo_do_envio.py:9-17`), pelo `_com_a_colecao` (`envio.py:143-157`). No tipo da Conexão, `tipo_de_nota.garantir` **cria** o tipo; no tipo próprio, só lê os campos. Sem a coleção, o Envio fica em Esperando o Anki antes do primeiro Cartão | Sozinha com o Anki fechado. No tipo próprio, a Ponte lê os campos do arquivo. No tipo da Conexão, os campos são os de `tipo_de_nota.definicao`; o que importa saber pelo arquivo é se o tipo já existe e quais campos ele tem. **Criar o tipo fica para a hora de gravar.** |
| Na fila (`queued`) | `user_files` | `fila.criar` (`rotas_do_envio.py:6-7`) | Sozinha. |
| Criando cartões (`generate_cards`) | coleção pelo `mw`, rede, `user_files` | A Etapa é posta em `envio.py:219`. Para cada Cartão: `guids_existentes` (`envio.py:228`, `no_anki.py:162-166`), depois `conferir_o_teto` (`envio.py:232`), depois o texto pela IA (`motor_do_cartao.py:39-58`). O texto vai para `fila.arquivo_do_texto` (`fila_do_envio.py:84-85`) | Sozinha. O guid se confere pelo arquivo com `select guid from notes where guid in (…)`, que não precisa da colação (provado em `sqlite_cru.py`). A outra saída é deixar a checagem só para a gravação, que confere o guid de novo. |
| Preparando imagens (`extract_prompts`) | nada | **Nunca é posta.** Só aparece no mapa da janela (`janela.py:15`) e no do painel (`painel/painel-envio-cartao.js:11`). O `card_prompt` (`engine/extract_prompts.py:71-72`, só texto) roda dentro de Escolhendo imagens (`imagem_do_cartao.py:52`) | Nada muda por causa da Ponte. |
| Gerando áudio (`generate_audio`) | rede | A Etapa é posta em `audio_do_cartao.py:74`. A voz vem do Google ou da OpenAI, e os MP3 ficam **na memória**, no dicionário `arquivos` (`audio_do_cartao.py:76-83`) | Sozinha. Muda: os MP3 têm de ir para `user_files` até a gravação. |
| Escolhendo imagens (`generate_images`) | rede; Qt do Anki para converter | A Etapa é posta em `imagem_do_cartao.py:29`. A imagem vem do Openverse ou da IA e é convertida pelo `AdaptadorQt` (`imagem_do_cartao.py:49`, `imagem_qt.py:16-35`) para PNG (`engine/google_images.py:85`), numa pasta temporária (`imagem_do_cartao.py:53-59`). Depois fica **na memória** (40-41) | Sozinha, com o `AdaptadorDoPillow` (`engine/image_utils.py:98`; provado). Muda: o PNG tem de ir para `user_files` até a gravação. |
| Esperando o Anki (`wait_anki`) | `mw` | A Etapa é posta em `envio.py:159-162` quando a coleção falta: `collection_not_open`, `anki_busy`, `anki_syncing` ou outro perfil. Nela, o Envio tenta entrar no perfil marcado pelo `mw` (`_entrar_no_perfil`, `envio.py:173-178` → `no_anki.py:100-112`) | **É a espera da hora de gravar**, e muda de sentido: na Ponte, quer dizer "esperando abrir o Anki para gravar", ou "abrindo o Anki". Isso é assunto da pesquisa de abrir o Anki e do protótipo da extensão. |
| Enviando ao Anki (`send_to_anki`) | coleção pelo `mw`; grava | A Etapa é posta em `envio.py:299` e no fim, em 222. `gravar_cartao` (`no_anki.py:251-257`) faz tudo numa só chamada na thread principal: se o guid já está gravado, responde `added`; se a Frase já está no Baralho ou num subBaralho, responde `duplicate` (pela Frente normalizada, `nota_a_gravar.py:21-25`); senão, chama `_adicionar_nota` (214-224). Esta guarda a mídia (`media.write_data`, 209), fixa o guid (`nova.guid = nota.guid`, 223) e cria o Baralho se ele falta (`decks.id`, 224) | **Espera a hora de gravar.** A regra fica igual: a checagem do guid e a busca de duplicadas continuam na mesma operação da gravação. |
| Correção da Criação, no fim do Envio | coleção pelo `mw`, rede; grava | `envio.py:221` → `CorrecaoDaCriacao` (`correcao_da_criacao.py:19-86`): lê `frases_a_corrigir` (por `_gravando`), pede a correção à IA, depois grava com `gravar_correcao` e `atualizar_a_criacao`. Sem a coleção, a correção simplesmente para (`_ParouACorrecao`, 46-47) | Ler as Frases (pelo arquivo) e pedir a correção, a Ponte faz sozinha. **Gravar espera a hora de gravar**, e a correção pendente fica guardada em `user_files`. |

**O áudio e a imagem ficam só na memória.** Hoje, `_um_cartao` (`envio.py:225-245`) faz um Cartão por vez: o texto, depois `_montar_a_nota` (que gera o áudio e a imagem) e depois `_enviar_a_nota` (que grava). Se a coleção falta na gravação, `_com_a_colecao` fica em laço segurando os bytes na memória, e os outros Cartões não começam.

Quando o Envio é refeito, só o texto já está salvo (`envio.py:233-237`). O áudio e a imagem são gerados de novo, porque `_gravar_a_nota` sempre chama `montar`.

Dentro do Anki, isso pouco importa, porque o processo e o Anki fecham juntos. Na Ponte, a espera pela hora de gravar pode durar horas. A Ponte tem de escolher uma destas saídas:

- guardar os arquivos por Cartão;
- gerar o áudio e a imagem só na hora de gravar;
- manter o laço de um Cartão por vez.

## O que mais toca o Anki, fora das rotas

- **Ao subir e a cada perfil aberto** (`inicio.py`), `_reagir_ao_perfil` (104-113) faz quatro coisas:
  - confere o item de login (`_atualizar_o_item_de_login`, 81-88), que é do sistema;
  - marca o perfil aberto, se nenhum está marcado; o perfil aberto vem do `mw`;
  - prepara a coleção com `_preparar_a_colecao` (69-78) → `tipo_de_nota.preparar` (193-199). Isso cria os tipos de nota, atualiza o modelo da Criação e cria os Baralhos de uma instalação nova, e tudo isso é gravação;
  - escreve o perfil marcado no abridor (`_escrever_no_abridor`, 91-101), em `user_files`. Antes, confere a lista de perfis com `colecao.perfis()`, que vai pelo `mw`; pela Ponte, ela sai do `prefs21.db`.

  Na Ponte, preparar espera a hora de gravar, e nem a prévia nem o Envio podem depender disso.
- **Os ganchos do Anki** só existem dentro dele:
  - `gui_hooks.profile_did_open` (`no_anki.py:298-301`);
  - `sync_will_start` e `sync_did_finish` (`no_anki.py:304-308`).

  Com o Anki fechado, não há sincronização a esperar. Com ele aberto, a gravação continua passando pelo complemento, que conhece esses ganchos.
- **A Criação na revisão** (`criacao_na_revisao.py:24-33`, `webview_did_receive_js_message`) grava a frase escrita durante a revisão (`criacao_no_anki.py:5-6`). Ela só existe dentro do Anki, com a pessoa revisando, então fica no complemento. Isso é assunto da issue sobre o dono da porta 8766 e de cada dado.
- **O menu e a janela do complemento no Anki** (`no_anki.py:342`, `janela.ligar`) são interface do Anki e ficam no complemento.
