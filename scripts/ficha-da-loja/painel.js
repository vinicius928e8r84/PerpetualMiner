'use strict';

const path = require('path');
const { semEmail, garantirPastaPrivada, gravarPrivado } = require('./privado.js');

const ENDERECO_DO_PAINEL = 'https://chrome.google.com/webstore/devconsole';
const ESPERA_EM_MS = 45000;
const LIMITE_DE_CAPTURAS = 10;
const ALTURA_DA_BARRA_DA_CONTA = 64;
const TAMANHO_DO_ROTULO = 80;
const HOSTS_DE_LOGIN = ['accounts.google.com'];

const ABAS = {
  listagem: { caminho: 'edit', nome: /^\s*(store listing|listagem da loja)\s*$/i },
  privacidade: { caminho: 'edit/privacy', nome: /^\s*(privacy|privacidade)\s*$/i },
  status: { nome: /^\s*status\s*$/i },
};
const ABAS_DO_FORMULARIO = ['listagem', 'privacidade'];

const SITUACOES = { emRevisao: 'em revisão', rascunho: 'rascunho não enviado', publicada: 'publicada, sem rascunho' };
const STATUS = {
  emRevisao: /draft is (pending|in) review/i,
  rascunho: /draft is unpublished/i,
  abaRascunho: /^\s*(draft|rascunho)\s*$/i,
  abaPublicado: /^\s*(published|publicado)\s*$/i,
  publicada: /^\s*status:\s*(published|publicado)/i,
};

const TEXTOS = {
  descricao: { aba: 'listagem', rotulo: /^(detailed )?description\*?$|^descrição( detalhada)?\*?$/i },
  finalidadeUnica: { aba: 'privacidade', rotulo: /single purpose|finalidade única/i },
  hostPermission: { aba: 'privacidade', rotulo: /host permission|permissão de host/i },
  politica: { aba: 'privacidade', rotulo: /privacy policy|política de privacidade/i },
};

const rotuloDaPermissao = nome => new RegExp(`^${nome}\\b`, 'i');

const IMAGENS = {
  icone: { rotulo: /store icon|ícone da loja/i },
  capturas: { rotulo: /screenshots|capturas de tela/i, remover: /remove screenshot|remover captura/i },
  promoPequena: { rotulo: /small promo|promocional pequena/i },
  promoGrande: { rotulo: /marquee|promocional grande/i },
};

const BOTOES = {
  salvar: /^(save draft|salvar rascunho)/i,
  enviar: /^(submit for review|enviar para revisão)/i,
  confirmar: /^(submit for review|enviar para revisão)$/i,
  salvo: /item saved|item salvo/i,
  emRevisao: /in review|pending review|em revisão|revisão pendente/i,
};

const MENSAGEM_SEM_LOGIN = 'o perfil do navegador não está logado na conta do Google dono da loja; parei sem salvar nada. Faça o login com --entrar (docs/loja/ficha-automatica.md)';

class PerfilSemLogin extends Error {}

function perfilSemLogin(pagina) {
  return HOSTS_DE_LOGIN.includes(new URL(pagina.url()).hostname);
}

const aviso = (campo, motivo) => new Error(`o painel do desenvolvedor não tem o campo "${campo}" como o script espera (${motivo}); rode com --inspecionar e ajuste ABAS, STATUS, TEXTOS, IMAGENS e BOTOES em scripts/ficha-da-loja/painel.js (docs/loja/ficha-automatica.md)`);

async function campo(pagina, nome, rotulo) {
  const achado = pagina.getByLabel(rotulo);
  try {
    await achado.first().waitFor({ state: 'attached' });
  } catch {
    if (perfilSemLogin(pagina)) throw new PerfilSemLogin(MENSAGEM_SEM_LOGIN);
    throw aviso(nome, 'não apareceu');
  }
  if ((await achado.count()) > 1) throw aviso(nome, `o rótulo serve a ${await achado.count()} campos`);
  return achado;
}

async function ir(pagina, aba) {
  try {
    await pagina.getByText(ABAS[aba].nome).first().click();
  } catch {
    if (perfilSemLogin(pagina)) throw new PerfilSemLogin(MENSAGEM_SEM_LOGIN);
    throw aviso(aba, 'a aba não apareceu no menu');
  }
}

