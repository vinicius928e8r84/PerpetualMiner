'use strict';

const { prepararAPagina, esperar } = require('./painel_de_mentira.js');

const { documento, raiz } = prepararAPagina();
require('../lib/idioma.js');
require('../painel/painel-envio-estado.js');
const { textoDaVoz } = raiz;
const { ESTADO } = raiz.SituacaoDoEnvio;

const AGORA = 1700000000000;
Date.now = () => AGORA;
Object.defineProperty(globalThis, 'crypto', { value: { randomUUID: () => 'uuid-1' }, configurable: true });

const registro = { guardado: [], envios: [], previas: [], pedidos: [], trocouAChave: 0, concluiu: 0, linhas: [] };
const mundo = { frases: [], desfechoDoCriar: { ok: true }, abrirNoAnki: { ok: true }, mostrada: { previa: { deck: 'Inglês::Frases::Nível 2' } }, ajustesFalham: false, conta: '', contaFalha: false, jaConectou: false, desfechoDoAbrir: { desfecho: 'aberto' } };
const AJUSTES = {
  en: { deckName: 'Inglês::Frases', imageSource: 'openverse', nivel: 'intermediario' },
  ru: { deckName: 'Русский::Фразы', imageSource: 'nenhuma', nivel: 'iniciante' },
};

raiz.AjustesDeEnvio = {
  ler: async () => { if (mundo.ajustesFalham) throw new Error('sem ajustes'); return AJUSTES; },
  vozENivel: ajustes => ({ nivel: ajustes.nivel }),
  nomeDoBaralho: nome => String(nome || '').split('::').map(parte => parte.trim()).filter(Boolean).join(' › '),
};
raiz.ChaveDaOpenAI = { contaAtual: async () => { if (mundo.contaFalha) throw new Error('session_changed'); return mundo.conta; } };
raiz.Configuracao = { guardarPrimeiroEnvio: async troca => { registro.guardado.push(troca()); } };
raiz.ConversaComOAnki = { MOTIVO: { SEM_RESPOSTA: 'sem_resposta', ANKI_OCUPADO: 'anki_ocupado' }, pedir: async pedido => { registro.pedidos.push(pedido); return mundo.abrirNoAnki.length ? mundo.abrirNoAnki.shift() : mundo.abrirNoAnki; } };
raiz.AbrirOAnki = {
  conexaoRespondeu: ({ desfecho }) => desfecho === 'aberto',
  montarSeJaConectou: (lugar, classe, aoTerminar) => {
    if (!mundo.jaConectou) return;
    const abrir = documento.createElement('button');
    Object.assign(abrir, { textContent: textoDaVoz('BRG-38.abrir'), className: classe });
    abrir.addEventListener('click', async () => {
      abrir.setAttribute('aria-disabled', 'true');
      abrir.textContent = textoDaVoz('BRG-38.abrindo');
      await aoTerminar(mundo.desfechoDoAbrir);
      abrir.removeAttribute('aria-disabled');
      abrir.textContent = textoDaVoz('BRG-38.abrir');
    });
    lugar.append(abrir);
  },
};
raiz.LimpezaPendente = { criar: () => ({ depoisDeLimpar: async fazer => `${await fazer()} depois de limpar` }) };
raiz.PedidoAoAnki = { abrirNoAnki: guid => `abrir:${guid}` };
raiz.PreviaDoCartao = {
  montar: opcoes => {
    const no = documento.createElement('div');
    no.className = `previa-${opcoes.lang}`;
    const previa = { no, mostrar: async nivel => { registro.previas.push(['mostrar', opcoes.lang, nivel]); return mundo.mostrada; }, mostrarNota: async guid => { registro.previas.push(['nota', guid]); return mundo.mostrada; } };
    registro.montadas = [...(registro.montadas || []), opcoes];
    return previa;
  },
};
raiz.EnvioAcompanhado = {
  acompanhar: (corpo, opcoes) => {
    const envio = {
      corpo, opcoes, largou: 0,
      aoNaoLer: funcao => { envio.quandoNaoLe = funcao; },
      aoMudar: funcao => { envio.quandoMuda = funcao; },
      criar: async () => mundo.desfechoDoCriar,
      largar: () => { envio.largou += 1; },
    };
    registro.envios.push(envio);
    return envio;
  },
};
chrome.storage.local.get = async padrao => ({ ...padrao, frases: mundo.frases });

require('../painel/painel-boas-vindas-envio.js');

const assentar = async () => { for (let volta = 0; volta < 12; volta++) await esperar(); };
const retratoComAutomatica = (automatica, primeiroEnvio) => ({ estado: { automatica, progresso: { primeiroEnvio } } });
const EM = { en: true, ru: false };
const linhaDaFrase = frase => { registro.linhas.push(frase.id); return `linha:${frase.id}`; };

function novoPasso() {
  const passo = raiz.PassoDoPrimeiroEnvio.montar({
    linhaDaFrase, aoTrocarAChave: () => { registro.trocouAChave += 1; }, aoConcluir: () => { registro.concluiu += 1; },
  });
  return { ...passo, lugar: passo.no.children[1] };
}

const forma = no => (no.nodeType === 3 ? no.data : `${no.localName}${no.className ? `.${no.className.split(' ').join('.')}` : ''}[${no.children.length ? no.childNodes.map(forma).join(' ') : ''}]`);
const botoes = lugar => lugar.querySelectorAll('button').map(botao => botao.textContent);
const clicar = (lugar, nome) => lugar.querySelectorAll('button').find(botao => botao.textContent === nome).disparar('click');
const concluido = (cards = { a: { guid: 'g-1' } }) => [{ estado: ESTADO.CONCLUIDO }, { cards }];

module.exports = { raiz, textoDaVoz, ESTADO, AGORA, EM, registro, mundo, assentar, retratoComAutomatica, novoPasso, forma, botoes, clicar, concluido };
