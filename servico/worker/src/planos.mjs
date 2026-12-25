export function limitesDe(plano, planos) {
  const limites = planos.get(plano);
  if (!limites) throw new Error('a credencial tem um plano que não existe');
  return limites;
}

export function quemPaga({ pago }, tetos) {
  const grupo = pago ? 'pagantes' : 'teste';
  return { grupo, tetos: { grupo: tetos[grupo], rede: tetos.rede } };
}
