import { describe, expect, it } from "vitest";
import { buildOperationalReplay } from "../analysis/operationalReplay";
import type { Portfolio, PortfolioValuationPoint, Simulation } from "../domain/types";
import type { PricePoint } from "../simulation/scenarioTypes";

const simulation: Simulation = {
  id: "simulation-1",
  name: "Replay PETR4",
  createdAt: "2026-05-22T00:00:00.000Z",
  updatedAt: "2026-05-22T00:00:00.000Z",
  baseAsset: {
    ticker: "PETR4",
    name: "PETR4 sintetica",
    initialPrice: 32,
  },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-calm_sideways",
  portfolioIds: ["portfolio-1"],
  runIds: [],
  journalEntryIds: [],
};

const portfolio: Portfolio = {
  id: "portfolio-1",
  simulationId: "simulation-1",
  name: "Acao + call vendida",
  createdAt: "2026-05-22T00:00:00.000Z",
  updatedAt: "2026-05-22T00:00:00.000Z",
  legs: [
    {
      id: "stock-1",
      assetClass: "stock",
      side: "buy",
      quantity: 100,
      entryPrice: 32,
      theoreticalPrice: null,
      manualPriceOverride: null,
      strike: null,
      expirationDays: null,
      volatility: null,
    },
    {
      id: "call-1",
      assetClass: "call",
      side: "sell",
      quantity: 100,
      entryPrice: 0.43,
      theoreticalPrice: 0.41,
      manualPriceOverride: 0.43,
      strike: 34,
      expirationDays: 30,
      volatility: 0.28,
    },
  ],
};

const pricePath: PricePoint[] = [
  { day: 0, underlyingPrice: 32, volatilityAnnual: 0.28 },
  { day: 10, underlyingPrice: 31, volatilityAnnual: 0.3 },
  { day: 30, underlyingPrice: 35, volatilityAnnual: 0.25 },
];

const portfolioValuations: PortfolioValuationPoint[] = [
  { day: 0, portfolioId: "portfolio-1", value: 3200, pnl: 0 },
  { day: 10, portfolioId: "portfolio-1", value: 3090, pnl: -110 },
  { day: 30, portfolioId: "portfolio-1", value: 3360, pnl: 160 },
];

