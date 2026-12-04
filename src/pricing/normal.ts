export function normalCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const scaledX = Math.abs(x) / Math.sqrt(2);
  const t = 1 / (1 + 0.3275911 * scaledX);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;

  const erf =
    1 -
    (((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp(-scaledX * scaledX));

  return 0.5 * (1 + sign * erf);
}
