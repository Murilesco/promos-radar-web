/**
 * Buscas da régua (scripts/avaliar-busca.mjs): o que a pessoa digita e o teste (regex) que o NOME do produto
 * precisa passar para contar como certo. Acrescente aqui toda busca que der problema.
 */
export const CASOS = [
  // já funcionavam com a busca nova (0012)
  ['ps5', /\bps5\b|playstation 5/i],
  ['playstation 5', /\bps5\b|playstation 5/i],
  ['tenis nike', /t[eê]nis.*nike|nike.*t[eê]nis/i],
  ['airfryer', /air ?fryer/i],
  ['iphone15', /iphone 15/i],
  ['iphone 15', /iphone 15/i],
  ['ssd 1tb', /\bssd\b.*1 ?tb|1 ?tb.*\bssd\b/i],
  ['placa de video rtx 4060', /4060/i],
  ['s25', /\bs25\b/i],
  // sinônimos: a pessoa escreve de um jeito, o catálogo de outro
  ['celular samsung', /(celular|smartphone|galaxy).*samsung|samsung.*(celular|smartphone|galaxy)/i],
  ['smartphone xiaomi', /xiaomi|redmi|poco/i],
  ['televisao', /\btv\b|televis/i],
  ['tv 55', /(\btv\b|televis).*55|55.*(\btv\b|televis)/i],
  ['geladeira', /geladeira|refrigerador/i],
  ['fone bluetooth', /fone|headphone|headset|earbuds|buds/i],
  ['maquina de lavar', /lava(r|dora)|lava e seca/i],
  // plural e singular
  ['fones de ouvido', /fone/i],
  ['tenis de corrida', /t[eê]nis/i],
  ['monitores gamer', /monitor/i],
  // erro de digitação
  ['aifryer', /air ?fryer/i],
  ['iphnoe 15', /iphone/i],
  ['samsumg galaxy', /galaxy/i],
  // o catálogo tem produtos escritos «Notbook» (nome errado na origem): eles também são notebooks certos
  ['notbook', /notebook|notbook/i],
  // comuns
  ['notebook gamer', /notebook/i],
  ['cadeira gamer', /cadeira/i],
  ['whey protein', /whey/i],
  ['creatina', /creatina/i],
  ['cafeteira', /cafeteira|caf[eé]/i],
  ['monitor gamer 27', /monitor/i],
  ['smart tv samsung', /(\btv\b|televis).*samsung|samsung.*(\btv\b|televis)/i],
];

export const TOPO = 5;

/** Nota de uma busca: quantos dos TOPO primeiros nomes passam no teste, e se o 1º passa. */
export function notaDaBusca(nomes, teste) {
  const certos = nomes.slice(0, TOPO).filter((n) => teste.test(n)).length;
  return { certos, precisao: certos / TOPO, primeiro: Boolean(nomes[0] && teste.test(nomes[0])) };
}
