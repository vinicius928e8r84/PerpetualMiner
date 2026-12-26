# O trecho que prova cada fato

Feito por `montar.js` a partir de `fontes/provas.json`. O teste falha se um trecho sumir do arquivo.

| Prova | Arquivo | Trecho |
|---|---|---|
| anki-do-computador | `README.md` | um complemento que roda dentro do Anki do seu computador |
| anki-minimo | `README.md` | Anki 2.1.50 ou mais novo |
| atalho-copia | `lib/voz/catalogo.js` | 'MIN-01': 'Frase minerada e copiada' |
| atalho-na-selecao | `lib/voz/catalogo-boas-vindas.js` | O mesmo atalho serve para vídeos e para páginas. |
| atalho-padrao | `lib/atalhos.js` | label: 'Alt+S' |
| atalho-troca | `lib/voz/catalogo-boas-vindas.js` | troque por outra combinação de teclas ou por um botão extra do mouse |
| audio | `complemento/configuracao.py` | VOZ_BASE = "https://translate.google. |
| auto-desligada | `lib/mineracao-do-dia.js` | enabled: false, dailyLimit: LIMITE_PADRAO |
| auto-duvida | `.agents/skills/verify-perpetualminer/features/mineracao-automatica.md` | auto-ia the AI is asked only when the code is in doubt |
| auto-limite-max | `lib/mineracao-do-dia.js` | LIMITE_MAXIMO = 100 |
| auto-limite-min | `lib/mineracao-do-dia.js` | LIMITE_MINIMO = 1; |
| auto-precisa-do-anki | `lib/voz/catalogo-boas-vindas.js` | Nada é minerado com a Conexão com o Anki desligada: é ela que diz quais palavras você já conhece. |
| auto-uma-nova | `lib/voz/catalogo-boas-vindas.js` | as legendas com uma palavra que você ainda não conhece são mineradas sozinhas, até um limite por dia |
| busca | `lib/voz/catalogo.js` | 'PAI-23': 'Buscar nas frases' |
| captura-1 | `docs/loja/LEIA-ME.md` | legenda de um vídeo com o overlay e o aviso "Frase minerada e copiada" |
| captura-2 | `docs/loja/LEIA-ME.md` | painel de estudos, lista de Frases |
| captura-3 | `docs/loja/LEIA-ME.md` | minerar de uma foto, com as frases lidas |
| captura-4 | `docs/loja/LEIA-ME.md` | Configurações (atalhos, chave do Gemini, aparência) |
| captura-5 | `docs/loja/LEIA-ME.md` | popup da barra, com o contador da mineração automática do dia |
| chatgpt | `lib/voz/catalogo-configuracoes.js` | chatgptSelo: 'Plus ou Pro', chatgptCorpo: 'Use o seu plano em vez de pagar por cartão.' |
| chrome-minimo | `manifest.json` | "minimum_chrome_version": "110" |
| codigo-aberto | `LICENSE.md` | GNU AFFERO GENERAL PUBLIC LICENSE |
| codigo-ankiweb | `lib/ankiweb.js` | codigo: '1108882947' |
| colar-e-txt | `lib/voz/catalogo-envio.js` | arquivoAjuda: 'Importar um .txt com uma frase por linha' |
| conectar | `lib/voz/catalogo-nivel.js` | botao: 'Conectar', digite: 'Digite o código que apareceu no Anki' |
| conta-google | `lib/voz/catalogo-configuracoes.js` | ajuda: 'Suas frases em qualquer computador', semConta: 'Sem conta, elas ficam só neste computador.' |
| contexto-guardado | `lib/contexto-do-site.js` | titulo: ['.ytp-title-link' |
| custos | `lib/voz/catalogo-anki.js` | periodo: 'Período' |
| data-guardada | `background.js` | new Date().toLocaleDateString('pt-BR') |
| en-avancado | `engine/prompts/en_avancado.txt` | written in English. Do not provide translations or explanations in Portuguese |
| en-intermediario | `engine/prompts/en_intermediario.txt` | are written in BRAZILIAN PORTUGUESE, for an intermediate |
| envio | `README.md` | Selecione as frases e clique em Enviar ao Anki. |
| extensao-id | `docs/adr/0021-id-fixo-da-extensao-pela-key-do-manifest.md` | ohpoogiccjmdgilgegholdidgfhjkadf |
| filtros | `lib/voz/catalogo.js` | 'PAI-25': { fonte: 'Fonte', idioma: 'Idioma', ordem: 'Ordem' } |
| foto-chave | `lib/voz/catalogo.js` | aviso: 'Para ler fotos, adicione sua chave do Gemini em Configurações.' |
| foto-envio | `bookreader/leitura-do-gemini.js` | generativelanguage.googleapis.com |
| foto-escolha | `lib/voz/catalogo.js` | Tire uma foto da página com as Marcações e escolha quais frases minerar. |
| foto-marcacao | `bookreader/leitura-do-gemini.js` | transcreva APENAS os trechos que foram marcados manualmente pelo leitor |
| fotos-ankiweb | `docs/ankiweb/LEIA-ME.md` | o Cartão iniciante, o Cartão de russo e o painel |
| frentes | `lib/voz/catalogo-nivel.js` | fraseComAudio: 'Frase com áudio', ouvirPrimeiro: 'Ouvir primeiro', lacuna: 'Lacuna' |
| idiomas | `lib/mineracao-do-dia.js` | IDIOMAS_DA_MINERACAO = Object.freeze(['en', 'ru']) |
| imagem | `lib/voz/catalogo-anki.js` | Quando não acha uma foto boa, gera uma por IA, e aí tem custo. |
| imagem-openverse | `complemento/configuracao.py` | OPENVERSE_BASE = "https://api.openverse.org" |
| iniciante | `README.md` | O Iniciante traz a pronúncia escrita em português, a tradução palavra por palavra com as cores ligando cada par, a tradução natural e o contexto da cena. |
| instalar-pelo-codigo | `lib/voz/catalogo-boas-vindas.js` | No Anki, abra Ferramentas › Extensões › Obter extensões, cole o código {codigo} e reinicie o Anki. |
| instalar-pelo-painel | `lib/voz/catalogo-boas-vindas.js` | baixar: 'Baixar a Conexão com o Anki' |
| issues | `preview/site/sobre.html` | github.com/vinicius928e8r84/PerpetualMiner |
| licenca | `preview/site/sobre.html` | licença AGPL-3.0 |
| marcar-palavra | `lib/voz/catalogo-nivel.js` | Clique na palavra da frase que o cartão vai ensinar |
| menu | `background.js` | contexts: ['selection'] |
| nao-mexe-no-que-existe | `docs/adr/0015-um-tipo-de-nota-por-idioma-que-so-se-cria.md` | are never renamed, converted or deleted |
| niveis | `lib/voz/catalogo-anki.js` | iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' |
| nivel-definicao | `README.md` | O Intermediário e o Avançado trocam a tradução por uma definição e outro exemplo. |
| opcionais | `preview/site/sobre.html` | são opcionais |
| openai-paga | `lib/voz/catalogo-configuracoes.js` | chaveCorpo: 'Você paga à OpenAI pelo uso, direto na sua conta.' |
| openai-texto | `README.md` | Escreve o texto do cartão com um modelo da OpenAI. |
| outros-sites | `README.md` | Em outro player ela procura a legenda pelos seletores comuns, e pode não achar. |
| por-dia | `lib/voz/catalogo.js` | 'PAI-11': { hoje: 'hoje', ontem: 'ontem' |
| privacidade | `preview/site/sobre.html` | não tem anúncios, não vende dados e não tem rastreadores |
| ru-avancado | `engine/prompts/ru_avancado.txt` | is written in Russian, as a |
| ru-iniciante | `engine/prompts/ru_iniciante.txt` | The learner is a Brazilian Portuguese speaker. |
| ru-intermediario | `engine/prompts/ru_intermediario.txt` | is written in English. No |
| sem-chave-sem-imagem | `lib/voz/catalogo-configuracoes.js` | Sem a chave da OpenAI, o cartão sai com foto real ou sem imagem gerada. |
| sem-extensao-nada | `README.md` | roda dentro do Anki do seu computador e atende a extensão |
| sites | `README.md` | A extensão tem leitura própria para YouTube, Netflix, Prime Video, Max e Kinopoisk. |
| tela-em-portugues | `README.md` | A tela é em português do Brasil. |
| teto-pausa | `lib/voz/catalogo-anki.js` | O teto do mês chegou. O Envio fica pausado até você subir o teto ou o mês virar. |
| teto-valor | `complemento/teto_do_mes.py` | TETO_PADRAO = 10.0 |
| tipo-por-idioma | `engine/estilos.json` | "tipo_de_nota": "PerpetualMiner Inglês" |
