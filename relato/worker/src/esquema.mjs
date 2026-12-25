import { imagem, inteiro, lista, logico, numero, objeto, opcao, texto } from './validar.mjs';

export const FORMATO_MAIS_ANTIGO = 1;
export const FORMATO = 2;
export const TETO_DO_CORPO = 24 * 1024 * 1024;
export const LIMITE_DA_DESCRICAO = 2000;
export const MAXIMO_DE_ANEXOS = 3;
const MEGABYTE = 1024 * 1024;
const TETO_DA_CAPTURA = 2 * MEGABYTE;
const TETO_DE_UM_ANEXO = 5 * MEGABYTE;

export const TIPOS_DE_ANEXO = ['image/png', 'image/jpeg', 'image/webp'];

const FORMAS = {
  versao: /^\d{1,4}(?:\.\d{1,4}){0,3}$/,
  idioma: /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,2}$/,
  codigoDaVoz: /^[A-Z]{3}-\d{1,3}$/,
  palavra: /^[a-z][a-z0-9_]{0,39}$/,
  rotuloDeAtalho: /^[\p{L}\p{N}+ ]{1,30}$/u,
  instalacao: /^[A-Za-z0-9-]{8,64}$/,
  hora: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/,
  nomeDoErro: /^[A-Za-z][\w$]{0,59}$/,
  arquivoDoPacote: /^[\w./-]{1,80}$/,
  idDoErro: /^e-[0-9a-f]{4,8}$/,
  passoDaTrilha: /^[\w./-]{1,60}$/,
  tag: /^[A-Za-z][A-Za-z0-9-]{0,29}$/,
  tipoMime: /^[a-z]+\/[a-z0-9.+-]+$/,
};

const IDIOMAS = ['en', 'ru'];
const IDIOMAS_DA_FRASE = [...IDIOMAS, 'es', 'fr', 'ja', 'de', 'ko', 'it', 'zh', 'pt'];
const SISTEMAS = ['Windows', 'macOS', 'Linux', 'ChromeOS', 'Android', 'outro'];
const TEMAS = ['escuro', 'claro'];
const POR_ONDE = ['lugar-fixo', 'aviso-de-erro', 'frase-errada', 'frase-da-lista', 'atalho', 'site-sem-suporte'];
const FONTES = ['youtube', 'netflix', 'primevideo', 'max', 'disneyplus', 'starplus', 'kinopoisk', 'web'];
const LEITORES = ['tabela', 'faixa-nativa', 'visual', 'nenhum'];
const PASSOS_DA_BOAS_VINDAS = ['minerar', 'atalho', 'conta', 'anki', 'ia', 'automatica', 'nivel', 'chave', 'envio', 'pronto'];
const NIVEIS = ['iniciante', 'intermediario', 'avancado'];
const RESERVAS = ['openai', 'nenhuma'];
const FRENTES = ['frase_com_audio', 'ouvir_primeiro', 'lacuna', 'producao', 'ditado', 'criacao'];
const SOTAQUES = ['com', 'co.uk', 'com.au', 'co.in', 'ca', 'ie', 'co.za', 'ru'];
const IMAGENS = ['foto-real', 'gerada-por-ia'];
const MODOS_DA_IA = ['plano-do-chatgpt', 'chave-da-openai', 'nenhum'];
const CONTEXTOS_DE_ERRO = ['service-worker', 'painel', 'popup', 'pagina', 'foto'];
const TIPOS_DA_TRILHA = ['tela', 'mensagem', 'acao'];
const AREAS_DO_ANKI = ['custos', 'baralhos', 'vocabulario', 'ajustes', 'envios'];
const BOTOES = ['no-player', 'no-canto'];
const RESULTADOS_SEM_CODIGO = ['sem-resposta'];
const PALAVRAS_DA_FRASE = ['auto', 'termo'];
const ESTADOS_DA_FRASE = ['enviada', 'pendente'];
const ESTADOS_DO_PASSO = ['falhou', 'esperando'];
const ESTADOS_DA_FOTO = ['lida', 'falhou'];

export const TELAS = [
  'overlay', 'popup', 'minerar-foto', 'outra',
  /^painel\/(?:frases|anki(?:\/(?:custos|baralhos|vocabulario|ajustes|envios))?|configuracoes(?:\/(?:conta|atalhos|ia|chave|anki|aparencia|perigo))?)$/,
  /^boas-vindas\/passo-\d{1,2}$/,
];

const palavra = texto(40, FORMAS.palavra);
const codigo = texto(10, FORMAS.codigoDaVoz);
const contagem = inteiro(0, 99999);
const porIdioma = campos => objeto(Object.fromEntries(IDIOMAS.map(lang => [lang, objeto(campos)])));

const mineracaoAutomatica = objeto({
  ...Object.fromEntries(IDIOMAS.map(lang => [lang, objeto({ ligada: logico, hoje: contagem, limite: contagem })])),
  ultimoEvento: objeto({ quando: texto(17, FORMAS.hora), acao: opcao(['saved', 'skip']), motivo: palavra, idioma: opcao(IDIOMAS) }),
});

