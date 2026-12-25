/* Baixar imagem: o mapa como está na tela, em PNG. */
const Imagem = (() => {
  'use strict';

  const { SEMANA, el, ano, ultimo, meses, marcos, colunaDe, naSemana, niveis, abre } = Ano;

  function baixar(metrica, escolha, avisar) {
    const estilo = getComputedStyle(document.documentElement);
    const cor = nome => estilo.getPropertyValue(nome).trim();
    const passo = 22, lado = 18, margem = 40, x0 = margem + 40, y0 = 146;
    const largura = x0 + (colunaDe(ultimo) + 1) * passo - (passo - lado) + margem;
    const altura = y0 + 7 * passo + 62;

    const tela = el('canvas', { width: largura * 2, height: altura * 2 });
    const c = tela.getContext('2d');
    c.scale(2, 2);
    c.fillStyle = cor('--cartao');
    c.fillRect(0, 0, largura, altura);

    const escrever = (texto, x, y, fonte, tinta, alinhar = 'left') => {
      c.font = fonte;
      c.fillStyle = tinta;
      c.textAlign = alinhar;
      c.fillText(texto, x, y);
    };
    const quadrado = (x, y, tamanho, preenchimento, ponto) => {
      c.beginPath();
      c.roundRect(x, y, tamanho, tamanho, tamanho / 4.5);
      if (preenchimento) { c.fillStyle = preenchimento; c.fill(); } else { c.strokeStyle = cor('--linha'); c.stroke(); }
      if (ponto) { c.beginPath(); c.arc(x + tamanho / 2, y + tamanho / 2, tamanho / 8, 0, 7); c.fillStyle = cor('--ponto'); c.fill(); }
    };

    const texto = cor('--fonte'), mono = cor('--mono'), apagado = cor('--apagado');
    const mineracao = metrica === 'mineracao';
    escrever(`Progresso em ${ano}`, margem, 52, `700 24px ${texto}`, cor('--texto'));
    escrever(escolha.titulo, margem, 76, `500 14px ${texto}`, apagado);

    SEMANA.forEach((s, l) => { if (l % 2 === 0) escrever(s.slice(0, 3), margem, y0 + l * passo + 13, `600 12px ${mono}`, apagado); });
    for (const mes of meses) {
      const meio = (mes.colunas[0] + mes.colunas[1]) / 2;
      escrever(mes.nome.slice(0, 3), x0 + meio * passo - 2, y0 - 13, `600 13px ${mono}`, apagado, 'center');
      for (let n = mes.de; n <= mes.ate; n++) {
        const { m, a } = niveis(n);
        quadrado(x0 + colunaDe(n) * passo, y0 + naSemana(n) * passo, lado,
          abre(n) && cor(`--n${mineracao ? m : a}`), abre(n) && mineracao && !m && a);
      }
    }

    if (escolha.contorno) {
      c.save();
      c.translate(x0 - 2, y0 - 2);
      c.beginPath();
      escolha.contorno.forEach(([coluna, linha], i) => c[i ? 'lineTo' : 'moveTo'](coluna * passo, linha * passo));
      c.closePath();
      c.lineWidth = 2;
      c.lineJoin = 'round';
      c.strokeStyle = cor('--ambar');
      c.stroke();
      c.restore();
    }

    for (const marco of marcos) {
      const x = x0 + colunaDe(marco.dia ?? ultimo) * passo + lado / 2;
      c.save();
      c.translate(x, y0 - 38);
      c.rotate(Math.PI / 4);
      c.fillStyle = c.strokeStyle = cor(marco.dia === null ? '--linha-forte' : '--ambar');
      c.lineWidth = 2;
      c[marco.dia === null ? 'strokeRect' : 'fillRect'](-5, -5, 10, 10);
      c.restore();
    }

    const y = altura - 40;
    let x = largura - margem;
    escrever('mais', x, y + 11, `500 14px ${texto}`, apagado, 'right');
    x -= c.measureText('mais').width + 20;
    for (let k = 4; k >= 0; k--, x -= 17) quadrado(x, y, 13, cor(`--n${k}`));
    escrever('menos', x + 11, y + 11, `500 14px ${texto}`, apagado, 'right');
    if (mineracao) {
      x -= c.measureText('menos').width + 24;
      escrever('só revisão', x, y + 11, `500 14px ${texto}`, apagado, 'right');
      quadrado(x - c.measureText('só revisão').width - 20, y, 13, cor('--n0'), true);
    }

    tela.toBlob(blob => {
      const link = el('a', { href: URL.createObjectURL(blob), download: `mapa-do-ano-${ano}-${metrica}.png` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      avisar('Imagem do mapa baixada.');
    });
  }

  return { baixar };
})();
