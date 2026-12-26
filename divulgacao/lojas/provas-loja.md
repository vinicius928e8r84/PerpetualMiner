# A prova de cada frase: Chrome Web Store

Feito por `montar.js` a partir de `fontes/`. Cada frase tem o arquivo do app que a prova e o trecho para procurar nele.

## Chrome Web Store, português

| Onde | Frase | Prova |
|---|---|---|
| título | PerpetualMiner: frases de vídeos e livros para o Anki | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (envio) |
| resumo | Guarde a frase da legenda, da página ou da foto de um livro e faça um cartão do Anki com ela. Para estudar inglês e russo. | `lib/voz/catalogo.js` (atalho-copia)<br>`background.js` (menu)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (envio)<br>`lib/mineracao-do-dia.js` (idiomas) |
| descrição | Apareceu uma frase boa no vídeo? | pergunta, não promete nada |
| descrição | Aperte Alt+S. | `lib/atalhos.js` (atalho-padrao) |
| descrição | Ela fica guardada no seu painel, com o nome do vídeo e o dia. | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/contexto-do-site.js` (contexto-guardado)<br>`background.js` (data-guardada) |
| descrição | Depois, se quiser, você faz um cartão do Anki com ela. | `README.md` (envio) |
| descrição | O cartão tem explicação, áudio e imagem. | `README.md` (openai-texto)<br>`complemento/configuracao.py` (audio)<br>`lib/voz/catalogo-anki.js` (imagem) |
| descrição | Vídeo: o atalho guarda e copia a legenda que está na tela. | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/atalhos.js` (atalho-padrao) |
| descrição | Funciona no YouTube, na Netflix, no Prime Video, na Max e no Kinopoisk. | `README.md` (sites) |
| descrição | Em outros sites, pode não achar a legenda. | `README.md` (outros-sites) |
| descrição | Página: selecione um texto e aperte o mesmo atalho, ou clique com o botão direito. | `lib/voz/catalogo-boas-vindas.js` (atalho-na-selecao)<br>`background.js` (menu) |
| descrição | Livro de papel: marque as frases, tire uma foto e escolha quais guardar. | `bookreader/leitura-do-gemini.js` (foto-marcacao)<br>`lib/voz/catalogo.js` (foto-escolha) |
| descrição | Para isso, você usa a sua chave do Gemini. | `lib/voz/catalogo.js` (foto-chave) |
| descrição | Lista pronta: cole as frases ou abra um arquivo .txt, com uma frase por linha. | `lib/voz/catalogo-envio.js` (colar-e-txt) |
| descrição | As frases aparecem por dia, com busca e filtros por idioma e por fonte. | `lib/voz/catalogo.js` (por-dia)<br>`lib/voz/catalogo.js` (busca)<br>`lib/voz/catalogo.js` (filtros) |
| descrição | Clique na palavra que você quer aprender, e o cartão ensina essa palavra. | `lib/voz/catalogo-nivel.js` (marcar-palavra) |
| descrição | Escolha o nível: Iniciante, Intermediário ou Avançado. | `lib/voz/catalogo-anki.js` (niveis) |
| descrição | O Iniciante traz a tradução em português. | `README.md` (iniciante) |
| descrição | O Avançado explica tudo no idioma que você estuda. | `engine/prompts/en_avancado.txt` (en-avancado)<br>`engine/prompts/ru_avancado.txt` (ru-avancado) |
| descrição | No russo, o Intermediário explica em inglês. | `engine/prompts/ru_intermediario.txt` (ru-intermediario) |
| descrição | Escolha a frente: ver a frase, ouvir primeiro, completar a lacuna e outras. | `lib/voz/catalogo-nivel.js` (frentes) |
| descrição | Você precisa do Anki 2.1.50 ou mais novo e da Conexão com o Anki, um complemento que roda no seu computador. | `README.md` (anki-minimo)<br>`README.md` (anki-do-computador) |
| descrição | O painel mostra como instalar. | `lib/voz/catalogo-boas-vindas.js` (instalar-pelo-painel) |
| descrição | Vem desligada. | `lib/mineracao-do-dia.js` (auto-desligada) |
| descrição | Ligada, ela guarda sozinha as legendas com uma palavra que você ainda não conhece. | `lib/voz/catalogo-boas-vindas.js` (auto-uma-nova) |
| descrição | Você escolhe o limite por dia, de 1 a 100 em cada idioma. | `lib/mineracao-do-dia.js` (auto-limite-min)<br>`lib/mineracao-do-dia.js` (auto-limite-max) |
| descrição | Precisa da Conexão com o Anki, que diz quais palavras você já conhece. | `lib/voz/catalogo-boas-vindas.js` (auto-precisa-do-anki) |
| descrição | Para guardar legendas e textos, você não precisa de conta nem de chave. | `preview/site/sobre.html` (opcionais) |
| descrição | Para fazer cartões, você usa a sua chave da OpenAI, que cobra pelo uso, ou o seu plano ChatGPT Plus ou Pro. | `lib/voz/catalogo-configuracoes.js` (openai-paga)<br>`lib/voz/catalogo-configuracoes.js` (chatgpt) |
| descrição | Sem a chave, o cartão pode sair sem imagem. | `lib/voz/catalogo-configuracoes.js` (sem-chave-sem-imagem) |
| descrição | O gasto da chave tem um teto por mês. | `lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | Ele vem em US$ 10, e você pode mudar. | `complemento/teto_do_mes.py` (teto-valor)<br>`lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | Quando chega no teto, o envio pausa. | `lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | As frases ficam no seu computador. | `lib/voz/catalogo-configuracoes.js` (conta-google) |
| descrição | Se você entrar com o Google, elas vão também para a nuvem e aparecem nos seus outros computadores. | `lib/voz/catalogo-configuracoes.js` (conta-google) |
| descrição | A foto do livro vai para o Gemini, do Google. | `bookreader/leitura-do-gemini.js` (foto-envio) |
| descrição | Para fazer o cartão, a frase vai para a OpenAI e para a voz do Google Tradutor. | `README.md` (openai-texto)<br>`complemento/configuracao.py` (audio) |
| descrição | Na dúvida sobre uma palavra, a mineração automática pergunta à OpenAI. | `.agents/skills/verify-perpetualminer/features/mineracao-automatica.md` (auto-duvida) |
| descrição | Sem anúncios, sem rastreadores e sem venda de dados. | `preview/site/sobre.html` (privacidade) |
| descrição | Os idiomas de estudo são inglês e russo. | `lib/mineracao-do-dia.js` (idiomas) |
| descrição | As telas são em português do Brasil. | `README.md` (tela-em-portugues) |
| descrição | Você precisa do Chrome 110 ou mais novo. | `manifest.json` (chrome-minimo) |
| descrição | O código é aberto: https://github.com/vinicius928e8r84/PerpetualMiner | `LICENSE.md` (codigo-aberto)<br>`preview/site/sobre.html` (issues) |
| legenda | Gostou da frase? Alt+S, e ela está guardada. | `docs/loja/LEIA-ME.md` (captura-1)<br>`lib/atalhos.js` (atalho-padrao) |
| legenda | Todas as suas frases num lugar só, dia por dia. | `docs/loja/LEIA-ME.md` (captura-2)<br>`lib/voz/catalogo.js` (por-dia) |
| legenda | Marque no livro, tire a foto e escolha as frases. | `docs/loja/LEIA-ME.md` (captura-3)<br>`lib/voz/catalogo.js` (foto-escolha) |
| legenda | Troque o atalho por outra tecla ou por um botão do mouse. | `docs/loja/LEIA-ME.md` (captura-4)<br>`lib/voz/catalogo-boas-vindas.js` (atalho-troca) |
| legenda | Ligue a mineração automática e escolha o limite do dia. | `docs/loja/LEIA-ME.md` (captura-5)<br>`lib/voz/catalogo-boas-vindas.js` (auto-uma-nova) |

## Chrome Web Store, inglês

| Onde | Frase | Prova |
|---|---|---|
| título | PerpetualMiner: sentences from videos and books to Anki | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (envio) |
| resumo | Save a sentence from subtitles, a web page or a photo of a book, then turn it into an Anki card. For learning English and Russian. | `lib/voz/catalogo.js` (atalho-copia)<br>`background.js` (menu)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (envio)<br>`lib/mineracao-do-dia.js` (idiomas) |
| descrição | Heard a great line in a video? | pergunta, não promete nada |
| descrição | Press Alt+S. | `lib/atalhos.js` (atalho-padrao) |
| descrição | It goes into your study panel, with the name of the video and the date. | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/contexto-do-site.js` (contexto-guardado)<br>`background.js` (data-guardada) |
| descrição | Later, if you want, turn it into an Anki card. | `README.md` (envio) |
| descrição | The card comes with an explanation, audio and a picture. | `README.md` (openai-texto)<br>`complemento/configuracao.py` (audio)<br>`lib/voz/catalogo-anki.js` (imagem) |
| descrição | Please note: the screens are in Brazilian Portuguese. | `README.md` (tela-em-portugues) |
| descrição | Beginner cards also explain everything in Portuguese. | `README.md` (iniciante)<br>`engine/prompts/ru_iniciante.txt` (ru-iniciante) |
| descrição | Video: the shortcut saves and copies the subtitle on screen. | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/atalhos.js` (atalho-padrao) |
| descrição | It works on YouTube, Netflix, Prime Video, Max and Kinopoisk. | `README.md` (sites) |
| descrição | On other sites it may not find the subtitle. | `README.md` (outros-sites) |
| descrição | Web page: select some text and press the same shortcut, or right-click. | `lib/voz/catalogo-boas-vindas.js` (atalho-na-selecao)<br>`background.js` (menu) |
| descrição | Paper book: mark the sentences, take a photo and pick the ones to save. | `bookreader/leitura-do-gemini.js` (foto-marcacao)<br>`lib/voz/catalogo.js` (foto-escolha) |
| descrição | This uses your own Gemini key. | `lib/voz/catalogo.js` (foto-chave) |
| descrição | Your own list: paste sentences or open a .txt file with one sentence per line. | `lib/voz/catalogo-envio.js` (colar-e-txt) |
| descrição | Sentences are listed by day, with search and filters for language and source. | `lib/voz/catalogo.js` (por-dia)<br>`lib/voz/catalogo.js` (busca)<br>`lib/voz/catalogo.js` (filtros) |
| descrição | Click the word you want to learn, and the card teaches that word. | `lib/voz/catalogo-nivel.js` (marcar-palavra) |
| descrição | Pick a level: Beginner, Intermediate or Advanced. | `lib/voz/catalogo-anki.js` (niveis) |
| descrição | English cards: Beginner and Intermediate explain in Portuguese, Advanced in English. | `README.md` (iniciante)<br>`engine/prompts/en_intermediario.txt` (en-intermediario)<br>`engine/prompts/en_avancado.txt` (en-avancado) |
| descrição | Russian cards: Beginner explains in Portuguese, Intermediate in English, Advanced in Russian. | `engine/prompts/ru_iniciante.txt` (ru-iniciante)<br>`engine/prompts/ru_intermediario.txt` (ru-intermediario)<br>`engine/prompts/ru_avancado.txt` (ru-avancado) |
| descrição | Pick the front: see the sentence, listen first, fill in the blank and more. | `lib/voz/catalogo-nivel.js` (frentes) |
| descrição | You need Anki 2.1.50 or newer and our Anki add-on, which runs on your computer. | `README.md` (anki-minimo)<br>`README.md` (anki-do-computador) |
| descrição | The panel shows you how to install it. | `lib/voz/catalogo-boas-vindas.js` (instalar-pelo-painel) |
| descrição | It is off until you turn it on. | `lib/mineracao-do-dia.js` (auto-desligada) |
| descrição | Once on, it saves subtitles that have one word you don't know yet. | `lib/voz/catalogo-boas-vindas.js` (auto-uma-nova) |
| descrição | You set the daily limit, from 1 to 100 for each language. | `lib/mineracao-do-dia.js` (auto-limite-min)<br>`lib/mineracao-do-dia.js` (auto-limite-max) |
| descrição | It needs the Anki add-on, which knows the words you have already learned. | `lib/voz/catalogo-boas-vindas.js` (auto-precisa-do-anki) |
| descrição | To save subtitles and text, you don't need an account or a key. | `preview/site/sobre.html` (opcionais) |
| descrição | To make cards, you use your own OpenAI key, billed by OpenAI as you go, or your ChatGPT Plus or Pro plan. | `lib/voz/catalogo-configuracoes.js` (openai-paga)<br>`lib/voz/catalogo-configuracoes.js` (chatgpt) |
| descrição | Without the key, a card may come without a picture. | `lib/voz/catalogo-configuracoes.js` (sem-chave-sem-imagem) |
| descrição | Spending on the key has a monthly cap. | `lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | It starts at US$ 10, and you can change it. | `complemento/teto_do_mes.py` (teto-valor)<br>`lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | When you reach it, sending pauses. | `lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | Your sentences stay on your computer. | `lib/voz/catalogo-configuracoes.js` (conta-google) |
| descrição | If you sign in with Google, they are also stored in the cloud and show up on your other computers. | `lib/voz/catalogo-configuracoes.js` (conta-google) |
| descrição | Book photos go to Google's Gemini. | `bookreader/leitura-do-gemini.js` (foto-envio) |
| descrição | To make a card, the sentence goes to OpenAI and to the Google Translate voice. | `README.md` (openai-texto)<br>`complemento/configuracao.py` (audio) |
| descrição | When automatic mining is unsure about a word, it asks OpenAI. | `.agents/skills/verify-perpetualminer/features/mineracao-automatica.md` (auto-duvida) |
| descrição | No ads, no trackers and no selling of data. | `preview/site/sobre.html` (privacidade) |
| descrição | You can study English and Russian. | `lib/mineracao-do-dia.js` (idiomas) |
| descrição | You need Chrome 110 or newer. | `manifest.json` (chrome-minimo) |
| descrição | The code is open: https://github.com/vinicius928e8r84/PerpetualMiner | `LICENSE.md` (codigo-aberto)<br>`preview/site/sobre.html` (issues) |
| legenda | Like the line? Press Alt+S to save it. | `docs/loja/LEIA-ME.md` (captura-1)<br>`lib/atalhos.js` (atalho-padrao) |
| legenda | All your sentences in one place, day by day. | `docs/loja/LEIA-ME.md` (captura-2)<br>`lib/voz/catalogo.js` (por-dia) |
| legenda | Mark the book, take a photo, pick the sentences. | `docs/loja/LEIA-ME.md` (captura-3)<br>`lib/voz/catalogo.js` (foto-escolha) |
| legenda | Change the shortcut to another key or a mouse button. | `docs/loja/LEIA-ME.md` (captura-4)<br>`lib/voz/catalogo-boas-vindas.js` (atalho-troca) |
| legenda | Turn on automatic mining and set your daily limit. | `docs/loja/LEIA-ME.md` (captura-5)<br>`lib/voz/catalogo-boas-vindas.js` (auto-uma-nova) |
