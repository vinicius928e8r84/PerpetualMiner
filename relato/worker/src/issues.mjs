const EXTENSAO_DA_IMAGEM = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function issuesDe(github, repo) {
  async function abrir({ titulo, corpo, etiquetas }) {
    const criada = await github.pedir('POST', `/repos/${repo}/issues`, { title: titulo, body: corpo, labels: etiquetas });
    return { numero: criada.number, url: criada.html_url };
  }

  async function comentar(numero, corpo) {
    await github.pedir('POST', `/repos/${repo}/issues/${numero}/comments`, { body: corpo });
  }

  async function reescrever(numero, corpo) {
    await github.pedir('PATCH', `/repos/${repo}/issues/${numero}`, { body: corpo });
  }

  return { abrir, comentar, reescrever };
}

const pastaDoMes = momento => new Date(momento).toISOString().slice(0, 7);

export function destinoPrivadoNoGitHub({ github, repo, agora }) {
  async function gravarArquivo(caminho, imagem) {
    await github.pedir('PUT', `/repos/${repo}/contents/${caminho}`, { message: `relato: ${caminho}`, content: imagem.base64 });
    return `https://github.com/${repo}/blob/HEAD/${caminho}?raw=true`;
  }

  async function guardarImagens({ captura, anexos = [] }, id) {
    const pasta = `relatos/${pastaDoMes(agora())}/${id}`;
    const nomes = [['captura', captura], ...anexos.map((anexo, posicao) => [`anexo-${posicao + 1}`, anexo])].filter(([, imagem]) => imagem);
    const links = {};
    for (const [nome, imagem] of nomes) links[nome] = await gravarArquivo(`${pasta}/${nome}.${EXTENSAO_DA_IMAGEM[imagem.mime]}`, imagem);
    return { captura: links.captura ?? null, anexos: anexos.map((anexo, posicao) => links[`anexo-${posicao + 1}`]) };
  }

  return { ...issuesDe(github, repo), guardarImagens };
}
