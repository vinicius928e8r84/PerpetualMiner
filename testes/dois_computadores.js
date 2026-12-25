'use strict';

const { criarMundo } = require('./mundo_das_edicoes.js');

const textos = frases => frases.map(f => f.texto).sort();
const ehPatch = p => p.nome.startsWith('→ PATCH');
const emTodoLugar = (...nomes) => ({ naTela: nomes, nesteComputador: nomes, naNuvem: nomes });

function comDoisComputadores() {
  const mundo = criarMundo();
  const [A, B] = [mundo.computador('A'), mundo.computador('B')];
  const fazer = async (acao, opcoes) => {
    const pronto = acao();
    Promise.resolve(pronto).catch(() => {});
    await mundo.correr(opcoes);
    return pronto;
  };
  const minerar = (pc, texto) => fazer(() => pc.minerar(texto));
  const abrir = async (pc, opcoes) => {
    pc.fecharOPainel();
    await fazer(() => pc.abrirOPainel(), opcoes);
  };
  const semRede = async acao => {
    mundo.falhaDaRede = () => 'não chega';
    await acao();
    mundo.falhaDaRede = () => null;
  };
  const trocarDeConta = async (pc, uid) => {
    await fazer(() => pc.sair());
    await fazer(() => pc.entrar(uid));
  };
  const editar = (pc, de, para, opcoes) => fazer(() => pc.editarTexto(pc.comOTexto(de).id, para), opcoes);
  const naNuvem = (uid = 'u1') => textos(mundo.google.frasesDe(uid));
  const tudoDe = pc => ({ naTela: textos(pc.naTela()), nesteComputador: textos(pc.local.frases), naNuvem: naNuvem() });
  const marcasNaNuvem = () => mundo.google.frasesDe('u1').map(f => f.status);
  return { mundo, A, B, fazer, minerar, abrir, semRede, trocarDeConta, editar, naNuvem, tudoDe, marcasNaNuvem };
}

module.exports = { comDoisComputadores, textos, ehPatch, emTodoLugar };
