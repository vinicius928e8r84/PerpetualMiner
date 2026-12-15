# Fontes (todas lidas em 2026-12-15)

Parte da pesquisa [O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota](../ponte-o-que-precisa-do-anki.md).

Tudo foi lido em 2026-12-15.

- **No repo**, no `main` em `210573a0`:
  - `complemento/`: `servidor.py`, `paginas_do_navegador.py`, as `rotas_*.py`, `no_anki.py`, `baralhos.py`, `normalizacao.py`, `cartoes_do_anki.py`, `criacao_no_anki.py`, `criacao_na_revisao.py`, `correcao_da_criacao.py`, `previa_do_cartao.py`, `tipo_de_nota.py`, `tipo_proprio.py`, `tipo_do_envio.py`, `envio.py`, `motor_do_cartao.py`, `audio_do_cartao.py`, `imagem_do_cartao.py`, `imagem_qt.py`, `atualizacao.py`, `atualizacao_do_anki.py`, `pareamento.py`, `janela.py`, `inicio.py`, `perfil.py`, `item_de_login.py`, `do_computador.py`, `fila_do_envio.py`, `montagem_da_conexao.py`, `nota_a_gravar.py`, `termos_da_linha.py`, `manifest.json`;
  - `engine/`: `image_utils.py`, `google_images.py`, `extract_prompts.py`;
  - `painel/painel-envio-cartao.js` e `glossary.md`;
  - as ADRs 0015, 0016, 0019, 0028 e 0050;
  - `.agents/skills/verify-perpetualminer/features/anki-cartao.md`.
- **No Anki 26.11**, no [repositório oficial](https://github.com/ankitects/anki), tag `26.11`, commit `3bd448040c3dd432134fa2e0284dd9a703b0b726`:
  - `rslib/src/storage/sqlite.rs` (a abertura, a trava, a colação, `open_or_create`, `close`);
  - `rslib/src/storage/upgrades/mod.rs`;
  - `rslib/src/error/db.rs`;
  - `pylib/anki/{db,media,collection,notes,cards,template,latex}.py`;
  - `qt/aqt/{main,profiles,taskman,tts,__init__}.py`;
  - `docs-site/manual/syncing.mdx`, `docs-site/manual/files.mdx`, `docs-site/addons/command-line-use.mdx` e `docs-site/addons/background-ops.mdx`.
- **No PyPI:** [anki 26.11](https://pypi.org/project/anki/26.11/), [aqt 26.11](https://pypi.org/project/aqt/26.11/) e [Pillow 13.0.0](https://pypi.org/project/pillow/13.0.0/).
- **A pesquisa irmã:** [`docs/pesquisas/ponte-ler-a-colecao.md`](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1122/docs/pesquisas/ponte-ler-a-colecao.md), na branch `research/ponte-1122`, commit `1003841a`.
