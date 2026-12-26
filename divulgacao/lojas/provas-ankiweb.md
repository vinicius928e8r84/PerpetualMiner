# A prova de cada frase: AnkiWeb

Feito por `montar.js` a partir de `fontes/`. Cada frase tem o arquivo do app que a prova e o trecho para procurar nele.

## AnkiWeb, português

| Onde | Frase | Prova |
|---|---|---|
| título | PerpetualMiner · Cartões de frases de vídeos e livros | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (envio) |
| resumo | Faz cartões do Anki com as frases em inglês e russo que você guarda de vídeos, páginas e livros. Precisa da extensão PerpetualMiner, do Chrome. | `README.md` (envio)<br>`lib/mineracao-do-dia.js` (idiomas)<br>`lib/voz/catalogo.js` (atalho-copia)<br>`background.js` (menu)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (sem-extensao-nada) |
| descrição | Este complemento precisa da extensão PerpetualMiner, do Chrome. | `README.md` (sem-extensao-nada) |
| descrição | Sozinho, ele não faz nada. | `README.md` (sem-extensao-nada) |
| descrição | Instale a extensão aqui. | `docs/adr/0021-id-fixo-da-extensao-pela-key-do-manifest.md` (extensao-id) |
| descrição | Com a extensão, você guarda frases em inglês ou russo de vídeos, páginas e fotos de livros. | `lib/mineracao-do-dia.js` (idiomas)<br>`lib/voz/catalogo.js` (atalho-copia)<br>`background.js` (menu)<br>`lib/voz/catalogo.js` (foto-escolha) |
| descrição | Este complemento, a Conexão com o Anki, faz os cartões com elas. | `README.md` (envio)<br>`README.md` (anki-do-computador) |
| descrição | A frase, o áudio e uma imagem. | `complemento/configuracao.py` (audio)<br>`lib/voz/catalogo-anki.js` (imagem) |
| descrição | A imagem é uma foto da internet ou, se não houver uma boa, feita por IA. | `lib/voz/catalogo-anki.js` (imagem)<br>`complemento/configuracao.py` (imagem-openverse) |
| descrição | Iniciante: pronúncia, tradução palavra por palavra, tradução natural e o contexto da cena, em português. | `README.md` (iniciante) |
| descrição | Intermediário e Avançado: uma definição e outro exemplo, no lugar da tradução. | `README.md` (nivel-definicao) |
| descrição | No inglês, o Intermediário explica em português e o Avançado, em inglês. | `engine/prompts/en_intermediario.txt` (en-intermediario)<br>`engine/prompts/en_avancado.txt` (en-avancado) |
| descrição | No russo, o Intermediário explica em inglês e o Avançado, em russo. | `engine/prompts/ru_intermediario.txt` (ru-intermediario)<br>`engine/prompts/ru_avancado.txt` (ru-avancado) |
| descrição | Você escolhe a frente: ver a frase, ouvir primeiro, completar a lacuna e outras. | `lib/voz/catalogo-nivel.js` (frentes) |
| descrição | O complemento cria um tipo de nota para cada idioma. | `engine/estilos.json` (tipo-por-idioma) |
| descrição | Ele não renomeia, não converte e não apaga os cartões e baralhos que você já tem. | `docs/adr/0015-um-tipo-de-nota-por-idioma-que-so-se-cria.md` (nao-mexe-no-que-existe) |
| descrição | Instale a extensão PerpetualMiner no Chrome. | `docs/adr/0021-id-fixo-da-extensao-pela-key-do-manifest.md` (extensao-id) |
| descrição | No Anki, abra Ferramentas › Extensões › Obter extensões e cole o código 1108882947. | `lib/voz/catalogo-boas-vindas.js` (instalar-pelo-codigo)<br>`lib/ankiweb.js` (codigo-ankiweb) |
| descrição | Reinicie o Anki. | `lib/voz/catalogo-boas-vindas.js` (instalar-pelo-codigo) |
| descrição | No painel da extensão, clique em Conectar e digite o código que aparece no Anki. | `lib/voz/catalogo-nivel.js` (conectar) |
| descrição | Você usa a sua chave da OpenAI, que cobra pelo uso, ou o seu plano ChatGPT Plus ou Pro. | `lib/voz/catalogo-configuracoes.js` (openai-paga)<br>`lib/voz/catalogo-configuracoes.js` (chatgpt) |
| descrição | Sem a chave, o cartão pode sair sem imagem. | `lib/voz/catalogo-configuracoes.js` (sem-chave-sem-imagem) |
| descrição | O gasto da chave tem um teto por mês, que vem em US$ 10 e você pode mudar. | `complemento/teto_do_mes.py` (teto-valor)<br>`lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | Para fazer o cartão, a frase vai para a OpenAI e para a voz do Google Tradutor. | `README.md` (openai-texto)<br>`complemento/configuracao.py` (audio) |
| descrição | A foto é buscada no Openverse. | `complemento/configuracao.py` (imagem-openverse) |
| descrição | Precisa do Anki 2.1.50 ou mais novo. | `README.md` (anki-minimo) |
| descrição | As telas são em português do Brasil. | `README.md` (tela-em-portugues) |
| descrição | Dúvida ou problema? Escreva aqui. | `preview/site/sobre.html` (issues) |
| descrição | O código é aberto, com a licença AGPL-3.0. | `preview/site/sobre.html` (licenca)<br>`LICENSE.md` (codigo-aberto) |
| legenda | Cartão Iniciante: a frase, a pronúncia e a tradução em português. | `docs/ankiweb/LEIA-ME.md` (fotos-ankiweb)<br>`README.md` (iniciante) |
| legenda | Cartão de russo: a frase com áudio e a explicação no verso. | `docs/ankiweb/LEIA-ME.md` (fotos-ankiweb)<br>`complemento/configuracao.py` (audio)<br>`engine/prompts/ru_iniciante.txt` (ru-iniciante) |
| legenda | O painel: escolha as frases e clique em Enviar ao Anki. | `docs/ankiweb/LEIA-ME.md` (fotos-ankiweb)<br>`README.md` (envio) |

## AnkiWeb, inglês

| Onde | Frase | Prova |
|---|---|---|
| título | PerpetualMiner · Sentence cards from videos and books | `lib/voz/catalogo.js` (atalho-copia)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (envio) |
| resumo | Makes Anki cards from the English and Russian sentences you save from videos, web pages and books. Needs the PerpetualMiner Chrome extension. | `README.md` (envio)<br>`lib/mineracao-do-dia.js` (idiomas)<br>`lib/voz/catalogo.js` (atalho-copia)<br>`background.js` (menu)<br>`lib/voz/catalogo.js` (foto-escolha)<br>`README.md` (sem-extensao-nada) |
| descrição | This add-on needs the PerpetualMiner extension for Chrome. | `README.md` (sem-extensao-nada) |
| descrição | On its own it does nothing. | `README.md` (sem-extensao-nada) |
| descrição | Get the extension here. | `docs/adr/0021-id-fixo-da-extensao-pela-key-do-manifest.md` (extensao-id) |
| descrição | With the extension you save English or Russian sentences from videos, web pages and photos of books. | `lib/mineracao-do-dia.js` (idiomas)<br>`lib/voz/catalogo.js` (atalho-copia)<br>`background.js` (menu)<br>`lib/voz/catalogo.js` (foto-escolha) |
| descrição | This add-on, called Conexão com o Anki, makes the cards. | `README.md` (envio)<br>`README.md` (anki-do-computador) |
| descrição | Please note: the screens are in Brazilian Portuguese. | `README.md` (tela-em-portugues) |
| descrição | The sentence, audio and a picture. | `complemento/configuracao.py` (audio)<br>`lib/voz/catalogo-anki.js` (imagem) |
| descrição | The picture is a photo from the web or, if there is no good one, made by AI. | `lib/voz/catalogo-anki.js` (imagem)<br>`complemento/configuracao.py` (imagem-openverse) |
| descrição | Beginner: pronunciation, word-by-word translation, natural translation and the scene context. | `README.md` (iniciante) |
| descrição | Intermediate and Advanced: a definition and another example instead of a translation. | `README.md` (nivel-definicao) |
| descrição | English cards explain in Portuguese at Beginner and Intermediate, and in English at Advanced. | `README.md` (iniciante)<br>`engine/prompts/en_intermediario.txt` (en-intermediario)<br>`engine/prompts/en_avancado.txt` (en-avancado) |
| descrição | Russian cards explain in Portuguese at Beginner, in English at Intermediate and in Russian at Advanced. | `engine/prompts/ru_iniciante.txt` (ru-iniciante)<br>`engine/prompts/ru_intermediario.txt` (ru-intermediario)<br>`engine/prompts/ru_avancado.txt` (ru-avancado) |
| descrição | You pick the front: see the sentence, listen first, fill in the blank and more. | `lib/voz/catalogo-nivel.js` (frentes) |
| descrição | The add-on creates one note type for each language. | `engine/estilos.json` (tipo-por-idioma) |
| descrição | It does not rename, convert or delete the cards and decks you already have. | `docs/adr/0015-um-tipo-de-nota-por-idioma-que-so-se-cria.md` (nao-mexe-no-que-existe) |
| descrição | Install the PerpetualMiner extension in Chrome. | `docs/adr/0021-id-fixo-da-extensao-pela-key-do-manifest.md` (extensao-id) |
| descrição | In Anki, open Tools › Add-ons › Get Add-ons and paste the code 1108882947. | `lib/voz/catalogo-boas-vindas.js` (instalar-pelo-codigo)<br>`lib/ankiweb.js` (codigo-ankiweb) |
| descrição | Restart Anki. | `lib/voz/catalogo-boas-vindas.js` (instalar-pelo-codigo) |
| descrição | In the extension's panel, click Conectar and type the code that Anki shows you. | `lib/voz/catalogo-nivel.js` (conectar) |
| descrição | You use your own OpenAI key, billed by OpenAI as you go, or your ChatGPT Plus or Pro plan. | `lib/voz/catalogo-configuracoes.js` (openai-paga)<br>`lib/voz/catalogo-configuracoes.js` (chatgpt) |
| descrição | Without the key, a card may come without a picture. | `lib/voz/catalogo-configuracoes.js` (sem-chave-sem-imagem) |
| descrição | Spending on the key has a monthly cap. | `lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | It starts at US$ 10, and you can change it. | `complemento/teto_do_mes.py` (teto-valor)<br>`lib/voz/catalogo-anki.js` (teto-pausa) |
| descrição | To make a card, the sentence goes to OpenAI and to the Google Translate voice. | `README.md` (openai-texto)<br>`complemento/configuracao.py` (audio) |
| descrição | Photos are searched on Openverse. | `complemento/configuracao.py` (imagem-openverse) |
| descrição | Needs Anki 2.1.50 or newer. | `README.md` (anki-minimo) |
| descrição | Question or problem? Tell us here. | `preview/site/sobre.html` (issues) |
| descrição | The code is open, under the AGPL-3.0 license. | `preview/site/sobre.html` (licenca)<br>`LICENSE.md` (codigo-aberto) |
| legenda | Beginner card: the sentence, its pronunciation and the translation in Portuguese. | `docs/ankiweb/LEIA-ME.md` (fotos-ankiweb)<br>`README.md` (iniciante) |
| legenda | Russian card: the sentence with audio, and the explanation on the back. | `docs/ankiweb/LEIA-ME.md` (fotos-ankiweb)<br>`complemento/configuracao.py` (audio)<br>`engine/prompts/ru_iniciante.txt` (ru-iniciante) |
| legenda | The panel: pick your sentences and send them to Anki. | `docs/ankiweb/LEIA-ME.md` (fotos-ankiweb)<br>`README.md` (envio) |
