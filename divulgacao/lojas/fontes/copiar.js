'use strict';

document.addEventListener('click', async evento => {
  const botao = evento.target.closest('button');
  if (!botao) return;
  const texto = botao.closest('.campo').querySelector('.texto');
  try {
    await navigator.clipboard.writeText(texto.textContent);
    botao.textContent = 'Copiado';
  } catch {
    getSelection().selectAllChildren(texto);
    botao.textContent = 'Selecionado: aperte Ctrl+C';
  }
});
