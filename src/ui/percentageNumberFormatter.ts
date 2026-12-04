export function formatPercentageNumber(value: number): string {
  if (!Number.isFinite(value)) return "valor inválido";
  return `${toPlainDecimal(value).replace(".", ",")}%`;
}

function toPlainDecimal(value: number): string {
  const source = value.toString();
  const exponentIndex = source.search(/e/i);
  if (exponentIndex === -1) return source;

  const [mantissa, exponentText] = source.split(/e/i);
  const exponent = Number(exponentText);
  const sign = mantissa.startsWith("-") ? "-" : "";
  const unsigned = mantissa.replace(/^[+-]/, "");
  const [whole, fraction = ""] = unsigned.split(".");
  const digits = `${whole}${fraction}`;
  const decimalIndex = whole.length + exponent;
  if (decimalIndex <= 0) return `${sign}0.${"0".repeat(-decimalIndex)}${digits}`;
  if (decimalIndex >= digits.length) {
    return `${sign}${digits}${"0".repeat(decimalIndex - digits.length)}`;
  }
  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
}
