export const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const numberFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const axisNumberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
});

export const percentFormatter = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const compactPercentFormatter = new Intl.NumberFormat("pt-BR", {
  style: "percent",
  minimumFractionDigits: 0,
  maximumFractionDigits: 12,
});

export function formatCurrency(value: number): string {
  return normalizeSpacing(currencyFormatter.format(normalizeCurrencyValue(value)));
}

export function formatNumber(value: number): string {
  return normalizeSpacing(numberFormatter.format(value));
}

/** Rótulo de eixo numérico no padrão brasileiro: 60.000 e 1,5. */
export function formatAxisNumber(value: number): string {
  return normalizeSpacing(axisNumberFormatter.format(value));
}

export function formatPercent(value: number): string {
  return normalizeSpacing(percentFormatter.format(value));
}

export function formatCompactPercent(value: number): string {
  return normalizeSpacing(compactPercentFormatter.format(value));
}

function normalizeSpacing(value: string): string {
  return value.replace(/\u00a0/g, " ");
}

function normalizeCurrencyValue(value: number): number {
  const cents = Math.round(value * 100) / 100;

  return cents === 0 ? 0 : value;
}
