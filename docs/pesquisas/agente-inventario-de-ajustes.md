# Inventário dos ajustes de hoje: o que existe, onde mora, o que dá para desfazer

Pesquisa do ticket #1047, do mapa #1035. A pergunta: quais ajustes uma pessoa muda hoje, e, para cada um, nome na tela, lugar, onde fica guardado, padrão, dependência, se volta sem perda e se a Boas-vindas o grava. Fonte única: o código no commit `28ba6985` (`origin/main`), lido em 10/12/2026. Cada linha cita o arquivo. Nenhum dado do dono foi usado.

## Resposta curta

- **Hoje há 27 ajustes que a pessoa muda pela tela** (cada Idioma contado uma vez). Ficam no `chrome.storage.local`, na pasta `user_files` do complemento, num arquivo do sistema (Abrir o Anki com o computador) ou na Nuvem (a chave da OpenAI com a Conta, e o ranking).
- **Sem contar a chave da OpenAI e o ranking, nenhum ajuste sobe para a Nuvem.** O ADR 0002 faz isso de propósito. Um segundo computador começa do padrão de fábrica em tudo: Ajustes de envio, atalhos, tema, mineração automática e teto do mês.
- **11 dos 27 ajustes só funcionam com a Conexão com o Anki** (os marcados com A). Isso quer dizer o Anki instalado, o complemento instalado e o navegador pareado. Sem ela, a mineração automática não minera nada (ONB-10) e a Frente não muda.
- **Quase tudo volta sem perda. Seis casos não voltam:**
  1. **Trocar ou apagar a chave da OpenAI.** A tela só mostra os 4 últimos caracteres. Quem não guardou a chave antiga tem de criar outra na OpenAI. Com a Conta, apagar tira a chave de todos os computadores.
  2. **Trocar a Frente.** A Conexão reescreve o modelo do tipo de nota: frente, verso e CSS. Uma edição feita à mão nesse modelo no Anki se perde.
  3. **Sair de Iniciante com a Frente em Produção.** A Frente cai para "Frase com áudio". Voltar a Iniciante não traz Produção de volta.
  4. **Baixar o limite diário da mineração automática abaixo da contagem de hoje.** A contagem de hoje é cortada no novo limite.
  5. **A permissão `nativeMessaging`, depois de dada.** O produto não tem como tirá-la. Só pela página `chrome://extensions`.
  6. **A chave do Gemini, depois de salva.** Dá para trocá-la, mas não apagá-la: a tela recusa o campo vazio.
- **A Boas-vindas grava 12 dos 27 ajustes.** São eles: dois dos três atalhos, a Conta, o pareamento, o abridor, a chave da OpenAI, o login do ChatGPT, o modelo, a mineração automática (ligada e limite), o Nível, o ranking do grupo e a chave do Gemini. Os outros ficam espalhados em quatro lugares: Configurações, Conexão com o Anki › Ajustes, Custos e popup.

Legenda da coluna **Fora**, que marca o que pede algo fora do produto:

| Sigla | O que pede |
|---|---|
| **A** | Instalar o Anki e o complemento, e parear |
| **C** | Entrar na Conta (Google) |
| **K** | A chave da OpenAI ou um login do ChatGPT Plus/Pro (a IA dos cartões) |
| **P** | Uma permissão do Chrome |
| **G** | A chave do Gemini (fora da lista do ticket, mas também vem de fora) |

Na coluna **BV**, o número é o passo da Boas-vindas que grava o ajuste, contado na ordem de `PASSOS` em `lib/configuracao.js`. Um traço (—) quer dizer que nenhum passo grava o ajuste.

## 1. Painel › Configurações

Os cartões dessa área ficam em `SECOES_DE_CONFIGURACOES` (`painel/painel-shell.js`). Os textos estão em `lib/voz/catalogo-configuracoes.js`.

