const grupos = parte => (parte ? parte.split(':') : []);

function blocoDoIPv6(ip) {
  const [antes, depois] = ip.split('::').map(grupos);
  const zeros = depois ? Array(Math.max(8 - antes.length - depois.length, 0)).fill('0') : [];
  return [...antes, ...zeros, ...(depois ?? [])].slice(0, 4).map(grupo => Number.parseInt(grupo, 16).toString(16)).join(':');
}

export function redeDe(requisicao) {
  const ip = requisicao.headers.get('cf-connecting-ip') ?? 'sem-ip';
  return ip.includes(':') && !ip.includes('.') ? blocoDoIPv6(ip.toLowerCase()) : ip;
}
