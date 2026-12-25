'use strict';

(function (raiz) {
  const LOCAIS = { pt: 'pt-BR', en: 'en-US' };
  const MODELO = /\{([^{}]+)\}/g;
  const LIMITE_DOS_TEXTOS_LEMBRADOS = 500;
  const codigosDosTextos = new Map();

  const lingua = () => raiz.LinguaDaInterface?.atual() ?? 'pt';
  const local = () => LOCAIS[lingua()];

  const Formato = Object.freeze({
    numero: (valor, opcoes) => valor.toLocaleString(local(), opcoes),
    data: (quando, opcoes) => new Date(quando).toLocaleDateString(local(), opcoes),
    hora: quando => new Date(quando).toLocaleTimeString(local(), { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    lista: itens => new Intl.ListFormat(local(), { type: 'conjunction' }).format(itens),
    dataGuardada,
  });

  function dataGuardada(diaMesAno) {
    if (lingua() === 'pt') return diaMesAno;
    const [dia, mes, ano] = diaMesAno.split('/').map(Number);
    const quando = new Date(ano, mes - 1, dia);
    return Number.isNaN(quando.getTime()) ? diaMesAno : Formato.data(quando, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function textoDaVoz(id, valores = {}) {
    const texto = preencher(modeloDe(id), valores, id);
    lembrar(texto, id);
    return texto;
  }

  function lembrar(texto, id) {
    codigosDosTextos.delete(texto);
    codigosDosTextos.set(texto, String(id).split('.')[0]);
    if (codigosDosTextos.size > LIMITE_DOS_TEXTOS_LEMBRADOS) codigosDosTextos.delete(codigosDosTextos.keys().next().value);
  }

  const codigoDoTexto = texto => codigosDosTextos.get(texto) ?? null;

  function modeloDe(id) {
    const [chave, ...partes] = String(id).split('.');
    const estado = estadoDe(chave, id);

    const atual = partes.reduce((entrada, parte) => parteDe(entrada, parte, chave), estado);
    if (typeof atual !== 'string') {
      throw new Error(`O estado ${id} é dividido em partes: ${partesDe(atual)}`);
    }
    return atual;
  }

  function estadoDe(chave, id) {
    const emPortugues = raiz.CATALOGO_DA_VOZ[chave];
    if (emPortugues === undefined) throw new Error(`Texto fora do catálogo da Voz: ${id}`);
    if (lingua() === 'pt') return emPortugues;
    const emIngles = raiz.CATALOGO_DA_VOZ_EM_INGLES?.[chave];
    if (emIngles === undefined) throw new Error(`Texto sem inglês no catálogo da Voz: ${id}`);
    return emIngles;
  }

  function parteDe(entrada, parte, chave) {
    if (typeof entrada !== 'object' || !(parte in entrada)) {
      throw new Error(`O estado ${chave} não tem a parte "${parte}": ${partesDe(entrada)}`);
    }
    return entrada[parte];
  }

  function partesDe(entrada) {
    return typeof entrada === 'object' && entrada !== null ? Object.keys(entrada).join(', ') : '(nenhuma)';
  }

  function preencher(modelo, valores, id) {
    return modelo.replace(MODELO, (_, corpo) => preencherCampo(corpo, valores, id));
  }

  function preencherCampo(corpo, valores, id) {
    const [nome, singular, plural] = corpo.split('|');
    const valor = valorDoCampo(nome, valores, id);
    if (singular === undefined) return valorNoTexto(valor);
    return Math.abs(numeroDoPlural(valor, nome, id)) === 1 ? singular : plural;
  }

  function valorDoCampo(nome, valores, id) {
    const valor = valores[nome];
    if (valor === undefined || valor === null) throw new Error(`Falta o valor "${nome}" para o texto ${id}`);
    return valor;
  }

  function numeroDoPlural(valor, nome, id) {
    if (typeof valor !== 'number') throw new Error(`O valor "${nome}" do texto ${id} escolhe o plural, então precisa ser número`);
    return valor;
  }

  function valorNoTexto(valor) {
    return typeof valor === 'number' ? Formato.numero(valor) : String(valor);
  }

  raiz.textoDaVoz = textoDaVoz;
  raiz.Formato = Formato;
  raiz.codigoDoTexto = codigoDoTexto;
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
