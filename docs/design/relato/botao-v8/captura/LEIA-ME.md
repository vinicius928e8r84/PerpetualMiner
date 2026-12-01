# Como o DOM das telas foi gravado

As telas do protótipo são o DOM de verdade da extensão, no estado em que os testes visuais a deixam. O `gancho.js` troca o `toHaveScreenshot` do Playwright: com `PM_CAPTURA` apontando para uma pasta, cada chamada grava o DOM da tela em `<nome>.html`, em vez de comparar a imagem.

`bruto/` guarda só as oito capturas que o `montar.py` usa.

## Para gravar de novo

1. Em `e2e/fixtures.js`, só enquanto grava, troque o `expect` exportado:

   ```js
   const { comCaptura } = require('../docs/design/relato/botao-v8/captura/gancho');
   // ...
   module.exports = { /* ... */ expect: comCaptura(expect) };
   ```

2. Rode os testes visuais das telas que quer:

   ```bash
   cd e2e
   PM_CAPTURA="$(pwd)/../docs/design/relato/botao-v8/captura/bruto" \
     npx playwright test popup-visual painel-frases-visual painel-anki-visual painel-envio-visual configuracoes-visual boas-vindas-visual minerar-foto-visual --workers=2
   ```

3. Desfaça a troca (`git checkout e2e/fixtures.js`), apague `e2e/test-results` e rode `python ../docs/design/relato/botao-v8/montar.py`.

O `MAPA` do `montar.py` diz qual captura vira qual tela.