async function lerTexto(pagina, nome, definicao) {
  await ir(pagina, definicao.aba);
  return (await campo(pagina, nome, definicao.rotulo)).inputValue();
}

async function escreverTexto(pagina, nome, definicao, valor) {
  await ir(pagina, definicao.aba);
  const achado = await campo(pagina, nome, definicao.rotulo);
  if (!(await achado.isEditable())) throw aviso(nome, 'o campo está travado, talvez por uma revisão em andamento');
  await achado.fill(valor);
}

async function trocarImagem(pagina, grupo, arquivos) {
  await ir(pagina, 'listagem');
  const definicao = IMAGENS[grupo];
  const entrada = await campo(pagina, grupo, definicao.rotulo);
  if (definicao.remover) {
    const remover = pagina.getByRole('button', { name: definicao.remover });
    for (let tentativas = 0; await remover.count(); tentativas += 1) {
      if (tentativas >= LIMITE_DE_CAPTURAS) throw aviso(grupo, 'as capturas antigas não saem do painel');
      await remover.first().click();
    }
  }
  await entrada.setInputFiles(arquivos);
}

async function aguardarOSalvamento(pagina) {
  try {
    await pagina.getByText(BOTOES.salvo).first().waitFor();
  } catch {
    throw new Error('o painel não confirmou que salvou o rascunho; nada foi enviado para revisão');
  }
}

const naBarraDaConta = ({ base, altura, daConta }) => daConta || (altura > 0 && base <= ALTURA_DA_BARRA_DA_CONTA);

async function descrever(pagina) {
  const elementos = await pagina.evaluate(() => [...document.querySelectorAll('input, textarea, select, button, [role=tab]')].map(elemento => ({
    tag: elemento.tagName.toLowerCase(),
    tipo: elemento.type ?? null,
    rotulos: [elemento.labels?.[0]?.innerText, elemento.getAttribute('aria-label'), elemento.innerText],
    desabilitado: Boolean(elemento.disabled),
    base: elemento.getBoundingClientRect().bottom,
    altura: elemento.getBoundingClientRect().height,
    daConta: Boolean(elemento.closest('header, [role=banner], [aria-label*="Google Account"], [aria-label*="Conta do Google"]')),
  })));
  return elementos
    .filter(elemento => !naBarraDaConta(elemento))
    .map(({ tag, tipo, rotulos, desabilitado }) => ({ tag, tipo, rotulo: semEmail(rotulos.find(texto => typeof texto === 'string') ?? '').trim().slice(0, TAMANHO_DO_ROTULO), desabilitado }));
}

async function marcarOsEmails(pagina) {
  await pagina.evaluate(() => {
    for (const elemento of document.querySelectorAll('body *')) {
      const textos = [...elemento.childNodes].filter(no => no.nodeType === Node.TEXT_NODE).map(no => no.data);
      elemento.toggleAttribute('data-pm-email', [...textos, elemento.value, elemento.placeholder].some(texto => typeof texto === 'string' && texto.includes('@')));
    }
  });
  return pagina.locator('[data-pm-email]');
}

async function printDoFormulario(pagina) {
  const mascara = await marcarOsEmails(pagina);
  const { width, height } = await pagina.evaluate(() => ({ width: document.documentElement.clientWidth, height: Math.max(document.documentElement.scrollHeight, window.innerHeight) }));
  return pagina.screenshot({ fullPage: true, mask: [mascara], clip: { x: 0, y: ALTURA_DA_BARRA_DA_CONTA, width, height: height - ALTURA_DA_BARRA_DA_CONTA } });
}

async function lerSituacao(pagina) {
  await ir(pagina, 'status');
  const visivel = texto => pagina.getByText(texto).filter({ visible: true });
  try {
    await visivel(STATUS.abaPublicado).first().waitFor();
    if (!(await visivel(STATUS.abaRascunho).count())) return (await visivel(STATUS.publicada).count()) ? SITUACOES.publicada : null;
    await visivel(STATUS.emRevisao).or(visivel(STATUS.rascunho)).first().waitFor();
  } catch {
    if (perfilSemLogin(pagina)) throw new PerfilSemLogin(MENSAGEM_SEM_LOGIN);
    return null;
  }
  return (await visivel(STATUS.emRevisao).count()) ? SITUACOES.emRevisao : SITUACOES.rascunho;
}

