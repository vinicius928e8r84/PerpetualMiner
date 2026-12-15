# 4. Os perfis, o perfil marcado e a `collection.media`

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md).

- **Base.** A base vem de `-b`/`--base` (`qt/aqt/__init__.py:490`), depois de `ANKI_BASE`, depois do padrão por sistema: `%APPDATA%\Anki2` no Windows e `~/Library/Application Support/Anki2` no Mac (`qt/aqt/profiles.py:356-379`).
- **Perfis.** Os nomes dos perfis estão em `<base>/prefs21.db`, na tabela `profiles`, sem o `_global` (`profiles.py:163-165`). A pasta do perfil é `os.path.join(base, nome)` (`profiles.py:308-309`), e a coleção é `collection.anki2` dentro dela (`:320-321`). O `_global` guarda `last_loaded_profile_name` (`:650-654`), que diz o último perfil carregado, e **não** o perfil aberto agora.
- **O `prefs21.db`** é aberto pelo Anki com o `sqlite3` do Python, `timeout=0` (`pylib/anki/db.py:26-28`). A mesma regra vale para ele: só `immutable=1`. Um leitor com trava pode fazer o Anki falhar ao salvar as preferências.
- **O perfil marcado.** Pela ADR [0016 (o Perfil do Anki é guardado pela Conexão)](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md), o dono da escolha é a Conexão, em `perfil.json`, no formato `{"perfil": "<nome>"}` (`complemento/perfil.py`). O arquivo fica em `user_files/perfil.json` da pasta do complemento (`complemento/pasta_de_dados.py:8`, `complemento/montagem_da_conexao.py:114`), e a pasta do complemento fica em `<base>/addons21/` (`profiles.py:314-315`).
  - A Ponte lê esse arquivo e só ele.
  - Não deve usar o `glob("*/collection.anki2")` do `bridge/` antigo, que com dois perfis lê o primeiro que achar.
  - Não deve usar o `last_loaded_profile_name`.
  - Se o nome marcado não está em `profiles`, vale o mesmo `PerfilSumiu` da Conexão.
- **A mídia.** A mídia do perfil é a pasta `collection.media`, ao lado da coleção, com o banco `collection.media.db2` (`pylib/anki/media.py:23-26`, igual nas duas versões; `rslib/src/collection/mod.rs:92-101`). Ler um arquivo de mídia é ler um arquivo comum, sem SQLite. O Anki pode criar ou apagar arquivos ali na sincronização da mídia a qualquer hora, então um arquivo pode sumir entre a lista e a leitura.

