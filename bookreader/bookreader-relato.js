'use strict';

(function (raiz) {
  const { Atalhos, Veio, Reportar, FotosDaPagina, textoDaVoz } = raiz;

  const reportar = Reportar.criar();

  const abrir = ({ por = 'lugar-fixo', codigo = null } = {}) => reportar.abrir({
    tela: 'minerar-foto',
    por,
    codigo,
    captura: true,
    campos: () => ({ fotos: FotosDaPagina.paraORelato() }),
  });

  const semModalAberto = () => !document.querySelector('.veio-scrim:not([hidden])');

  document.getElementById('foto-relato').addEventListener('click', () => abrir());
  Veio.reportarNosAvisos({
    rotulo: textoDaVoz('REL-06.reportar'),
    titulo: textoDaVoz('REL-01.nome'),
    aoReportar: ({ codigo }) => abrir({ por: 'aviso-de-erro', codigo }),
  });
  Atalhos.ouvirOAtalho(Atalhos.ACOES.REPORTAR, () => abrir({ por: 'atalho' }), { quando: semModalAberto });

  raiz.RelatoDaFoto = Object.freeze({ abrir });
})(globalThis.PerpetualMiner);
