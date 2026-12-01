'use strict';
// Gancho descartável do protótipo #958 (v8): quando PM_CAPTURA aponta para uma pasta, cada
// toHaveScreenshot dos testes visuais grava o DOM da tela (com o shadow DOM do overlay) em vez de comparar a imagem.
// Uso: ver LEIA-ME.md desta pasta.
const fs = require('fs');
const path = require('path');

async function despejar(alvo, nome) {
  const page = typeof alvo.page === 'function' ? alvo.page() : alvo;
  const html = await page.evaluate(async () => {
    for (const campo of document.querySelectorAll('input, textarea, select')) {
      if (campo.type === 'checkbox' || campo.type === 'radio') {
        if (campo.checked) campo.setAttribute('checked', ''); else campo.removeAttribute('checked');
      } else if (campo.tagName === 'TEXTAREA') campo.textContent = campo.value;
      else if (campo.tagName === 'SELECT') {
        for (const opcao of campo.options) { if (opcao.selected) opcao.setAttribute('selected', ''); else opcao.removeAttribute('selected'); }
      } else if (campo.type !== 'file') campo.setAttribute('value', campo.value);
    }
    for (const img of document.querySelectorAll('img')) {
      if (!/^(blob:|chrome-extension:)/.test(img.src) || !img.naturalWidth || img.src.endsWith('.svg')) continue;
      const tela = document.createElement('canvas');
      const escala = Math.min(1, 240 / img.naturalWidth);
      tela.width = Math.round(img.naturalWidth * escala);
      tela.height = Math.round(img.naturalHeight * escala);
      tela.getContext('2d').drawImage(img, 0, 0, tela.width, tela.height);
      try { img.setAttribute('src', tela.toDataURL('image/png')); } catch { /* fica como está */ }
    }
    const sombras = [...document.querySelectorAll('*')].map(no => no.shadowRoot).filter(Boolean);
    // A marca diz ao gancho de tamanho do repositório que o arquivo é gerado.
    const marca = '<!-- @generated por captura/gancho.js a partir dos testes visuais (ver captura/LEIA-ME.md). Ninguém edita à mão. -->\n';
    return '<!doctype html>\n' + marca + document.documentElement.getHTML({ shadowRoots: sombras })
      .replace(/^/, `<html ${[...document.documentElement.attributes].map(a => `${a.name}="${a.value}"`).join(' ')}>`) + '</html>';
  });
  const pasta = process.env.PM_CAPTURA;
  fs.mkdirSync(pasta, { recursive: true });
  fs.writeFileSync(path.join(pasta, nome.replace(/\.png$/, '') + '.html'), html);
}

function comCaptura(expect) {
  if (!process.env.PM_CAPTURA) return expect;
  return new Proxy(expect, {
    apply(alvo, isto, args) {
      const afirmacao = Reflect.apply(alvo, isto, args);
      return new Proxy(afirmacao, {
        get(objeto, chave) {
          if (chave === 'toHaveScreenshot') return nome => despejar(args[0], nome);
          return Reflect.get(objeto, chave);
        },
      });
    },
  });
}

module.exports = { comCaptura };
