import { describe, expect, it } from "vitest";
import type { PayoffPoint } from "../pricing/portfolio";
import { buildPayoffDiagnostics } from "../analysis/payoffDiagnostics";

describe("buildPayoffDiagnostics", () => {
  it("finds finite max gain, max loss, and breakeven in a bounded payoff range", () => {
    const payoffSeries: PayoffPoint[] = [
      { price: 28, payoff: -200 },
      { price: 30, payoff: -100 },
      { price: 32, payoff: 0 },
      { price: 34, payoff: 200 },
      { price: 36, payoff: 200 },
    ];

    expect(buildPayoffDiagnostics(payoffSeries, 32)).toEqual({
      maxGain: { kind: "finite", value: 200 },
      maxLoss: { kind: "finite", value: -200 },
      breakevens: [32],
      riskProfile: "range-bound",
      zones: {
        profit: ["Lucro estimado acima de R$ 32,00 no intervalo analisado."],
        loss: ["Prejuizo estimado abaixo de R$ 32,00 no intervalo analisado."],
        neutral: ["Equilibrio proximo de R$ 32,00."],
      },
    });
  });

  it("detects unlimited upside for a long stock-like curve at the upper edge", () => {
    const payoffSeries: PayoffPoint[] = [
      { price: 16, payoff: -1600 },
      { price: 32, payoff: 0 },
      { price: 48, payoff: 1600 },
    ];

    const diagnostics = buildPayoffDiagnostics(payoffSeries, 32);

    expect(diagnostics.maxGain).toEqual({ kind: "unlimited", value: null });
    expect(diagnostics.maxLoss).toEqual({ kind: "finite", value: -1600 });
    expect(diagnostics.riskProfile).toBe("unlimited");
  });

  it("detects unlimited upside in a multi-point stock-like grid", () => {
    const payoffSeries: PayoffPoint[] = [
      { price: 16, payoff: -1600 },
      { price: 20, payoff: -1200 },
      { price: 24, payoff: -800 },
      { price: 28, payoff: -400 },
      { price: 32, payoff: 0 },
      { price: 36, payoff: 400 },
      { price: 40, payoff: 800 },
      { price: 44, payoff: 1200 },
      { price: 48, payoff: 1600 },
    ];

    const diagnostics = buildPayoffDiagnostics(payoffSeries, 32);

    expect(diagnostics.maxGain).toEqual({ kind: "unlimited", value: null });
    expect(diagnostics.maxLoss).toEqual({ kind: "finite", value: -1600 });
    expect(diagnostics.riskProfile).toBe("unlimited");
  });

  it("detects unlimited loss when payoff keeps falling at the upper edge", () => {
    const payoffSeries: PayoffPoint[] = [
      { price: 16, payoff: 200 },
      { price: 24, payoff: 200 },
      { price: 32, payoff: 200 },
      { price: 40, payoff: -600 },
      { price: 48, payoff: -1400 },
    ];

    const diagnostics = buildPayoffDiagnostics(payoffSeries, 32);

    expect(diagnostics.maxGain).toEqual({ kind: "finite", value: 200 });
    expect(diagnostics.maxLoss).toEqual({ kind: "unlimited", value: null });
    expect(diagnostics.riskProfile).toBe("unlimited");
  });

  it("describes U-shaped payoff zones across two breakevens", () => {
    const payoffSeries: PayoffPoint[] = [
      { price: 20, payoff: 1000 },
      { price: 30, payoff: 0 },
      { price: 35, payoff: -500 },
      { price: 40, payoff: 0 },
      { price: 50, payoff: 1000 },
    ];

    expect(buildPayoffDiagnostics(payoffSeries, 35).zones).toEqual({
      profit: [
        "Lucro estimado abaixo de R$ 30,00 no intervalo analisado.",
        "Lucro estimado acima de R$ 40,00 no intervalo analisado.",
      ],
      loss: ["Prejuizo estimado entre R$ 30,00 e R$ 40,00 no intervalo analisado."],
      neutral: ["Equilibrio proximo de R$ 30,00.", "Equilibrio proximo de R$ 40,00."],
    });
  });

  it("describes inverted U-shaped payoff zones across two breakevens", () => {
    const payoffSeries: PayoffPoint[] = [
      { price: 20, payoff: -1000 },
      { price: 30, payoff: 0 },
      { price: 35, payoff: 500 },
      { price: 40, payoff: 0 },
      { price: 50, payoff: -1000 },
    ];

    expect(buildPayoffDiagnostics(payoffSeries, 35).zones).toEqual({
      profit: ["Lucro estimado entre R$ 30,00 e R$ 40,00 no intervalo analisado."],
      loss: [
        "Prejuizo estimado abaixo de R$ 30,00 no intervalo analisado.",
        "Prejuizo estimado acima de R$ 40,00 no intervalo analisado.",
      ],
      neutral: ["Equilibrio proximo de R$ 30,00.", "Equilibrio proximo de R$ 40,00."],
    });
  });

  it("returns unknown bounds for empty payoff data", () => {
    expect(buildPayoffDiagnostics([], 32)).toEqual({
      maxGain: { kind: "unknown", value: null },
      maxLoss: { kind: "unknown", value: null },
      breakevens: [],
      riskProfile: "undefined",
      zones: {
        profit: ["Não há pontos de payoff suficientes para mapear lucro."],
        loss: ["Não há pontos de payoff suficientes para mapear prejuízo."],
        neutral: [],
      },
    });
  });
});