| # | Ajuste (nome na tela) | Onde fica | Padrão | Depende de | Volta sem perda? | BV | Fora |
|---|---|---|---|---|---|---|---|
| 1 | **Entrar com Google** / **Sair da conta** (CFG-06, CFG-23), no cartão Conta Google | `pm_user_info`, `pm_firebase_auth` e as credenciais da `Sincronizacao`. Com a Conta, as Frases sobem para a Nuvem (`usuarios/{uid}/frases`, ADR 0002). | sem conta | — | Sim. Ao sair, as Frases continuam neste computador (CFG-26; `logout` em `painel/painel.js`). Entrar de novo pede o login outra vez. | 3 (opcional) | C |
| 2 | **Minerar legenda** (CFG-11), no cartão Atalhos | `pm_atalho_legenda` | `Alt+S` | Não pode repetir o atalho de outra ação (CFG-19, CFG-47). | Sim. **Restaurar atalhos padrão** (CFG-21) volta os três atalhos ao padrão. Um atalho próprio de antes tem de ser gravado de novo. | 2 | — |
| 3 | **Minerar seleção** (CFG-11) | `pm_atalho` | nenhum (`null`) | idem | idem | 2 (é ele que conclui o passo) | — |
| 4 | **Reportar** (CFG-11) | `pm_atalho_reportar` | `Alt+R` | idem | idem | — (o passo 2 só mostra os dois de minerar: `Atalhos.DE_MINERAR`) | — |
| 5 | **Chave da OpenAI**: **Conferir e salvar**, **Trocar chave**, **Apagar chave** (CFG-35), no cartão IA dos cartões | A chave em si fica no complemento, em `user_files/chaves/openai.json` (`complemento/chaves.py`). A extensão guarda só uma marca: `pm_chave_openai`, com os 4 últimos caracteres e a versão (`lib/chave-da-openai.js`). Com a Conta, a chave também vai para a Nuvem, em `usuarios/{uid}/segredos/openai` (`complemento/nuvem_da_chave.py`). | sem chave | A Conexão ligada, que é quem confere e guarda a chave (CFG-35.erroSemConexao). A Conta decide se a chave vai para os outros computadores. | **Não por inteiro.** A tela não mostra a chave de volta. "Se não a guardou, crie outra na OpenAI" (CFG-42.legado). Com a Conta, Apagar tira a chave de todos os computadores (CFG-35.apagarCorpo). | 5 (opcional) | K, A |
| 6 | **Continuar com o ChatGPT** / **Sair do ChatGPT** (CFG-35), no mesmo cartão | `user_files/chatgpt.json` no complemento. "nunca no navegador nem na nuvem" (CFG-35.chatgptNota). | sem login | A Conexão e um plano Plus ou Pro (CFG-35.erroChatgptNaoServe). A imagem gerada sai sempre pela chave da OpenAI (CFG-35.imagem). | Sim. Sair revoga o login (`login_do_chatgpt.sair`). Voltar é entrar de novo. | 5 (opcional) | K, A |
| 7 | **Modelo dos cartões** (CFG-44), no avançado do mesmo cartão | `user_files/modelo-dos-cartoes.json` | **Automático** (`AUTOMATICO` em `complemento/modelo_dos_cartoes.py`). O modelo de fábrica é `openai.chat_model` em `engine/config.json`. | A chave da OpenAI. A lista vem dos modelos da conta da chave (`ModeloDosCartoes.da_chave`). | Sim, enquanto o modelo existir. Um modelo que sai do ar passa sozinho para o Automático (CFG-44.trocou). | 5 (o mesmo cartão: `CartaoDaIA.montar` em `painel/painel-boas-vindas.js`) | K, A |
| 8 | **Chave do Gemini** (CFG-15) | `geminiApiKey` (`painel/painel-chave.js`) | vazia | — | **Só troca.** Não existe botão de apagar, e o campo vazio é recusado (CFG-16.vazia). | 8 (opcional) | G |
| 9 | **Conectar** a Conexão com o Anki, com o código que aparece no Anki (ANK-05) | Na extensão: IndexedDB `pm-pareamento` (`lib/pareamento.js`) e `pm_anki_ja_conectou`. No complemento: `user_files/pareamento.json`. | não pareado | O Anki e o complemento instalados e abertos. Cabem no máximo 5 navegadores (`MAXIMO_DE_NAVEGADORES` em `complemento/pareamento.py`). | Sim. **Desconectar navegadores** (ANK-02, na janela do complemento) desfaz todos de uma vez. Parear de novo pede um código novo, que vale por 5 minutos. | 4 | A |
| 10 | **Abrir o Anki sozinho** (o abridor; passo `abridor` dos passos da Conexão) | A permissão opcional `nativeMessaging` (`manifest.json`; pedida no clique, ADR 0029/0038). A recusa "Agora não" fica em `pm_abridor` (`lib/abridor.js`). | sem permissão | A Conexão, já instalada. | **A permissão não volta pela tela.** O código não chama `chrome.permissions.remove`; só a página `chrome://extensions` tira a permissão. "Agora não" pode ser revisto: dar a permissão limpa a marca (`painel/painel-conexao-passos.js`). | 4 (dentro do passo) | P, A |
| 11 | **Abrir o Anki com o computador** (CFG-36, CFG-37), no cartão Conexão com o Anki | O item de login do sistema: um arquivo em `~/Library/LaunchAgents` no Mac, ou na pasta Startup do Windows (`complemento/item_de_login.py`, rota `/abrir-com-o-computador`). "Só vale neste computador" (CFG-40). | desligado (o item é um arquivo que só nasce ao ligar) | A Conexão ligada e o caminho do Anki conhecido (CFG-39.semAnki). Só existe no Mac e no Windows. | Sim. Desligar apaga o arquivo. | — | A |
| 12 | **Perfil do Anki** (CFG-43) | `user_files/perfil.json` | O perfil aberto no primeiro contato (`PerfilFixo.marcar_se_falta`) | A Conexão ligada. "Os cartões só entram neste perfil." | Sim | — | A |
| 13 | **Tema**: Escuro/Claro (CFG-29, CFG-30), no cartão Aparência | `pm_tema`, com uma cópia em `localStorage` (`veio/tema.js`). "Só neste computador." | escuro (`TEMA_PADRAO`) | — | Sim | — | — |

