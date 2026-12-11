/** "2,20" ou "2.20" -> 220 centavos. Nulo se não for um valor monetário válido. */
export function toCents(input: string): number | null {
  const normalized = input.trim().replace(/^R\$\s*/i, "").replace(/\./g, input.includes(",") ? "" : ".").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

export function centsToInput(cents: number | null | undefined) {
  return cents === null || cents === undefined ? "" : (cents / 100).toFixed(2).replace(".", ",");
}