const ajustesDeEnvio = porIdioma({
  nivel: opcao(NIVEIS), imagens: opcao(IMAGENS), vozDaPalavra: opcao(SOTAQUES), vozDaFrase: opcao(SOTAQUES), reserva: opcao(RESERVAS), frente: opcao(FRENTES),
});

const trilha = lista(objeto({ ha: inteiro(0, 86400), tipo: opcao(TIPOS_DA_TRILHA), codigo: texto(60, FORMAS.passoDaTrilha), resultado: palavra }), 30);

const erros = lista(objeto({
  contexto: opcao(CONTEXTOS_DE_ERRO), nome: texto(60, FORMAS.nomeDoErro), arquivo: texto(80, FORMAS.arquivoDoPacote), linha: contagem, vezes: contagem, quando: texto(17, FORMAS.hora), fundo: logico,
}), 20);

const video = objeto({
  fonte: opcao(FONTES),
  leitor: opcao(LEITORES),
  haVideo: logico,
  videos: contagem,
  telaCheia: logico,
  tocando: logico,
  idiomaDaCaptura: opcao(IDIOMAS_DA_FRASE),
  ultimaTentativa: opcao([FORMAS.codigoDaVoz, ...RESULTADOS_SEM_CODIGO]),
  botao: opcao(BOTOES),
  tentado: objeto({ tabela: logico, haviaTrack: logico, candidatosVisuais: contagem }),
});

const frase = objeto({ fonte: opcao(FONTES), idioma: opcao(IDIOMAS_DA_FRASE), palavra: opcao(PALAVRAS_DA_FRASE), estado: opcao(ESTADOS_DA_FRASE), termos: contagem });

const fotos = objeto({
  quantas: contagem,
  itens: lista(objeto({ estado: opcao(ESTADOS_DA_FOTO), codigo, tipo: texto(40, FORMAS.tipoMime), tamanho: inteiro(0, 99999999) }), 10),
});

export const ESQUEMA_PUBLICO = objeto({
  versao: texto(20, FORMAS.versao),
  navegador: objeto({ chrome: inteiro(0, 999), sistema: opcao(SISTEMAS) }),
  idioma: texto(20, FORMAS.idioma),
  janela: objeto({ largura: contagem, altura: contagem }),
  tema: opcao(TEMAS),
  tela: opcao(TELAS),
  por: opcao(POR_ONDE),
  codigo,
  mineracaoAutomatica,
  boasVindas: objeto({ passo: opcao(PASSOS_DA_BOAS_VINDAS), terminou: logico, jaConectouAoAnki: logico, estadoDoPasso: opcao(ESTADOS_DO_PASSO), codigo }),
  conexao: objeto({ respondeu: logico, versao: texto(20, FORMAS.versao), pareada: logico, perfilEscolhido: logico, outrasCopias: contagem }),
  envio: objeto({ etapa: palavra, terminouComo: palavra, cartoes: contagem, falhas: contagem, codigos: lista(palavra, 5) }),
  ajustesDeEnvio,
  ia: objeto({ modo: opcao(MODOS_DA_IA), geminiConfigurado: logico }),
  conta: objeto({ entrou: logico, sync: objeto({ estado: palavra, codigo: palavra }) }),
  atalhos: objeto({ legenda: texto(30, FORMAS.rotuloDeAtalho), selecao: texto(30, FORMAS.rotuloDeAtalho), reportar: texto(30, FORMAS.rotuloDeAtalho) }),
  fila: contagem,
  hora: texto(17, FORMAS.hora),
  trilha,
  erros,
  idDoUltimoErro: texto(10, FORMAS.idDoErro),
  video,
  frase,
  anki: objeto({ area: opcao(AREAS_DO_ANKI), consertarSozinho: palavra, versaoMostrada: texto(20, FORMAS.versao) }),
  fotos,
  popup: objeto({ quadrosDaMineracao: objeto({ en: palavra, ru: palavra }), aviso: codigo }),
});

const forma = objeto({ tag: texto(30, FORMAS.tag), classes: lista(texto(80), 10), atributos: lista(texto(60), 20) });

export const ESQUEMA_PRIVADO = objeto({
  captura: imagem(['image/jpeg'], TETO_DA_CAPTURA),
  anexos: lista(imagem(TIPOS_DE_ANEXO, TETO_DE_UM_ANEXO), MAXIMO_DE_ANEXOS),
  endereco: texto(2048),
  legenda: objeto({ texto: texto(1000), forma: lista(forma, 4) }),
  tempoDoVideo: objeto({ atual: numero(0, 86400 * 10), duracao: numero(0, 86400 * 10) }),
  ultimaTentativaDeMinerar: texto(500),
  frase: objeto({
    texto: texto(1000),
    palavras: lista(texto(100), 20),
    contexto: objeto({ fonte: texto(100), titulo: texto(300), detalhe: texto(300) }),
  }),
  mensagensDosErros: lista(texto(500), 20),
});

export const ESQUEMA_DO_RELATO = objeto({
  formato: inteiro(FORMATO_MAIS_ANTIGO, FORMATO),
  instalacao: texto(64, FORMAS.instalacao),
  publico: ESQUEMA_PUBLICO,
  privado: ESQUEMA_PRIVADO,
  descricao: texto(LIMITE_DA_DESCRICAO),
});