## 2. Painel › Conexão com o Anki

### Ajustes de envio (BRG-07), um conjunto por Idioma (en, ru)

Todos ficam na chave `ankiBridgePresets` (`lib/ajustes-de-envio.js`). Eles valem para os Envios seguintes. Os cartões que já entraram no Anki não mudam, com uma exceção: a Frente. A tela fica em `painel/painel-ajustes.js` e `painel/painel-anki-estilo.js`. Os textos estão em `lib/voz/catalogo-anki.js` e `lib/voz/catalogo-nivel.js`.

| # | Ajuste | Padrão (en / ru) | Valores | Depende de | Volta sem perda? | BV | Fora |
|---|---|---|---|---|---|---|---|
| 14 | **Baralho** | `PerpetualMiner::Inglês` / `PerpetualMiner::Russo`. Em branco, volta ao padrão (BRG-07.baralhoEmBranco). | texto | A mineração automática lê deste Baralho as palavras que a pessoa já conhece (`lib/vocabulario-da-mineracao.js`). Trocar para um Baralho vazio faz a mineração achar que a pessoa não conhece nada. | Sim. Os cartões já enviados ficam no Baralho antigo. | — | — |
| 15 | **Imagens**: Foto do Openverse / Gerada por IA | Foto do Openverse (`IMAGENS.FOTO_REAL`, `'1'`) | `'1'`, `'2'` | Gerada por IA pede a chave da OpenAI. Sem a chave, o cartão sai com foto real ou sem imagem gerada (CFG-35.semChave). | Sim | — | K (para Gerada por IA) |
| 16 | **Sotaque da palavra** | `com` / `ru` | en: `com`, `co.uk`, `com.au`, `co.in`, `ca`, `ie`, `co.za`; ru: `ru` | Ouvir a amostra pede a Conexão | Sim | — | — |
| 17 | **Sotaque da frase** | `co.uk` / `ru` | idem | idem | Sim | — | — |
| 18 | **Voz de reserva**: OpenAI, pela chave / Sem reserva | OpenAI (`RESERVAS[0]`) | `openai`, `nenhuma` | A chave da OpenAI. Com Sem reserva, se o Google falhar, o cartão não entra (BRG-07.reservaNotaNenhuma). | Sim | — | K |
| 19 | **Nível** (BRG-42) | Iniciante | `iniciante`, `intermediario`, `avancado` | A mineração automática lê o Nível (`background.js`, `nivel:`). A Frente Produção só existe no Iniciante. | **Quase.** Sair de Iniciante com a Frente em Produção leva a Frente para "Frase com áudio" (`ajustarAoNivel` em `painel/painel-anki-estilo.js`). Voltar ao Iniciante não traz Produção de volta. | 7 (opcional; pelo quiz, por Idioma ligado: `painel/painel-boas-vindas-nivel.js`) | — |
| 20 | **Frente** (BRG-44) | Frase com áudio | `frase_com_audio`, `ouvir_primeiro`, `lacuna`, `producao` (só no Iniciante), `ditado`, `criacao` | A Conexão ligada e o Anki pronto (BRG-44.semConexao, BRG-44.ankiOcupado). | **Com ressalva.** "Todos os cartões em {idioma} mudam na hora" (BRG-44.nota): `POST /anki/card-front` reescreve frente, verso e CSS do modelo do tipo de nota (`complemento/tipo_de_nota.trocar_a_frente` → `cartoes_do_anki.trocar_o_modelo`). A Frente antiga reescreve de novo, sem apagar nota, mas uma edição à mão no modelo se perde. Um tipo com mais de um modelo é recusado (BRG-44.tipoMexido). | — | A |
| 21 | **Usar um tipo que já tenho** (BRG-45; `tipoProprio`) | não (usa o tipo pronto) | Um tipo de nota do Anki e um mapa de partes para campos. Frase e Resposta são obrigatórias (`PARTES_OBRIGATORIAS`). | A Conexão, para listar os tipos (`PedidoAoAnki.tiposDeNota`). | Sim. **Usar o pronto** (BRG-45.usarOPronto) | — | A |

