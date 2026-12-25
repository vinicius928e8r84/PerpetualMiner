const OPENVERSE = 'https://api.openverse.org/v1/images/';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const LICENCAS_DO_OPENVERSE = { cc0: 'CC0', by: 'CC BY', 'by-sa': 'CC BY-SA' };
const LICENCA_QUE_SERVE = /^(CC0|CC BY(?:-SA)?)(?: (\d\.\d))?(?: [a-z]+)?$/;
const PAGINAS_DAS_LICENCAS = { CC0: 'publicdomain/zero/', 'CC BY': 'licenses/by/', 'CC BY-SA': 'licenses/by-sa/' };
const MINIATURAS = [
  /^https:\/\/api\.openverse\.org\/v1\/images\/[0-9a-f-]{36}\/thumb\/$/,
  /^https:\/\/(?:thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/thumb\/[0-9a-f]\/[0-9a-f]{2}\/[^/\\?#]+\/(?:[a-z0-9]+-)*500px-[^/\\?#]+$/,
];
const FOTOS_POR_BUSCA = 8;
const TETO_DA_CONSULTA = 100;
const PALAVRAS_SEGUIDAS_QUE_JA_SAO_A_FRASE = 5;
const PARTE_DAS_PALAVRAS_QUE_JA_E_A_FRASE = 3 / 4;
const CARACTERES_DO_HTML = { '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&nbsp;': ' ', '&#160;': ' ', '&amp;': '&' };
const NADA_ACHADO = Object.freeze({ falha: 'foto_nao_achada', nanos: 0 });
const BUSCA_FORA = Object.freeze({ falha: 'fornecedor_fora', nanos: 0 });

export const CABECALHOS_DA_BUSCA = Object.freeze({ 'User-Agent': 'PerpetualMiner/1.0 (https://github.com/vinicius928e8r84/PerpetualMiner)' });
export const ehMiniatura = endereco => typeof endereco === 'string' && MINIATURAS.some(forma => forma.test(endereco));

const palavras = texto => String(texto ?? '').normalize('NFC').toLowerCase().replace(/\p{Cf}/gu, '').replace(/[‘’]/g, "'").match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}\p{N}]+)*/gu) ?? [];
const semAcentoNemApostrofo = palavra => palavra.normalize('NFD').replace(/[\p{M}']/gu, '');
const paraComparar = texto => palavras(texto).map(semAcentoNemApostrofo).filter(Boolean);
const cabeNaBusca = consulta => consulta !== '' && consulta.length <= TETO_DA_CONSULTA;
const ehDaWeb = endereco => /^https?:\/\//.test(endereco);
const semHtml = texto => String(texto ?? '').replace(/<[^>]*>/g, ' ').replace(/&(?:lt|gt|quot|nbsp|amp|#0?39|#160);/g, sinal => CARACTERES_DO_HTML[sinal]).replace(/\s+/g, ' ').trim();
export const estaCompleta = foto => ehMiniatura(foto.miniatura) && Boolean(foto.autor) && temLicencaQueServe(foto) && [foto.original, foto.pagina].every(ehDaWeb);

function temLicencaQueServe({ licenca, paginaDaLicenca }) {
  const [, nome, versao] = LICENCA_QUE_SERVE.exec(licenca) ?? [];
  const [, caminho] = /^https?:\/\/creativecommons\.org\/([^?#]+)/.exec(paginaDaLicenca) ?? [];
  return Boolean(nome && caminho) && `${caminho}/`.startsWith(`${PAGINAS_DAS_LICENCAS[nome]}${versao ? `${versao}/` : ''}`);
}

function levaUmTrecho(daConsulta, daFrase) {
  const inicios = daFrase.slice(PALAVRAS_SEGUIDAS_QUE_JA_SAO_A_FRASE - 1);
  return inicios.some((_, inicio) => ` ${daConsulta.join(' ')} `.includes(` ${daFrase.slice(inicio, inicio + PALAVRAS_SEGUIDAS_QUE_JA_SAO_A_FRASE).join(' ')} `));
}

function levaQuaseToda(daConsulta, daFrase) {
  const diferentes = [...new Set(daFrase)];
  return diferentes.filter(palavra => daConsulta.includes(palavra)).length >= diferentes.length * PARTE_DAS_PALAVRAS_QUE_JA_E_A_FRASE;
}

function levaAFrase(consulta, frase) {
  const [daConsulta, daFrase] = [consulta, frase].map(paraComparar);
  return levaQuaseToda(daConsulta, daFrase) || levaUmTrecho(daConsulta, daFrase);
}

function fotoDoOpenverse(item) {
  const nome = Object.hasOwn(LICENCAS_DO_OPENVERSE, item.license) ? LICENCAS_DO_OPENVERSE[item.license] : '';
  return {
    miniatura: item.thumbnail,
    original: item.url,
    pagina: item.foreign_landing_url,
    titulo: semHtml(item.title),
    autor: semHtml(item.creator),
    licenca: nome && `${nome} ${item.license_version ?? ''}`.trim(),
    paginaDaLicenca: item.license_url,
  };
}

function fotoDoCommons(pagina) {
  const [informacao = {}] = pagina.imageinfo ?? [];
  const valor = campo => semHtml(informacao.extmetadata?.[campo]?.value);
  return {
    miniatura: informacao.thumburl?.split('?')[0],
    original: informacao.url,
    pagina: informacao.descriptionurl,
    titulo: String(pagina.title ?? '').replace(/^File:/, ''),
    autor: valor('Artist'),
    licenca: valor('LicenseShortName'),
    paginaDaLicenca: valor('LicenseUrl'),
  };
}

function soAQueServe(item, lerAFoto) {
  try {
    const foto = lerAFoto(item);
    return estaCompleta(foto) ? [foto] : [];
  } catch {
    return [];
  }
}

const FONTES = [
  {
    contada: true,
    endereco: consulta => `${OPENVERSE}?${new URLSearchParams({ q: consulta, page_size: FOTOS_POR_BUSCA, license: Object.keys(LICENCAS_DO_OPENVERSE).join(','), mature: 'false' })}`,
    itens: dados => dados.results,
    lerAFoto: fotoDoOpenverse,
  },
  {
    endereco: consulta => `${COMMONS}?${new URLSearchParams({
      action: 'query', format: 'json', formatversion: 2,
      generator: 'search', gsrsearch: `${consulta} filetype:bitmap`, gsrnamespace: 6, gsrlimit: FOTOS_POR_BUSCA,
      prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: 500, iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist',
    })}`,
    itens: dados => (dados.query?.pages ?? []).filter(Boolean).sort((a, b) => a.index - b.index),
    lerAFoto: fotoDoCommons,
  },
];

export function criarABuscaDeFoto({ buscar, prazoEmMs, contar }) {
  async function pedirA({ endereco, itens, lerAFoto }, consulta) {
    const resposta = await buscar(endereco(consulta), { headers: CABECALHOS_DA_BUSCA, signal: AbortSignal.timeout(prazoEmMs) });
    const dados = await resposta.json();
    if (!resposta.ok || dados.error) return BUSCA_FORA;
    const fotos = itens(dados).flatMap(item => soAQueServe(item, lerAFoto));
    return fotos.length > 0 ? { fotos, nanos: 0 } : NADA_ACHADO;
  }

  async function pedirSeCouber(fonte, consulta) {
    const { recusa, volta } = fonte.contada ? await contar() : {};
    return recusa ? { falha: recusa, volta, nanos: 0 } : pedirA(fonte, consulta);
  }

  async function procurar({ consulta, frase }) {
    const limpa = palavras(consulta).join(' ');
    if (!cabeNaBusca(limpa) || levaAFrase(limpa, frase)) return NADA_ACHADO;
    const semFoto = [];
    for (const fonte of FONTES) {
      const achado = await pedirSeCouber(fonte, limpa).catch(() => BUSCA_FORA);
      if (achado.fotos) return achado;
      semFoto.push(achado);
    }
    return semFoto.find(({ volta }) => volta) ?? semFoto.at(-1);
  }

  return { procurar };
}
