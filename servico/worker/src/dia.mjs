const DIA_EM_MS = 86_400_000;
const BRASILIA_EM_MS = 3 * 3_600_000;

export const diaDe = agora => Math.floor((agora - BRASILIA_EM_MS) / DIA_EM_MS);
export const diaEmUtcDe = agora => Math.floor(agora / DIA_EM_MS);
export const fimDoDiaEmUtc = dia => (dia + 1) * DIA_EM_MS;
export const fimDoDia = dia => ((dia + 1) * DIA_EM_MS) + BRASILIA_EM_MS;
