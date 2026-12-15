// PROTÓTIPO DESCARTÁVEL (#1051). O PerpetualMiner ligando o Anki sozinho: o roteiro simulado e o quadro
// do que dá para automatizar no Mac e no Windows. O arquivo “Ligar o Anki” não existe; os tempos são inventados.
(function (raiz) {
  'use strict';

  // `gestos` são as fases em que a pessoa precisa agir, entre o “Permitir” do Chrome e o arquivo já rodando.
  const SISTEMAS = {
    mac: { nome: 'Mac', arquivo: 'Ligar o Anki.dmg', gestos: ['baixado', 'disco', 'aviso'] },
    windows: { nome: 'Windows', arquivo: 'Ligar o Anki.exe', gestos: ['baixado'] },
  };
  const TEM_ANKI = { nao: 'sem o Anki', sim: 'com o Anki já instalado' };

  // O que o “Ligar o Anki” faria sem ninguém clicar. `dura` é a espera simulada de cada etapa, em segundos.
  const ETAPAS = {
    procurarEFaltou: { texto: 'Procurar o Anki neste computador: não achei, então eu instalo', dura: 1 },
    procurarEAchou: { texto: 'Procurar o Anki neste computador: achei', dura: 1 },
    baixar: { texto: { mac: 'Baixar o Anki do site oficial (220 MB)', windows: 'Baixar o Anki do site oficial (200 MB)' }, dura: 3, barra: 'etapa--com-barra' },
    instalar: { texto: { mac: 'Pôr o Anki na pasta Aplicativos', windows: 'Instalar o Anki, sem abrir janela' }, dura: 1.5 },
    fechar: { texto: 'Fechar o Anki, se ele estiver aberto', dura: 1 },
    conexao: { texto: 'Pôr a Conexão com o Anki dentro do Anki', dura: 1 },
    abrir: { texto: 'Abrir o Anki', dura: 1.2 },
    parear: { texto: 'Ligar o Anki a este navegador, sem código', dura: 1 },
    guardar: { texto: 'Criar o baralho Inglês e guardar o cartão', dura: 0.8 },
  };
  // Quem não tem o Anki passa pela primeira abertura dele, que pergunta o idioma: o roteiro para ali e continua depois.
  const ROTEIRO = {
    nao: { instalando: ['procurarEFaltou', 'baixar', 'instalar', 'conexao', 'abrir'], ligando: ['parear', 'guardar'] },
    sim: { instalando: ['procurarEAchou', 'fechar', 'conexao', 'abrir', 'parear', 'guardar'], ligando: [] },
  };
  const FASES_DA_PRIMEIRA_ABERTURA = { nao: ['idioma', 'confirma', 'ligando'], sim: [] };

  const GESTOS = {
    convite: 'clicar em “Ligar o Anki”',
    permissao: 'clicar em “Permitir” no pedido do Chrome',
    baixado: 'abrir o arquivo baixado',
    disco: 'dar dois cliques no ícone que aparece',
    aviso: 'clicar em “Abrir” no aviso do Mac',
    idioma: 'dar OK no idioma do Anki',
    confirma: 'confirmar o idioma (“Sim”)',
  };
  const ANTES_ERA = 'Hoje são 4 passos, cada um com várias ações: baixar e instalar o Anki, baixar e pôr a Conexão com o Anki, reiniciar o Anki e digitar o código que ele mostra.';

  const FALAS = {
    abertura: {
      antes: 'Este cartão ainda está só aqui, no navegador. Para guardá-lo e fazer os próximos, eu ligo o Anki, o programa onde você revisa os cartões. Não precisa ter o Anki nem saber mexer nele: se faltar, eu instalo e ajusto tudo.',
      depois: 'Os cartões ficam no Anki, o programa onde você revisa. Eu ligo o Anki para você: se faltar, eu instalo e ajusto tudo.',
    },
    papel: 'Seu papel é abrir 1 arquivo que eu baixo e confirmar o que o computador perguntar. Instalar, ajustar e ligar é comigo.',
    permissao: 'O Chrome pergunta se eu posso falar com o Anki. Clique em <b>Permitir</b>.',
    baixado: (arquivo) => `Baixei o arquivo <b>${arquivo}</b>. Abra-o: ele está nos downloads do Chrome, aqui em cima.`,
    disco: 'Agora dois cliques no ícone <b>Ligar o Anki</b>.',
    aviso: 'O Mac pergunta se pode abrir. Clique em <b>Abrir</b>.',
    instalando: 'Abriu. Daqui em diante é comigo: pode só olhar.',
    idioma: 'O Anki abriu pela primeira vez e pergunta em que idioma ele fala. É a única coisa que ele pergunta: confirme lá, e eu continuo.',
    ligado: {
      antes: 'Anki ligado. Criei o baralho <b>Inglês</b>, pelo idioma da legenda, e guardei nele o seu primeiro cartão, com a sua resposta.',
      depois: 'Anki ligado. Ele abre junto com o computador, e eu o reabro se ele parar.',
    },
  };

  // As janelas que não são do PerpetualMiner: desenhos do que o Chrome, o Mac e o Anki mostrariam.
  const JANELAS = {
    permissao: {
      dono: 'Chrome', lugar: 'esquerda',
      titulo: 'PerpetualMiner quer:',
      texto: 'Comunicar-se com aplicativos nativos cooperantes',
      recusar: 'Negar', aceitar: 'Permitir',
    },
    baixado: { dono: 'Chrome', lugar: 'direita', titulo: 'Downloads', aceitar: 'Abrir' },
    disco: { dono: 'Mac', lugar: 'meio', titulo: 'Ligar o Anki', texto: 'Dois cliques para começar' },
    aviso: {
      dono: 'Mac', lugar: 'meio',
      titulo: '“Ligar o Anki” é um app baixado da internet. Tem certeza de que quer abri-lo?',
      texto: 'O Chrome baixou este arquivo hoje. A Apple verificou e não encontrou software malicioso.',
      recusar: 'Cancelar', aceitar: 'Abrir',
    },
    idioma: {
      dono: 'Anki', lugar: 'meio', titulo: 'Anki',
      lista: ['English (United States)', 'Español', 'Português (Brasil)', 'Português (Portugal)'], marcado: 'Português (Brasil)',
      aceitar: 'OK',
    },
    confirma: {
      dono: 'Anki', lugar: 'meio', titulo: 'Anki',
      texto: 'O idioma da interface será Português (Brasil). Está correto?',
      recusar: 'Não', aceitar: 'Sim',
    },
  };
  const SO_O_SIM = 'Este protótipo só segue o caminho em que a pessoa aceita.';

  const IGUAL = 'Igual ao Mac.';
  const QUADRO = [
    {
      etapa: 'Começar: clicar em “Ligar o Anki” e em “Permitir”', quem: 'pessoa',
      mac: 'A extensão baixa o arquivo “Ligar o Anki” e pede a permissão do Chrome para falar com um programa do computador (a mesma que hoje o “Permitir abrir o Anki” pede). O Chrome não deixa uma extensão instalar nem abrir programa: por isso existe um arquivo, uma vez só.',
      windows: IGUAL,
      prova: 'Certo: são regras do Chrome. A permissão já existe hoje (ADR 0038).',
    },
    {
      etapa: 'Abrir o arquivo baixado', quem: 'pessoa',
      mac: 'Abrir o arquivo, dar dois cliques no ícone e confirmar o aviso do Mac (“Abrir”). O aviso só é esse, de 1 clique, com a assinatura da Apple; sem ela o Mac bloqueia e manda a pessoa aos Ajustes do Sistema.',
      windows: 'Abrir o arquivo (1 clique). Sem senha de administrador. Sem aviso só se o arquivo for assinado e já tiver reputação; sem isso aparece a tela azul “O Windows protegeu o computador”, com 2 cliques a mais.',
      prova: 'A conferir numa máquina de verdade, com o arquivo assinado.',
    },
    {
      etapa: 'Achar o Anki no computador', quem: 'sozinho',
      mac: 'Procura na pasta Aplicativos.',
      windows: 'Procura onde o instalador do Anki o registra.',
      prova: 'A Conexão com o Anki já acha o Anki por dentro dele; por fora, a conferir.',
    },
    {
      etapa: 'Instalar o Anki, se faltar', quem: 'sozinho', soPara: 'nao',
      mac: 'Baixa o Anki do site oficial (220 MB) e o copia para a pasta Aplicativos. Numa conta sem direito de administrador, vai para a pasta Aplicativos da própria pessoa.',
      windows: 'Baixa o instalador oficial (200 MB) e o roda em silêncio, sem janela e sem pergunta.',
      prova: 'Windows: as notas do Anki 26.11 falam da instalação em silêncio. Mac: a conferir. O tempo depende da internet (1 a 2 minutos a 20 Mbps, pela conta).',
    },
    {
      etapa: 'Pôr a Conexão com o Anki no Anki', quem: 'sozinho',
      mac: 'Copia a Conexão para a pasta de complementos do Anki, que a carrega ao abrir. Ninguém baixa nem arrasta nada.',
      windows: IGUAL,
      prova: 'É copiar arquivos. A conferir: num Anki que nunca abriu, e a pasta com o número da Conexão no AnkiWeb, para ela continuar se atualizando sozinha (ADR 0018).',
    },
    {
      etapa: 'Fechar e abrir o Anki', quem: 'sozinho',
      mac: 'Se o Anki estava aberto, pede para ele fechar, como se a pessoa fechasse, e abre de novo.',
      windows: IGUAL,
      prova: 'O “Consertar sozinho” já fecha e reabre o Anki hoje (ADR 0019). A conferir: com um cartão sendo editado, o Anki pergunta antes de fechar.',
    },
    {
      etapa: 'Primeira abertura do Anki: o idioma', quem: 'pessoa', soPara: 'nao',
      mac: 'O Anki pergunta o idioma dele e pede para confirmar (2 cliques). O perfil ele cria sozinho.',
      windows: IGUAL,
      prova: 'Certo: está no código do Anki. A conferir: se o “Ligar o Anki” consegue responder pela pessoa, gravando o idioma do computador antes de abrir (seriam 2 cliques a menos).',
    },
    {
      etapa: 'Ligar o Anki a este navegador (o Pareamento)', quem: 'decisao',
      mac: 'Sem código: o “Ligar o Anki” entrega o segredo aos dois lados, pelo mesmo canal que hoje reabre o Anki e que só responde à nossa extensão. Hoje a pessoa digita no Painel um código que o Anki mostra.',
      windows: IGUAL,
      prova: 'Muda uma decisão do dono: no ADR 0011 (09/11) ele escolheu o código e descartou esta saída. Se o código ficar, é 1 gesto a mais: ler no Anki e digitar.',
    },
    {
      etapa: 'Criar o Baralho e guardar o primeiro Cartão, com a resposta', quem: 'sozinho',
      mac: 'A Conexão cria o Baralho pelo Idioma e grava o Cartão. A resposta entra como a primeira revisão dele.',
      windows: IGUAL,
      prova: 'O Baralho já é assim hoje. Gravar a revisão é novo: a conferir.',
    },
    {
      etapa: 'Daí em diante', quem: 'sozinho',
      mac: 'Abrir o Anki junto com o computador, reabrir se ele parar e atualizar a Conexão.',
      windows: IGUAL,
      prova: 'Já existe hoje (ADR 0018, 0052 e 0057). O “Abrir o Anki com o computador” hoje vem desligado: passaria a vir ligado.',
    },
    {
      etapa: 'Cartões no celular', quem: 'pessoa',
      mac: 'Precisa da conta do AnkiWeb, que é da pessoa: criar e entrar é com ela, dentro do Anki. Fica fora do primeiro minuto.',
      windows: IGUAL,
      prova: 'A senha do AnkiWeb é da pessoa: o PerpetualMiner não a pede nem a guarda.',
    },
  ];
  const QUEM = { pessoa: 'A pessoa', sozinho: 'Sozinho', decisao: 'Sozinho, se o dono decidir' };
  const O_QUE_FALTA_EXISTIR = 'O arquivo “Ligar o Anki” (um para o Mac, um para o Windows) ainda não existe: é a proposta deste protótipo. Para abrir sem susto ele precisa da assinatura da Apple (conta de desenvolvedor, US$ 99 por ano) e de um certificado de assinatura do Windows (pago; preço a levantar). Nada disto foi testado numa máquina de verdade: o que está como “certo” saiu do código e das notas de versão do Anki 26.11, das regras do Chrome e do que o repositório já faz.';

  raiz.PrimeiroMinuto.SimuladoDoAnki = {
    SISTEMAS, TEM_ANKI, ETAPAS, ROTEIRO, FASES_DA_PRIMEIRA_ABERTURA, GESTOS, ANTES_ERA, FALAS, JANELAS, SO_O_SIM, QUADRO, QUEM, O_QUE_FALTA_EXISTIR,
  };
})(globalThis);
