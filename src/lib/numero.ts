/** Lê números digitados com vírgula (6,29) ou ponto (6.29) */
export function lerDecimal(texto: string): number {
  const limpo = texto.includes(',') ? texto.replace(/\./g, '').replace(',', '.') : texto
  const n = parseFloat(limpo)
  return Number.isFinite(n) ? n : NaN
}
