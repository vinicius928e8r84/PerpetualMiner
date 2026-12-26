const vm = require('node:vm');
const ativo = process.env.__STRYKER_ACTIVE_MUTANT__;
const original = vm.createContext;
vm.createContext = (objeto = {}, ...resto) => {
  const contexto = original(objeto, ...resto);
  if (ativo !== undefined) vm.runInContext(`globalThis.__stryker__ = { activeMutant: ${JSON.stringify(ativo)} }`, contexto);
  return contexto;
};