async function abrirPainel({ contexto, editor, id, endereco = ENDERECO_DO_PAINEL, espera = ESPERA_EM_MS }) {
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(espera);
  await pagina.goto(`${endereco}/${editor}/${id}/${ABAS.listagem.caminho}`, { waitUntil: 'domcontentloaded' });
  if (perfilSemLogin(pagina)) throw new PerfilSemLogin(MENSAGEM_SEM_LOGIN);
  return {
    pagina,
    lerSituacao: () => lerSituacao(pagina),
    async ler(ficha) {
      const lido = { justificativas: {} };
      for (const [nome, definicao] of Object.entries(TEXTOS)) lido[nome] = await lerTexto(pagina, nome, definicao);
      for (const nome of Object.keys(ficha.justificativas)) lido.justificativas[nome] = await lerTexto(pagina, nome, { aba: 'privacidade', rotulo: rotuloDaPermissao(nome) });
      return lido;
    },
    async preencher({ textos, permissoes }, ficha) {
      for (const nome of textos) await escreverTexto(pagina, nome, TEXTOS[nome], ficha[nome]);
      for (const nome of permissoes) await escreverTexto(pagina, nome, { aba: 'privacidade', rotulo: rotuloDaPermissao(nome) }, ficha.justificativas[nome]);
    },
    async trocarImagens(grupos, ficha) {
      for (const grupo of grupos) await trocarImagem(pagina, grupo, ficha.imagens[grupo].map(imagem => imagem.arquivo));
    },
    async salvar() {
      await pagina.getByRole('button', { name: BOTOES.salvar }).click();
      await aguardarOSalvamento(pagina);
    },
    async enviarParaRevisao() {
      await ir(pagina, 'privacidade');
      await campo(pagina, 'finalidadeUnica', TEXTOS.finalidadeUnica.rotulo);
      const botao = pagina.getByRole('button', { name: BOTOES.enviar });
      if (!(await botao.count()) || !(await botao.first().isEnabled())) return { enviado: false, motivo: 'o painel não deixa enviar agora (já há uma revisão em andamento ou falta algo na ficha)' };
      await botao.first().click();
      try {
        await pagina.getByRole('dialog').getByRole('button', { name: BOTOES.confirmar }).click();
        await pagina.getByText(BOTOES.emRevisao).first().waitFor();
      } catch {
        throw new Error('o painel não mostrou a ficha em revisão depois do envio; confira o painel da loja antes de rodar de novo');
      }
      return { enviado: true };
    },
    async guardarPrints(pasta) {
      garantirPastaPrivada(pasta);
      const arquivos = [];
      for (const aba of ABAS_DO_FORMULARIO) {
        await ir(pagina, aba);
        const arquivo = path.join(pasta, `${aba}.png`);
        gravarPrivado(arquivo, await printDoFormulario(pagina));
        arquivos.push(arquivo);
      }
      return arquivos;
    },
    async inspecionar() {
      const abas = {};
      for (const aba of ABAS_DO_FORMULARIO) {
        await ir(pagina, aba);
        abas[aba] = await descrever(pagina);
      }
      return { ...abas, situacao: await lerSituacao(pagina) };
    },
    fechar: () => pagina.close(),
  };
}

async function lancarComOPerfil({ perfil, comJanela = false, locale = 'en-US' }) {
  const { createRequire } = require('module');
  const { chromium } = createRequire(path.join(__dirname, '..', '..', 'e2e', 'package.json'))('@playwright/test');
  return chromium.launchPersistentContext(perfil, { headless: !comJanela, locale, viewport: { width: 1400, height: 1000 } });
}

module.exports = { ENDERECO_DO_PAINEL, ABAS, TEXTOS, IMAGENS, BOTOES, SITUACOES, PerfilSemLogin, abrirPainel, lancarComOPerfil };
