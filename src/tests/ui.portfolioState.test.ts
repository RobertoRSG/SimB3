import { describe, expect, it } from "vitest";
import type { Portfolio } from "../domain/types";
import {
  createPortfolioForSimulation,
  duplicatePortfolio,
  removePortfolioForSimulation,
  renamePortfolio,
} from "../ui/portfolioState";

const basePortfolio = (overrides: Partial<Portfolio> = {}): Portfolio => ({
  id: "portfolio-1",
  simulationId: "sim-1",
  name: "Carteira base",
  legs: [
    {
      id: "leg-stock",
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
      id: "leg-call",
      assetClass: "call",
      side: "sell",
      quantity: 100,
      entryPrice: 1.75,
      theoreticalPrice: 1.82,
      manualPriceOverride: 1.8,
      strike: 34,
      expirationDays: 30,
      volatility: 0.28,
    },
  ],
  createdAt: "2026-05-01T10:00:00.000Z",
  updatedAt: "2026-05-01T10:00:00.000Z",
  ...overrides,
});

describe("portfolio state operations", () => {
  it("createPortfolioForSimulation trims the name and links the portfolio to the simulation", () => {
    const portfolio = createPortfolioForSimulation("sim-1", "  Trava PETR4  ");

    expect(portfolio.id).toMatch(/^portfolio-/);
    expect(portfolio.simulationId).toBe("sim-1");
    expect(portfolio.name).toBe("Trava PETR4");
    expect(portfolio.legs).toHaveLength(1);
    expect(portfolio.createdAt).toBe(portfolio.updatedAt);
  });

  it("createPortfolioForSimulation rejects an empty or blank name", () => {
    expect(() => createPortfolioForSimulation("sim-1", "   ")).toThrow(
      "Portfolio name is required.",
    );
  });

  it("duplicatePortfolio creates a new portfolio ID and new leg IDs while preserving copied leg values", () => {
    const original = basePortfolio();

    const copy = duplicatePortfolio(original);

    expect(copy.id).toMatch(/^portfolio-/);
    expect(copy.id).not.toBe(original.id);
    expect(copy.simulationId).toBe(original.simulationId);
    expect(copy.name).toBe("Carteira base copia");
    expect(copy.createdAt).not.toBe(original.createdAt);
    expect(copy.updatedAt).toBe(copy.createdAt);
    expect(copy.legs).toHaveLength(original.legs.length);
    copy.legs.forEach((leg, index) => {
      expect(leg.id).toMatch(/^leg-/);
      expect(leg.id).not.toBe(original.legs[index].id);
      expect({ ...leg, id: original.legs[index].id }).toEqual(original.legs[index]);
    });
  });

  it("renamePortfolio trims the name and updates updatedAt without changing createdAt", () => {
    const original = basePortfolio();

    const renamed = renamePortfolio(original, "  Carteira defensiva  ");

    expect(renamed.id).toBe(original.id);
    expect(renamed.simulationId).toBe(original.simulationId);
    expect(renamed.name).toBe("Carteira defensiva");
    expect(renamed.legs).toBe(original.legs);
    expect(renamed.createdAt).toBe(original.createdAt);
    expect(renamed.updatedAt).not.toBe(original.updatedAt);
  });

  it("renamePortfolio rejects empty or blank names", () => {
    expect(() => renamePortfolio(basePortfolio(), "")).toThrow("Portfolio name is required.");
  });

  it("removePortfolioForSimulation deleting one of two portfolios for the same simulation succeeds", () => {
    const target = basePortfolio({ id: "portfolio-1" });
    const sibling = basePortfolio({ id: "portfolio-2", name: "Carteira 2" });
    const otherSimulation = basePortfolio({ id: "portfolio-1", simulationId: "sim-2" });

    const result = removePortfolioForSimulation(
      [target, sibling, otherSimulation],
      "sim-1",
      "portfolio-1",
    );

    expect(result).toEqual([sibling, otherSimulation]);
  });

  it("removePortfolioForSimulation deleting the last portfolio for a simulation throws", () => {
    const portfolio = basePortfolio();

    expect(() => removePortfolioForSimulation([portfolio], "sim-1", "portfolio-1")).toThrow(
      "Cannot remove the last portfolio for a simulation.",
    );
  });

  it("removePortfolioForSimulation does not count portfolios from another simulation when checking the last-portfolio guard", () => {
    const target = basePortfolio({ id: "portfolio-1", simulationId: "sim-1" });
    const otherSimulation = basePortfolio({ id: "portfolio-2", simulationId: "sim-2" });

    expect(() =>
      removePortfolioForSimulation([target, otherSimulation], "sim-1", "portfolio-1"),
    ).toThrow("Cannot remove the last portfolio for a simulation.");
  });
});