### Custos

| # | Ajuste | Onde fica | Padrão | Depende de | Volta sem perda? | BV | Fora |
|---|---|---|---|---|---|---|---|
| 22 | **Teto do mês** (BRG-41), na aba Custos | `user_files/teto-do-mes.json` (`complemento/teto_do_mes.py`). Vale por computador, não por Conta (ADR 0059). | `TETO_PADRAO = 10.0` (US$). O máximo é `TETO_MAXIMO = 1_000_000.0`. | A Conexão ligada. Aos 100%, o Envio pausa (BRG-41.cheio). | Sim | — | A |
| 23 | **Mostrar custos com 4 casas** (BRG-32), em Custos › Avançado | `pm_anki_quatro_casas` (`painel/painel-anki.js`) | desligado | — | Sim | — | — |
| 24 | **Mostrar IDs dos envios** (BRG-32) | `pm_anki_ids_dos_envios` | desligado | — | Sim | — | — |

## 3. Popup

| # | Ajuste | Onde fica | Padrão | Depende de | Volta sem perda? | BV | Fora |
|---|---|---|---|---|---|---|---|
| 25 | **Mineração automática**, ligada por Idioma (en, ru) e com **limite por dia** (POP-10, POP-14, POP-15) | `pm_auto_miner_settings` (`lib/mineracao-do-dia.js`) | Desligada; 20 por dia (`LIMITE_PADRAO`), entre 1 e 100 (`LIMITE_MAXIMO`) | A Conexão, que diz quais palavras a pessoa já conhece (ONB-10). Também o Baralho e o Nível dos Ajustes de envio. Os Termos vêm da IA dos cartões (`/ia/termos`); sem ela, a rota recusa e a resposta é `null` (`lib/termos-da-linha.js`). | **Quase.** Baixar o limite abaixo da contagem de hoje corta a contagem de hoje no novo limite (`normalizarDiario`). | 6 (opcional) | A |

