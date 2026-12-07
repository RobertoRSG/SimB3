import { describe, expect, it } from "vitest";
import type { SimulatedAccount } from "../account/accountTypes";
import type { SimulatedPendingOrder } from "../account/pendingOrderTypes";
import {
  buildOperationalMonteCarloDefaults,
  buildOperationalMonteCarloFingerprint,
} from "../analysis/operationalMonteCarlo";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import type { OptionContract } from "../options/optionTypes";
import type { MarketCandle } from "../simulation/marketSegmentTypes";
import {
  OPERATIONAL_ANALYSIS_PREPARATION_ERROR_MESSAGE,
  buildV2OperationalAnalysisInput,
  buildV2OperationalAnalysisParameters,
  hasV2OperationalAnalysisPendingOrders,
  isV2OperationalAnalysisEnabled,
  prepareV2OperationalAnalysis,
} from "../App";

const materializedAssets = ASSET_CATALOG.map((asset) => ({ ...asset }));
const assumptionRevisionId = "assumptions:simulation-1:0";

const heldContract: OptionContract = {
  id: "contract-held",
  code: "PETR4-C32-D60",
  simulationId: "simulation-1",
  accountId: "account-1",
  underlyingTicker: "PETR4",
  type: "call",
  strike: 32,
  expirationDay: 60,
  source: "automatic",
  exerciseStyle: "european",
  multiplier: 1,
  createdAt: "2026-07-17T12:00:00.000Z",
};

const unusedContract: OptionContract = {
  ...heldContract,
  id: "contract-unused",
  code: "PETR4-P28-D60",
  type: "put",
  strike: 28,
};

const account: SimulatedAccount = {
  id: "account-1",
  simulationId: "simulation-1",
  name: "Carteira simulada",
  initialCapital: 100_000,
  cashBalance: 92_800,
  currentDay: 30,
  positions: [
    {
      id: "position-vale3",
      accountId: "account-1",
      ticker: "VALE3",
      name: "VALE3 sintética",
      assetClass: "stock",
      sector: "Mineracao",
      quantity: 100,
      averagePrice: 62,
      lastPrice: 64,
      volatilityAnnual: 0.28,
      driftAnnual: 0.05,
      openedAtDay: 0,
      updatedAtDay: 30,
      optionContractId: null,
      underlyingTicker: null,
      strike: null,
      expirationDay: null,
    },
    {
      id: "position-option",
      accountId: "account-1",
      ticker: heldContract.code,
      name: heldContract.code,
      assetClass: "call",
      sector: "Opções",
      quantity: 2,
      averagePrice: 4,
      lastPrice: 5,
      volatilityAnnual: 0.32,
      driftAnnual: 0,
      openedAtDay: 5,
      updatedAtDay: 30,
      optionContractId: heldContract.id,
      underlyingTicker: heldContract.underlyingTicker,
      strike: heldContract.strike,
      expirationDay: heldContract.expirationDay,
    },
  ],
  createdAt: "2026-07-17T12:00:00.000Z",
  updatedAt: "2026-07-17T12:00:00.000Z",
};

const confirmedCandles: MarketCandle[] = [
  candle("PETR4", 30, 35),
  candle("VALE3", 30, 66),
  candle("PETR4", 31, 999),
];

const pendingOrder: SimulatedPendingOrder = {
  id: "pending-1",
  simulationId: account.simulationId,
  accountId: account.id,
  kind: "limit",
  side: "buy",
  ticker: "PETR4",
  assetClass: "stock",
  quantity: 10,
  limitPrice: 30,
  reservedCash: 300,
  blockedQuantity: 0,
  status: "pending",
  createdDay: 30,
  createdAt: "2026-07-17T12:00:00.000Z",
  updatedAt: "2026-07-17T12:00:00.000Z",
  filledDay: null,
  filledPrice: null,
  filledOrderId: null,
  filledSegmentId: null,
  filledCandleId: null,
  cancelledAt: null,
  discardedAt: null,
};

