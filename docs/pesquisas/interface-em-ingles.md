# Interface em português e inglês: inventário e formato (#1238)

Levantado em 25/12/2026 sobre a `origin/main`. Nenhuma tela muda aqui.

## Onde estão os textos

| Onde | Quanto | Como está hoje |
|---|---|---|
| Catálogo da Voz (`lib/voz/catalogo*.js`) | 1.034 textos, 6.061 palavras | um só lugar, lido por `textoDaVoz('<ID>')` |
| Janela do Anki (`complemento/texto_da_janela.py`) | dicionário `TEXTOS` | cópia em Python, mesmos IDs `ANK-`/`ENV-` |
| Quiz de Nível (`lib/quiz-de-nivel.js`) | 27 linhas de perguntas e alternativas | alternativas em português, fora do catálogo |
| Página de volta da entrada (`complemento/pagina_do_retorno.html`) | 3 frases | HTML fixo |
| Descrição da extensão (`manifest.json`) | 1 frase | sem `_locales` |
| Nomes no Anki (`engine/estilos.json`, `complemento/tipo_de_nota.py`) | campos, tipos de nota, Baralhos, frentes, textos do Cartão de criação | gravados na coleção da pessoa |
| Outras páginas (`popup`, `painel`, `bookreader`, `ponte`) | só a marca e o título da foto | texto vem do catálogo; `lang="pt-BR"` fixo |
| Números e datas | 13 linhas com `'pt-BR'` | `lib/contexto.js`, `lib/relato-guardado.js`, `lib/voz/texto.js` e 6 arquivos de `painel/` |

Loja, AnkiWeb, site, termos e suporte são da #1244.

Catálogo por tela: Boas-vindas (`BRG` 279, `ONB` 199), Configurações (`CFG` 189), Painel (`PAI` 89), Envio (`ENV` 72), foto (`FOT` 68), os demais somam 138.

## Formato proposto

1. **O mesmo catálogo, um arquivo por língua.** `lib/voz/catalogo*.en.js` com os mesmos IDs, os mesmos `{campos}` e o mesmo plural `{n|um|vários}`, que serve às duas línguas. `textoDaVoz` escolhe a língua.
2. **Qual língua:** a do navegador (`chrome.i18n.getUILanguage()`): começa com `pt`, português; o resto, inglês. A troca nos Ajustes é tela nova e pede o ok do dono.
3. **`_locales` só para o `manifest.json`** (nome e descrição, `default_locale: en`). O `chrome.i18n` não serve para o resto: não tem plural, não deixa trocar a língua dentro do produto e não alcança o Python.
4. **Números e datas:** uma função só, com a língua escolhida, no lugar dos `'pt-BR'`.
5. **Anki:** `TEXTOS` ganha `pt` e `en`, pela língua do próprio Anki.
6. **Nomes gravados no Anki não se renomeiam.** Campo, tipo de nota e Baralho que já existem continuam como estão; nome em inglês vale só para o que nascer novo (#1242).

## Trava por código

- A regra `texto-fora-da-voz` continua para o JS e passa a ler o HTML do produto (texto que não seja a marca reprova).
- Teste de paridade: todo ID tem as duas línguas, com os mesmos campos e plurais. Sem cair calado no português.
- `'pt-BR'` escrito fora da função de formato reprova.
- O retrato `docs/design/voz/catalogo-textos.json` ganha um irmão em inglês.

## Ordem

1. Depois das PRs #1178, #1220, #1225 e #1226, que mexem no catálogo.
2. Primeiro o mecanismo e a paridade, depois a tradução em lotes por tela (#1239).

## Em aberto

- O Quiz de Nível pergunta em português e só existe para inglês e russo. Com a interface em inglês, ele precisa das alternativas em inglês para o russo, e não faz sentido oferecer o inglês como Idioma a aprender.
- Não medi quantos textos mudam de tamanho a ponto de quebrar tela; só a prova na tela diz.