O popup não tem outro ajuste (`popup/popup.js`).

## 4. Overlay, Minerar de uma foto, relato e ranking

O overlay (`overlay/overlay.js`, `content.js`) não tem ajuste próprio. Ele obedece aos atalhos 2 a 4 e não grava nada no `chrome.storage`.

| # | Ajuste | Onde aparece | Onde fica | Padrão | Depende de | Volta sem perda? | BV | Fora |
|---|---|---|---|---|---|---|---|---|
| 26 | **Título do livro** (FOT-22) | Minerar de uma foto (`bookreader/bookreader.js`) | `bookTitleDefault` | vazio | — | Sim | — | — |
| 27 | **Aparecer no ranking do grupo** (ONB-24.topar) | Só no quiz do passo Nível (`painel/painel-boas-vindas-ranking.js`) | Nuvem, coleção `ranking` (`lib/ranking.js`). Nome, foto, nível e melhor sequência ficam visíveis para quem tem Conta (ONB-24.topouNota, ADR 0020). | fora | A Conta | Sim. Desmarcar apaga o registro (`nuvem.sair`). | 7 (opcional) | C |

## 5. Ajustes sem tela (só em arquivo ou no código)

| Ajuste | Onde fica | Valor | Quem muda |
|---|---|---|---|
| Atualização automática do complemento | `ATUALIZACAO_AUTOMATICA = True` em `complemento/configuracao.py`; o registro fica em `user_files/atualizacao.json` (ADR 0018) | ligada | Ninguém pela tela |
| Prompts do dono | `user_files/prompts/<nome>.txt`. Um arquivo com o nome de um prompt vale no lugar do padrão (`complemento/motor_do_envio.prompt_do_dono`). | nenhum | Só quem edita a pasta à mão |
| Configuração do motor | `engine/config.json`, `engine/estilos.json` (no pacote) | — | Ninguém: a atualização reescreve |

## 6. O que não é ajuste, mas aparece perto

- **Ações sem volta:**
  - **Apagar todas as frases** (CFG-17, CFG-24, na Zona de perigo). Apaga as Frases deste computador e, com a Conta, as de todos. A chave da OpenAI vai junto. Só roda com a Conexão respondendo (ADR 0010).
  - **Apagar chave** (ver o ajuste 5).
  - **Desconectar navegadores** (ver o ajuste 9).
- **Marcas de uma vez só**, que nenhuma tela desfaz:
  - `pm_plano_do_chatgpt_avisado`: o aviso do plano (ADR 0030).
  - `pm_relato_consentido`: o "Entendi" do relato (REL-03, `lib/relato-gravado.js`).
  - `pm_conexao_atualizada_vista`.
  - `pm_boas_vindas`: o progresso e o `lembreteOculto` do "Ocultar" (ONB-15, `lib/configuracao.js`).
- **Não é guardado:** o som do quiz é só um interruptor em memória (`lib/som-do-quiz.js`). Os filtros da lista de Frases também não são gravados: nenhum `storage.set` foi achado em `painel/`.

## 7. Boas-vindas: o que cada passo grava

| Passo | Grava | Ajustes do inventário |
|---|---|---|
| 1 `minerar` | Uma Frase. Não é ajuste. | — |
| 2 `atalho` | Minerar legenda e Minerar seleção | 2, 3 |
| 3 `conta` (opcional) | O login | 1 |
| 4 `anki` | O pareamento e, se a pessoa quiser, a permissão do abridor | 9, 10 |
| 5 `ia` (opcional) | A chave da OpenAI ou o login do ChatGPT, e o modelo | 5, 6, 7 |
| 6 `automatica` (opcional) | Ligada por Idioma e o limite | 25 |
| 7 `nivel` (opcional) | O Nível de cada Idioma ligado, e o ranking | 19, 27 |
| 8 `chave` (opcional) | A chave do Gemini | 8 |
| 9 `envio` | Nada. Só lê os Ajustes de envio e manda o primeiro cartão (`painel/painel-boas-vindas-envio.js`). | — |