describe("App V2 operational analysis helpers", () => {
  it.each([
    {
      label: "visible risk stage",
      input: {
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market" as const,
        analysisMode: "risk" as const,
        hasActiveAccount: true,
      },
      expected: true,
    },
    {
      label: "options workspace",
      input: {
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "options" as const,
        analysisMode: "risk" as const,
        hasActiveAccount: true,
      },
      expected: false,
    },
    {
      label: "V1 workspace",
      input: {
        isV2WorkspaceEnabled: false,
        v2WorkspaceTab: "market" as const,
        analysisMode: "risk" as const,
        hasActiveAccount: true,
      },
      expected: false,
    },
    {
      label: "market stage",
      input: {
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market" as const,
        analysisMode: "market" as const,
        hasActiveAccount: true,
      },
      expected: false,
    },
    {
      label: "onboarding without account",
      input: {
        isV2WorkspaceEnabled: true,
        v2WorkspaceTab: "market" as const,
        analysisMode: "risk" as const,
        hasActiveAccount: false,
      },
      expected: false,
    },
  ])("enables the worker only for the $label", ({ input, expected }) => {
    expect(isV2OperationalAnalysisEnabled(input)).toBe(expected);
  });

  it("builds the worker input from the confirmed account snapshot", () => {
    const input = buildV2OperationalAnalysisInput({
      account,
      optionContracts: [heldContract, unusedContract],
      confirmedMarketCandles: confirmedCandles,
      assets: materializedAssets,
      riskFreeRate: 0.105,
      assumptionRevisionId,
      parameters: buildV2OperationalAnalysisParameters(),
    });

    expect(input).not.toBeNull();
    expect(input?.account).toBe(account);
    expect(input?.contracts).toEqual([heldContract]);
    expect(input?.assets).toEqual(materializedAssets);
    expect(input?.assets).not.toBe(materializedAssets);
    expect(input?.initialPrices).toMatchObject({ PETR4: 35, VALE3: 66 });
    expect(input?.initialPrices.PETR4).not.toBe(999);
    expect(input?.riskFreeRate).toBe(0.105);
    expect(input?.parameters).toEqual(buildOperationalMonteCarloDefaults());
  });

  it("uses the catalog synthetic price when a held asset has no confirmed candle", () => {
    const input = buildV2OperationalAnalysisInput({
      account: {
        ...account,
        positions: account.positions.map((position) =>
          position.ticker === "VALE3"
            ? { ...position, lastPrice: 123.45 }
            : position,
        ),
      },
      optionContracts: [heldContract],
      confirmedMarketCandles: [],
      assets: materializedAssets,
      riskFreeRate: 0.105,
      assumptionRevisionId,
      parameters: buildV2OperationalAnalysisParameters(),
    });

    expect(input?.initialPrices).toMatchObject({ PETR4: 42.7, VALE3: 79.11 });
    expect(input?.initialPrices.VALE3).not.toBe(123.45);
  });

  it("returns no worker input until the account has a position", () => {
    expect(
      buildV2OperationalAnalysisInput({
        account: { ...account, positions: [] },
        optionContracts: [heldContract],
        confirmedMarketCandles: confirmedCandles,
        assets: materializedAssets,
        riskFreeRate: 0.105,
        assumptionRevisionId,
        parameters: buildV2OperationalAnalysisParameters(),
      }),
    ).toBeNull();
  });

  it("keeps pending orders outside the input fingerprint and exposes only a notice flag", () => {
    const input = buildV2OperationalAnalysisInput({
      account,
      optionContracts: [heldContract],
      confirmedMarketCandles: confirmedCandles,
      assets: materializedAssets,
      riskFreeRate: 0.105,
      assumptionRevisionId,
      parameters: buildV2OperationalAnalysisParameters(),
    });
    expect(input).not.toBeNull();
    if (input === null) return;

    const fingerprint = buildOperationalMonteCarloFingerprint(input);
    expect(hasV2OperationalAnalysisPendingOrders(account, [])).toBe(false);
    expect(hasV2OperationalAnalysisPendingOrders(account, [pendingOrder])).toBe(true);
    expect(
      hasV2OperationalAnalysisPendingOrders(account, [
        { ...pendingOrder, status: "filled" },
        { ...pendingOrder, id: "foreign", accountId: "another-account" },
      ]),
    ).toBe(false);
    expect(buildOperationalMonteCarloFingerprint(input)).toBe(fingerprint);
    expect(input).not.toHaveProperty("pendingOrders");
  });

  it.each([
    {
      label: "missing option contract",
      sourceAccount: account,
      contracts: [] as OptionContract[],
      candles: confirmedCandles,
    },
    {
      label: "missing catalog asset",
      sourceAccount: {
        ...account,
        positions: [
          {
            ...account.positions[0],
            ticker: "UNKNOWN3",
            name: "Ativo ausente",
          },
        ],
      },
      contracts: [heldContract],
      candles: confirmedCandles,
    },
    {
      label: "invalid confirmed price",
      sourceAccount: account,
      contracts: [heldContract],
      candles: [
        ...confirmedCandles.filter(
          (item) => !(item.ticker === "PETR4" && item.day === account.currentDay),
        ),
        candle("PETR4", account.currentDay, Number.NaN),
      ],
    },
  ])("turns $label into a safe preparation error", ({ label, sourceAccount, contracts, candles }) => {
    const preparation = prepareV2OperationalAnalysis({
      account: sourceAccount,
      optionContracts: contracts,
      confirmedMarketCandles: candles,
      assets: materializedAssets,
      riskFreeRate: 0.105,
      assumptionRevisionId,
      parameters: buildV2OperationalAnalysisParameters(),
    });

    expect(preparation.workerInput).toBeNull();
    expect(preparation.panelInput.account).toBe(sourceAccount);
    expect(preparation.fingerprint).toBe(`${assumptionRevisionId}:operational-risk-invalid`);
    if (label === "missing option contract") {
      expect(preparation.errorMessage).toContain("contract-held");
      expect(preparation.errorMessage).toMatch(/revise|remova/i);
    } else if (label === "missing catalog asset") {
      expect(preparation.errorMessage).toContain("UNKNOWN3");
      expect(preparation.errorMessage).toMatch(/revise|remova/i);
    } else {
      expect(preparation.errorMessage).toBe(
        OPERATIONAL_ANALYSIS_PREPARATION_ERROR_MESSAGE,
      );
    }
    expect(preparation.errorMessage).not.toMatch(/\n|\bat\s+\w|stack/i);
  });

  it("sanitizes the missing identifier instead of exposing diagnostic details", () => {
    const unsafeIdentifier = "contract-held\nError: private-stack-detail";
    const preparation = prepareV2OperationalAnalysis({
      account: {
        ...account,
        positions: account.positions.map((position) =>
          position.assetClass === "call"
            ? { ...position, optionContractId: unsafeIdentifier }
            : position,
        ),
      },
      optionContracts: [],
      confirmedMarketCandles: confirmedCandles,
      assets: materializedAssets,
      riskFreeRate: 0.105,
      assumptionRevisionId,
      parameters: buildV2OperationalAnalysisParameters(),
    });

    expect(preparation.workerInput).toBeNull();
    expect(preparation.errorMessage).toContain("contract-held");
    expect(preparation.errorMessage).not.toContain("private-stack-detail");
    expect(preparation.errorMessage).not.toContain("Error:");
  });
});

function candle(ticker: string, day: number, close: number): MarketCandle {
  return {
    id: `segment-1:${ticker}:${day}`,
    segmentId: "segment-1",
    simulationId: account.simulationId,
    accountId: account.id,
    ticker,
    day,
    open: close,
    high: close,
    low: close,
    close,
    effectiveVolatilityAnnual: 0.28,
  };
}
