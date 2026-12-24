# Imagens da Chrome Web Store

Os textos e estas imagens vão para a ficha da loja por um comando, que quem publica roda na VPS só quando eles mudam: [ficha-automatica.md](ficha-automatica.md). Mudou uma imagem aqui, rode o comando depois do merge.

Todas são PNG de 24 bits, sem transparência, feitas com frases de exemplo (nada pessoal, nenhuma série ou marca de streaming na tela). Cada arquivo vai num campo da aba **Listagem da loja**:

| Arquivo | Tamanho | Campo do formulário |
|---|---|---|
| `icone-128.png` | 128×128 | **Ícone da loja** |
| `captura-1.png` | 1280×800 | **Capturas de tela**, 1ª: legenda de um vídeo com o overlay e o aviso "Frase minerada e copiada" |
| `captura-2.png` | 1280×800 | **Capturas de tela**, 2ª: painel de estudos, lista de Frases |
| `captura-3.png` | 1280×800 | **Capturas de tela**, 3ª: minerar de uma foto, com as frases lidas |
| `captura-4.png` | 1280×800 | **Capturas de tela**, 4ª: Configurações (atalhos, chave do Gemini, aparência) |
| `captura-5.png` | 1280×800 | **Capturas de tela**, 5ª: popup da barra, com o contador da mineração automática do dia |
| `promo-pequena-440x280.png` | 440×280 | **Imagem promocional pequena** |
| `promo-grande-1400x560.png` | 1400×560 | **Imagem promocional grande** |

O item é público na Chrome Web Store, então a imagem promocional grande também é enviada.

## Como regerar

```
cd e2e
npx playwright test -c loja --workers=1
node loja/validar.js
```

O gerador (`e2e/loja/gerar-imagens.spec.js`) abre a extensão desempacotada no Chromium, com a rede falsificada, e escreve aqui. O `validar.js` confere tamanho e ausência de alfa de cada arquivo e se a tabela acima bate com `e2e/loja/imagens.js`, onde ficam os nomes, tamanhos e campos. O gerador fica fora de `e2e/tests`, então o `npm test` não regera as imagens.

As respostas da aba Práticas de privacidade estão em [praticas-de-privacidade.md](praticas-de-privacidade.md); as justificativas de permissão, em [permissoes.md](permissoes.md).

A publicação diária do pacote (as regras, os segredos e como obtê-los) está em [publicacao.md](publicacao.md).