Nenhum passo grava os ajustes 4, 11 a 18, 20 a 24 e 26. O 12 nasce sozinho no primeiro contato.

## 8. Os três grupos

Critério: um prompt configura sozinho o que é só um valor dentro do produto (sem segredo, login, permissão ou gasto novo). Pede gesto o que traz algo de fora, mostra algo a outras pessoas ou autoriza gasto. "Quase ninguém muda" é leitura do código, não medição: o produto não mede uso.

### Um prompt pode configurar sozinho

- **Mineração automática:** ligada por Idioma e o limite por dia (25). Só funciona com a Conexão já pareada.
- **Ajustes de envio:**
  - Nível (19)
  - Baralho (14)
  - Imagens (15), quando a chave já existe
  - Sotaques (16, 17)
  - Voz de reserva (18)
  - Frente (20). Antes, avisar que ela muda todos os cartões do Idioma na hora.
- **Modelo dos cartões** (7), quando a chave já existe.
- **Tema** (13).
- **Atalhos** (2 a 4). O valor é só um dado, mas a combinação de teclas é escolha da pessoa: o prompt precisa que ela diga qual quer.
- **Perfil do Anki** (12), escolhido entre os perfis que a Conexão lista.
- **Título do livro** (26).

### Pede um gesto da pessoa

- **Instalar o Anki e o complemento, e parear** com o código mostrado no Anki (9).
- **Dar a permissão `nativeMessaging`** (10). O Chrome só pede dentro de um clique (ADR 0029).
- **Entrar na Conta** (1). É um OAuth do Google (`chrome.identity`).
- **Colar a chave da OpenAI ou entrar no ChatGPT** (5, 6). Também Trocar e Apagar a chave, que não voltam.
- **Colar a chave do Gemini** (8).
- **Teto do mês** (22). Autoriza gasto em dinheiro da pessoa.
- **Aparecer no ranking do grupo** (27). Mostra nome e foto a outras contas.
- **Abrir o Anki com o computador** (11). Volta, mas escreve um arquivo no sistema operacional.
- **Usar um tipo que já tenho** (21). Só a pessoa sabe que tipo e que campos quer.

### Quase ninguém muda (candidatos a sair da tela)

- **Mostrar custos com 4 casas** (23) e **Mostrar IDs dos envios** (24). São diagnóstico e já ficam em "Avançado".
- **Voz de reserva** (18). O padrão já é o seguro: só recusa o cartão quando o Google falha.
- **Sotaques do russo** (16, 17). Um valor só (`ru`): não há escolha.
- **Título do livro** (26). Só preenche um campo.
- **Atalho Reportar** (4). É o único que não está na Boas-vindas.
- **Modelo dos cartões** (7). O Automático já troca sozinho quando um modelo sai do ar.

## O que isto muda no mapa #1035

- **Torna concreto parte do item "O agente que age sozinho ao acompanhar o caminho da pessoa"**, em `## Not yet specified`:
  - A lista "um prompt pode configurar sozinho" é o conjunto de ajustes que o agente pode mudar sem gesto.
  - A lista "pede um gesto" é o que ele só pode pedir.
- **Um agente que configura precisa da Conexão ligada para quase tudo.** Sem o complemento, sobram só o tema, os atalhos, o título do livro e os Ajustes de envio guardados. Esses Ajustes guardados só fazem efeito num Envio, que precisa da Conexão.
- **Ticket novo possível (não foi criado):** um "Desfazer" do agente precisaria guardar antes o que hoje se perde. Os casos são:
  - o modelo do tipo de nota editado à mão, antes de trocar a Frente;
  - a Frente Produção, antes de mudar o Nível;
  - a contagem do dia, antes de baixar o limite.

  Também não existe saída da permissão `nativeMessaging`, nem botão para apagar a chave do Gemini.
- **Ticket novo possível (não foi criado):** os ajustes não acompanham a Conta (ADR 0002). Um agente que "configura uma vez" teria de configurar de novo em cada computador, ou a decisão do ADR 0002 teria de ser revista.