describe("buildOperationalReplay", () => {
  it("clamps the selected day and summarizes the selected valuation point", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 99,
    });

    expect(replay.selectedDay).toBe(30);
    expect(replay.maxDay).toBe(30);
    expect(replay.selectedPrice).toBe(35);
    expect(replay.selectedPortfolioValue).toBe(3360);
    expect(replay.selectedPnl).toBe(160);
    expect(replay.selectedReturnPercent).toBeCloseTo(0.05, 4);
    expect(replay.daysElapsed).toBe(30);
  });

  it("selects the nearest available price and valuation points", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 11,
    });

    expect(replay.selectedDay).toBe(10);
    expect(replay.selectedPrice).toBe(31);
    expect(replay.selectedPortfolioValue).toBe(3090);
    expect(replay.selectedPnl).toBe(-110);
  });

  it("builds start, worst and final markers", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 10,
    });

    expect(replay.markers).toEqual([
      { id: "start", label: "Inicio", day: 0 },
      { id: "worst", label: "Pior ponto", day: 10 },
      { id: "final", label: "Final", day: 30 },
    ]);
  });

  it("builds leg decomposition from the day-zero baseline and strike distance", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 30,
    });

    expect(replay.legRows).toHaveLength(2);
    expect(replay.legRows[0]).toMatchObject({
      assetLabel: "Acao",
      operationLabel: "Compra",
      quantity: 100,
      entryValue: 3200,
      selectedValue: 3500,
      pnlContribution: 300,
    });
    expect(replay.legRows[1]).toMatchObject({
      assetLabel: "Call",
      operationLabel: "Venda",
      strike: 34,
      daysRemaining: 0,
      intrinsicValue: -100,
      selectedValue: -100,
    });
    expect(replay.legRows[1].pnlContribution).toBeCloseTo(
      replay.legRows[1].selectedValue - replay.legRows[1].entryValue,
      2,
    );
    expect(replay.relevantStrike).toMatchObject({
      strike: 34,
      relation: "above",
      label: "Acima do strike",
    });
  });

  it("marks strikes within two percent as near", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 30,
    });

    const nearReplay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath: [{ day: 30, underlyingPrice: 34.5, volatilityAnnual: 0.25 }],
      portfolioValuations,
      selectedDay: 30,
    });

    expect(replay.relevantStrike?.relation).toBe("above");
    expect(nearReplay.relevantStrike).toMatchObject({
      strike: 34,
      relation: "near",
      label: "Perto do strike",
    });
  });

  it("shows a clear expiration state for stock-only portfolios", () => {
    const stockOnlyPortfolio: Portfolio = {
      ...portfolio,
      legs: [portfolio.legs[0]],
    };

    const replay = buildOperationalReplay({
      simulation,
      portfolio: stockOnlyPortfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 10,
    });

    expect(replay.nearestExpirationDaysRemaining).toBeNull();
    expect(replay.relevantStrike).toBeNull();
    expect(replay.exerciseSummary).toMatchObject({
      status: "no-options",
      label: "Não há opções válidas nesta carteira",
      rows: [],
    });
  });

  it("handles empty price paths without crashing valid option legs", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath: [],
      portfolioValuations,
      selectedDay: 10,
    });

    expect(replay.selectedDay).toBe(0);
    expect(replay.maxDay).toBe(0);
    expect(replay.selectedPrice).toBe(0);
    expect(replay.legRows.find((row) => row.legId === "call-1")).toMatchObject({
      intrinsicValue: null,
      selectedValue: 0,
    });
    expect(replay.exerciseSummary).toMatchObject({
      status: "no-options",
      rows: [],
    });
  });

  it("does not create exercise rows for incomplete option legs", () => {
    const incompleteOptionPortfolio: Portfolio = {
      ...portfolio,
      legs: [
        portfolio.legs[0],
        {
          ...portfolio.legs[1],
          id: "partial-call-1",
          strike: 34,
          expirationDays: null,
        },
        {
          ...portfolio.legs[1],
          id: "partial-put-1",
          assetClass: "put",
          strike: null,
          expirationDays: 30,
        },
      ],
    };

    const replay = buildOperationalReplay({
      simulation,
      portfolio: incompleteOptionPortfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 10,
    });

    expect(replay.legRows.find((row) => row.legId === "partial-call-1")).toMatchObject({
      intrinsicValue: null,
      selectedValue: 0,
    });
    expect(replay.legRows.find((row) => row.legId === "partial-put-1")).toMatchObject({
      intrinsicValue: null,
      selectedValue: 0,
    });
    expect(replay.exerciseSummary).toMatchObject({
      status: "no-options",
      rows: [],
    });
  });

  it("uses exercise comparison concepts for valid option legs", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 30,
    });

    expect(replay.exerciseSummary.status).toBe("has-options");
    expect(replay.exerciseSummary.rows).toEqual([
      {
        legId: "call-1",
        label: "Call Venda",
        exerciseValue: -100,
        closeValue: -100,
        difference: 0,
      },
    ]);
    expect(replay.exerciseSummary).toMatchObject({
      exerciseValue: -100,
      closeValue: -100,
      difference: 0,
    });
  });

  it("uses analytical language without recommendation words", () => {
    const replay = buildOperationalReplay({
      simulation,
      portfolio,
      pricePath,
      portfolioValuations,
      selectedDay: 10,
    });
    const copy = [
      replay.reading,
      replay.exerciseSummary.label,
      replay.relevantStrike?.label ?? "",
    ]
      .join(" ")
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase();

    expect(copy).not.toContain("comprar");
    expect(copy).not.toContain("vender");
    expect(copy).not.toContain("operar");
    expect(copy).not.toContain("aprovado");
    expect(copy).not.toContain("rejeitado");
    expect(copy).not.toContain("vale a pena");
  });
});
