import { describe, expect, it } from "vitest";
import { formatAxisNumber, formatCurrency, formatNumber, formatPercent } from "./formatters";

describe("ui formatters", () => {
  it("formats currency, numbers, and percent values for the workbench", () => {
    expect(formatCurrency(1234.56)).toBe("R$ 1.234,56");
    expect(formatNumber(32.5)).toBe("32,50");
    expect(formatPercent(0.105)).toBe("10,50%");
  });

  it("formats negative zero currency as plain zero", () => {
    expect(formatCurrency(-0)).toBe("R$ 0,00");
    expect(formatCurrency(-0.004)).toBe("R$ 0,00");
  });
  it("formats chart axis numbers in pt-BR without forcing decimals", () => {
    expect(formatAxisNumber(60000)).toBe("60.000");
    expect(formatAxisNumber(-1250.5)).toBe("-1.250,5");
    expect(formatAxisNumber(0)).toBe("0");
  });
});
