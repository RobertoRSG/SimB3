import { describe, expect, it } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import { buildOperationalAccountViewModel } from "../ui/operationalAccountViewModel";

const account: SimulatedAccount = {
  id: "account-1",
  simulationId: "sim-1",
  name: "Carteira simulada",
  initialCapital: 50000,
  cashBalance: 12000,
  currentDay: 90,
  createdAt: "2026-06-08T12:00:00.000Z",
  updatedAt: "2026-06-08T12:00:00.000Z",
  positions: [
    {
      id: "pos-1",
      accountId: "account-1",
      ticker: "PETR4",
      name: "PETR4 sintetica",
      assetClass: "stock",
      sector: "Energia",
      quantity: 500,
      averagePrice: 32,
      lastPrice: 34,
      volatilityAnnual: 0.32,
      driftAnnual: 0.06,
      openedAtDay: 0,
      updatedAtDay: 90,
      optionContractId: null,
      underlyingTicker: null,
      strike: null,
      expirationDay: null,
    },
  ],
};

describe("buildOperationalAccountViewModel", () => {
  it("formats account metrics and positions", () => {
    expect(buildOperationalAccountViewModel(account)).toMatchObject({
      title: "Carteira simulada",
      dayLabel: "Dia 90",
      initialCapital: "R$ 50.000,00",
      cashBalance: "R$ 12.000,00",
      equity: "R$ 29.000,00",
      positions: [
        {
          id: "pos-1",
          ticker: "PETR4",
          name: "PETR4 sintetica",
          sector: "Energia",
          quantity: "500,00",
          averagePrice: "R$ 32,00",
          lastPrice: "R$ 34,00",
          value: "R$ 17.000,00",
          allocation: "58,62%",
        },
      ],
    });
  });

  it("formats allocation rows including cash", () => {
    expect(buildOperationalAccountViewModel(account).allocation).toEqual([
      {
        ticker: "PETR4",
        name: "PETR4 sintetica",
        value: "R$ 17.000,00",
        percent: "58,62%",
      },
      {
        ticker: "CAIXA",
        name: "Saldo em caixa",
        value: "R$ 12.000,00",
        percent: "41,38%",
      },
    ]);
  });

  describe("result", () => {
    it("formats positive result (equity > initialCapital)", () => {
      const positiveAccount: SimulatedAccount = {
        ...account,
        initialCapital: 20000,
        cashBalance: 15000,
        positions: [
          {
            ...account.positions[0],
            quantity: 1000,
            lastPrice: 35,
          },
        ],
      };
      // equity = 15000 + (1000 * 35) = 50000
      // result = 50000 - 20000 = 30000
      // resultPercent = 30000 / 20000 = 1.5 = 150%

      const result = buildOperationalAccountViewModel(positiveAccount);
      expect(result.result.value).toMatch(/R\$ 30\.000,00/);
      expect(result.result.percent).toMatch(/^\+150,00%/);
      expect(result.result.positive).toBe(true);
    });

    it("formats negative result (equity < initialCapital)", () => {
      // The default account has:
      // equity = 12000 + 17000 = 29000
      // result = 29000 - 50000 = -21000
      // resultPercent = -21000 / 50000 = -0.42 = -42%

      const result = buildOperationalAccountViewModel(account);
      expect(result.result.value).toMatch(/^-R\$ 21\.000,00/);
      expect(result.result.percent).toMatch(/^-42,00%/);
      expect(result.result.positive).toBe(false);
    });

    it("formats zero result (equity === initialCapital)", () => {
      const zeroAccount: SimulatedAccount = {
        ...account,
        initialCapital: 29000,
        cashBalance: 12000,
        positions: [
          {
            ...account.positions[0],
            quantity: 500,
            lastPrice: 34,
          },
        ],
      };
      // equity = 12000 + (500 * 34) = 29000
      // result = 29000 - 29000 = 0
      // resultPercent = 0 / 29000 = 0

      const result = buildOperationalAccountViewModel(zeroAccount);
      expect(result.result.value).toMatch(/R\$ 0,00/);
      expect(result.result.percent).toBe("+0,00%");
      expect(result.result.positive).toBe(true);
    });
  });
});
