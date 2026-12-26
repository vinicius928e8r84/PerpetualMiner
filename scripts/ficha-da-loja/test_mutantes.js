'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');

const AQUI = __dirname;
const TESTES = ['test_ficha.js', 'test_ficha_publica.js', 'test_origem.js', '../ci/test_publicacao_em_dia_ficha.js', 'test_sincronizar.js', 'test_pendencia.js', 'test_painel.js'].map(teste => path.join(AQUI, teste));
const F = 'scripts/ficha-da-loja/ficha.js';
const S = 'scripts/ficha-da-loja/sincronizar.js';
const P = 'scripts/ficha-da-loja/ficha-publica.js';
const E = 'scripts/ci/ficha-da-loja-em-dia.js';
const O = 'scripts/ficha-da-loja/origem.js';
const V = 'scripts/ficha-da-loja/privado.js';
const L = 'scripts/ficha-da-loja/painel.js';

const MUTANTES = [
  ['o espaço extra passa a contar como diferença', F, ".replace(/\\s+/g, ' ')", ".replace(/\\s+ /g, ' ')", ['test_ficha.js']],
  ['texto diferente deixa de contar', F, 'colapsar(ficha[campo]) !== colapsar(lido[campo])', 'colapsar(ficha[campo]) === colapsar(lido[campo])', ['test_ficha.js']],
  ['justificativa diferente deixa de contar', F, 'colapsar(ficha.justificativas[nome]) !== colapsar(lido.justificativas?.[nome])', 'colapsar(ficha.justificativas[nome]) === colapsar(lido.justificativas?.[nome])', ['test_ficha.js']],
  ['imagem trocada deixa de contar', F, 'JSON.stringify(hashes[grupo]) !== JSON.stringify(registradas?.[grupo])', 'JSON.stringify(hashes[grupo]) === JSON.stringify(registradas?.[grupo])', ['test_ficha.js']],
  ['a impressão da imagem ignora o conteúdo', F, 'crypto.createHash(\'sha256\').update(bytes)', 'crypto.createHash(\'sha256\').update(\'igual\')', ['test_ficha.js']],
  ['o resumo deixa de ser o do manifest', F, 'resumo: manifesto.description', "resumo: 'outro'", ['test_ficha.js']],
  ['a página pública diferente da descrição passa', P, "colapsar(ficha.descricao) !== colapsar(publica.descricao)", "false", ['test_ficha_publica.js']],
  ['o número de capturas deixa de ser conferido', P, 'ficha.imagens.capturas.length !== publica.capturas', 'false', ['test_ficha_publica.js']],
  ['a página de outro item vale', P, 'item[0] !== id', 'false', ['test_ficha_publica.js']],
  ['imagem sem link conta como imagem', P, "typeof valor === 'string' && /^https:\\/\\//.test(valor)", "typeof valor === 'string'", ['test_ficha_publica.js']],
  ['resposta de erro da loja é lida como página', P, 'if (!resposta.ok)', 'if (false)', ['test_ficha_publica.js']],
  ['sem diferença deixa de dar "em dia"', E, 'if (!diferentes.length)', 'if (diferentes.length)', ['test_publicacao_em_dia_ficha.js']],
  ['o atraso conta do commit mais novo e não do mais antigo', E, 'Math.min(...quando)', 'Math.max(...quando)', ['test_publicacao_em_dia_ficha.js']],
  ['sem achar o commit o check inventa um atraso', E, 'if (quando.some(hora => hora === null))', 'if (false)', ['test_publicacao_em_dia_ficha.js']],
  ['sem ler a página o check diz "em dia"', E, "return desconhecido(NOME, `não li", "return emDia(NOME, `não li", ['test_publicacao_em_dia_ficha.js']],
  ['sem mudança a execução salva e envia mesmo assim', S, 'if (!mudanca.haMudanca) {', 'if (false) {', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o ensaio salva de verdade', S, 'if (ensaio) return ensaiar(', 'if (false) return ensaiar(', ['test_sincronizar.js', 'test_pendencia.js']],
  ['com mudança o script não salva nada', S, 'mudanca.haMudanca ? await salvarRascunho(contexto) : estado', 'estado', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o envio pendente deixa de ser lembrado', S, 'estado.pendenteDeEnvio ? PASSOS.enviar : PASSOS.conferir', 'PASSOS.conferir', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o envio que o painel recusou conta como enviado', S, 'if (!envio.enviado) {', 'if (false) {', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o rascunho salvo não deixa o envio pendente', S, 'pendenteDeEnvio: true, rascunho', 'pendenteDeEnvio: false, rascunho', ['test_sincronizar.js', 'test_pendencia.js']],
  ['depois de enviar o envio segue pendente', S, 'pendenteDeEnvio: false, sincronizado: impressao,', 'pendenteDeEnvio: true, sincronizado: impressao,', ['test_sincronizar.js', 'test_pendencia.js']],
  ['as imagens não são registradas depois do envio', S, '{ ...pendente, imagens: hashesDasImagens(ficha.imagens) }', 'pendente', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a ficha igual abre o painel mesmo assim', S, 'if (jaSincronizada(ficha, estado)) {', 'if (false) {', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a ficha que mudou nunca entra', S, 'if (jaSincronizada(ficha, estado)) {', 'if (true) {', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o rascunho pendente é esquecido quando a ficha não mudou', S, '!estado.pendenteDeEnvio && estado.sincronizado', 'estado.sincronizado', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o ensaio sem diferença conta como sincronizado', S, 'guardarOEstado: ensaio ? () => {} : guardarOEstado', 'guardarOEstado', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a imagem trocada não muda a impressão da ficha', F, 'justificativas, imagens: hashesDasImagens(ficha.imagens) }', 'justificativas }', ['test_ficha.js']],
  ['a pendência só é gravada depois da confirmação', S, 'guardarOEstado(pendente);', '', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a imagem conta como enviada antes da confirmação', S, 'const pendente = { ...estado,', 'const pendente = { ...estadoSincronizado(ficha),', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o rascunho que ninguém enviou conta como sincronizado', S, 'PASSOS.enviar : PASSOS.conferir', 'PASSOS.enviar : PASSOS.registrar', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o status do painel não encerra a pendência', S, 'PASSOS.aguardar : PASSOS.registrar', 'PASSOS.aguardar : PASSOS.enviar', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a revisão anterior ao rascunho encerra a pendência', S, 'estado.rascunho?.revisaoAnterior ? PASSOS.aguardar : PASSOS.registrar', 'PASSOS.registrar', ['test_sincronizar.js', 'test_pendencia.js']],
  ['sem ler o status, conta que não havia revisão', S, 'rascunhoDaFicha(ficha, !semRevisao)', 'rascunhoDaFicha(ficha, situacao === SITUACOES.emRevisao)', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a opção errada é ignorada', S, '|| argv.some(opcao => !OPCOES.includes(opcao))', '', ['test_sincronizar.js', 'test_pendencia.js']],
  ['duas opções juntas passam', S, 'argv.length > 1 ||', '', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a ficha fora da main abre o painel', S, 'conferirAOrigem(RAIZ, arquivosDaFicha(RAIZ, ficha));', '', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o registro ilegível vale como vazio', S, "if (erro.code === 'ENOENT')", 'if (true)', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o caminho relativo passa', S, 'if (!path.isAbsolute(caminho))', 'if (false)', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o perfil dentro do repositório passa', S, "if (relativo.split(path.sep)[0] !== '..')", 'if (false)', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a saída mostra o e-mail', S, 'registrar(semEmail(linha))', 'registrar(linha)', ['test_sincronizar.js', 'test_pendencia.js']],
  ['o erro mostra o e-mail', S, 'erro.message = semEmail(erro.message);', '', ['test_sincronizar.js', 'test_pendencia.js']],
  ['a ordem das permissões muda a impressão', F, 'Object.keys(ficha.justificativas).sort()', 'Object.keys(ficha.justificativas)', ['test_ficha.js']],
  ['a leitura da página pública fica sem prazo', P, ', signal: AbortSignal.timeout(prazo)', '', ['test_ficha_publica.js']],
  ['o clone velho passa sem buscar a main', O, "git(raiz, 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main');", '', ['test_origem.js']],
  ['a ficha diferente da main passa', O, 'if (diferentes.length)', 'if (false)', ['test_origem.js']],
  ['o registro é gravado por cima, sem renomear', V, 'const temporario = `${arquivo}.${process.pid}.tmp`;', 'const temporario = arquivo;', ['test_sincronizar.js']],
  ['o registro nasce legível por outros', V, 'ARQUIVO_SO_DO_DONO = 0o600', 'ARQUIVO_SO_DO_DONO = 0o644', ['test_sincronizar.js']],
  ['o print mostra o e-mail do formulário', L, 'mask: [mascara], ', '', [['test_painel.js', 'nemAInspecaoNemOPrintMostramAConta']]],
  ['o print mostra a barra da conta', L, 'y: ALTURA_DA_BARRA_DA_CONTA, width, height: height - ALTURA_DA_BARRA_DA_CONTA', 'y: 0, width, height', [['test_painel.js', 'nemAInspecaoNemOPrintMostramAConta']]],
  ['a inspeção mostra o e-mail', L, "semEmail(rotulos.find(texto => typeof texto === 'string') ?? '')", "(rotulos.find(texto => typeof texto === 'string') ?? '')", [['test_painel.js', 'nemAInspecaoNemOPrintMostramAConta']]],
  ['a aba Status desconhecida vale como rascunho', L, "visivel(STATUS.emRevisao).or(visivel(STATUS.rascunho)).first().waitFor();", 'visivel(STATUS.abaPublicado).first().waitFor();', [['test_painel.js', 'leASituacaoNaAbaStatus']]],
  ['o envio é procurado na aba Status, que não tem o botão', L, "await ir(pagina, 'privacidade');\n      await campo(pagina, 'finalidadeUnica', TEXTOS.finalidadeUnica.rotulo);", '', [['test_painel.js', 'semMudancaDeTextoMasComEnvioPendenteSoEnvia']]],
  ['o painel que não confirma o rascunho vale como salvo', L, "throw new Error('o painel não confirmou que salvou o rascunho; nada foi enviado para revisão');", 'return;', [['test_painel.js', 'seOPainelNaoConfirmaOSalvamentoNadaVaiParaRevisao']]],
  ['o diálogo de envio fica sem confirmação', L, "await pagina.getByRole('dialog').getByRole('button', { name: BOTOES.confirmar }).click();", '', [['test_painel.js', 'oQueDifereEPreenchidoSalvoEEnviadoUmaVez']]],
  ['o envio vale sem o painel mostrar a revisão', L, 'await pagina.getByText(BOTOES.emRevisao).first().waitFor();', '', [['test_painel.js', 'oQueDifereEPreenchidoSalvoEEnviadoUmaVez', 'envioQueOPainelNaoMostraEmRevisaoNaoViraEnviado']]],
  ['o perfil sem login vira "campo não achado"', L, 'if (perfilSemLogin(pagina)) throw new PerfilSemLogin(MENSAGEM_SEM_LOGIN);\n  return {', 'return {', [['test_painel.js', 'perfilSemLoginDizComoRefazer']]],
  ['as capturas antigas ficam no painel', L, 'await remover.first().click();', 'break;', [['test_painel.js', 'oQueDifereEPreenchidoSalvoEEnviadoUmaVez']]],
  ['o laço das capturas antigas nunca para', L, 'if (tentativas >= LIMITE_DE_CAPTURAS)', 'if (false)', [['test_painel.js', 'capturaAntigaQueNaoSaiNaoSeguePraSalvar']]],
];

function passaComOMutante(teste, cenarios, mutante) {
  const [, arquivo, de, para] = mutante;
  const resultado = spawnSync(process.execPath, ['-r', path.join(AQUI, 'mutante.js'), teste, ...cenarios], { encoding: 'utf8', env: { ...process.env, PM_MUTANTE: JSON.stringify({ arquivo, de, para }) }, timeout: 240000 });
  assert.notStrictEqual(resultado.status, 99, `o mutante não colou: ${resultado.stderr}`);
  return resultado.status === 0;
}

const filtro = process.argv[2];
const sobreviventes = [];
for (const mutante of MUTANTES) {
  if (filtro && !mutante[0].includes(filtro)) continue;
  const mortos = mutante[4].map(item => [].concat(item)).some(([nome, ...cenarios]) => !passaComOMutante(TESTES.find(teste => teste.endsWith(nome)), cenarios, mutante));
  console.log(`${mortos ? 'morto     ' : 'SOBREVIVEU '} ${mutante[0]}`);
  if (!mortos) sobreviventes.push(mutante[0]);
}
assert.deepStrictEqual(sobreviventes, [], `mutantes que nenhum teste pegou: ${sobreviventes.join('; ')}`);
console.log('ok test_mutantes');
