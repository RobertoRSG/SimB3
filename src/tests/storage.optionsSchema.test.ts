import { describe, expect, it } from "vitest";
import type { ProjectState } from "../domain/types";
import { exportProject, importProject } from "../storage/projectExport";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { buildCatalogInitialAssetPrices } from "../catalog/initialAssetPrices";

const simulation = {
  id: "sim-1",
  name: "Opcoes PETR4",
  createdAt: "2026-07-01T12:00:00.000Z",
  updatedAt: "2026-07-01T12:00:00.000Z",
  baseAsset: { ticker: "PETR4", name: "PETR4 sintetica", initialPrice: 32 },
  initialAssetPrices: { ...buildCatalogInitialAssetPrices(), PETR4: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: null,
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

const assumptionRevisions = ensureInitialAssumptionRevisions([simulation], []).revisions;

const contract = {
  id: "option-call-32-d30",
  code: "PETR4-C32-D30",
  simulationId: "sim-1",
  accountId: "account-1",
  underlyingTicker: "PETR4",
  type: "call" as const,
  strike: 32,
  expirationDay: 30,
  source: "automatic" as const,
  exerciseStyle: "european" as const,
  multiplier: 1 as const,
  createdAt: "2026-07-01T12:00:00.000Z",
};

const quote = {
  id: "quote-call-32-d1",
  contractId: contract.id,
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  underlyingPrice: 33,
  marketPrice: 2.15,
  theoreticalPrice: 2.1,
  intrinsicValue: 1,
  timeValue: 1.1,
  delta: 0.61,
  theta: -0.04,
  volatilityAnnual: 0.28,
  moneyness: "ITM" as const,
};

const optionPosition = {
  id: "position-call-1",
  accountId: "account-1",
  ticker: contract.code,
  name: contract.code,
  assetClass: "call" as const,
  sector: "Opcoes",
  quantity: -2,
  averagePrice: 2,
  lastPrice: quote.marketPrice,
  volatilityAnnual: 0.28,
  driftAnnual: 0,
  openedAtDay: 1,
  updatedAtDay: 1,
  optionContractId: contract.id,
  underlyingTicker: contract.underlyingTicker,
  strike: contract.strike,
  expirationDay: contract.expirationDay,
};

const account = {
  id: "account-1",
  simulationId: "sim-1",
  name: "Conta operacional",
  initialCapital: 50_000,
  cashBalance: 50_430,
  currentDay: 1,
  positions: [optionPosition],
  createdAt: "2026-07-01T12:00:00.000Z",
  updatedAt: "2026-07-01T12:01:00.000Z",
};

const order = {
  id: "order-option-1",
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  side: "sell" as const,
  ticker: contract.code,
  assetClass: "call" as const,
  quantity: 2,
  price: quote.marketPrice,
  grossValue: 4.3,
  optionContractId: contract.id,
  createdAt: "2026-07-01T12:01:00.000Z",
};

const event = {
  id: "event-option-1",
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  kind: "option_expired" as const,
  label: "Opcao expirada",
  detail: contract.code,
  cashImpact: 0,
  portfolioValueAfter: 50_430,
  createdAt: "2026-07-01T12:01:00.000Z",
  metadata: { optionContractId: contract.id },
};

const snapshot = {
  id: "snapshot-1",
  segmentId: null,
  simulationId: "sim-1",
  accountId: "account-1",
  day: 1,
  cashBalance: 50_430,
  positionsValue: -4.3,
  equity: 50_425.7,
  absoluteResult: 425.7,
  returnPercent: 0.85,
  positionCount: 1,
  closingPrices: { PETR4: 33 },
  positions: [optionPosition],
  pendingOrders: [],
  createdAt: "2026-07-01T12:01:00.000Z",
};

function state(): ProjectState {
  return {
    simulations: [simulation],
    assumptionRevisions,
    portfolios: [],
    runs: [],
    journalEntries: [],
    tradeTheses: [{
      id: "thesis-1",
      simulationId: "sim-1",
      direction: "bullish",
      intensity: "moderate",
      horizonDays: 30,
      targetPrice: 34,
      invalidationPrice: 30,
      availableCapital: 5_000,
      maxAcceptableLoss: 1_000,
      notes: "Validar mercado de opcoes.",
      createdAt: "2026-07-01T12:00:00.000Z",
      updatedAt: "2026-07-01T12:00:00.000Z",
    }],
    simulatedAccounts: [structuredClone(account)],
    simulatedOrders: [structuredClone(order)],
    pendingOrders: [],
    timelineEvents: [structuredClone(event)],
    accountCheckpoints: [],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [structuredClone(snapshot)],
    optionContracts: [structuredClone(contract)],
    optionQuotes: [structuredClone(quote)],
  };
}

function currentExport(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...JSON.parse(exportProject(state(), "2026-07-01T12:02:00.000Z")),
    ...overrides,
  };
}

describe("options project schema 1.8", () => {
  it("round-trips a complete option contract, quote and lifecycle state", () => {
    const serialized = exportProject(state(), "2026-07-01T12:02:00.000Z");
    const parsed = JSON.parse(serialized);

    expect(parsed.schemaVersion).toBe("1.8.0");
    expect(parsed.optionContracts).toEqual([contract]);
    expect(parsed.optionQuotes).toEqual([quote]);
    expect(importProject(serialized)).toEqual(state());
  });

  it("requires option arrays in current-schema files", () => {
    const { optionContracts: _contracts, ...missingContracts } = currentExport();
    const { optionQuotes: _quotes, ...missingQuotes } = currentExport();

    expect(() => importProject(JSON.stringify(missingContracts))).toThrow(/optionContracts.*array/i);
    expect(() => importProject(JSON.stringify(missingQuotes))).toThrow(/optionQuotes.*array/i);
  });

  it.each([
    ["blank id", { ...contract, id: " " }],
    ["invalid type", { ...contract, type: "future" }],
    ["unsafe strike cents", { ...contract, strike: 32.001 }],
    ["unsafe expiration", { ...contract, expirationDay: Number.MAX_SAFE_INTEGER + 1 }],
    ["wrong multiplier", { ...contract, multiplier: 100 }],
    ["extra field", { ...contract, margin: 100 }],
  ])("rejects an option contract with %s", (_, invalid) => {
    expect(() => importProject(JSON.stringify(currentExport({ optionContracts: [invalid] })))).toThrow(
      /option contract/i,
    );
  });

  it("rejects an option contract whose expiration day is zero", () => {
    expect(() =>
      importProject(
        JSON.stringify(
          currentExport({
            simulatedAccounts: [{ ...account, positions: [] }],
            simulatedOrders: [],
            timelineEvents: [],
            dailyAccountSnapshots: [],
            optionContracts: [{ ...contract, expirationDay: 0 }],
            optionQuotes: [],
          }),
        ),
      ),
    ).toThrow(/invalid option contract/i);
  });

  it("rejects a strike that is only centesimal after tolerance-based rounding", () => {
    expect(() =>
      importProject(
        JSON.stringify(
          currentExport({
            simulatedAccounts: [{ ...account, positions: [] }],
            simulatedOrders: [],
            timelineEvents: [],
            dailyAccountSnapshots: [],
            optionContracts: [{ ...contract, strike: 32.00000000001 }],
            optionQuotes: [],
          }),
        ),
      ),
    ).toThrow(/invalid option contract/i);
  });

  it("rejects duplicate contract IDs and foreign contract ownership", () => {
    expect(() =>
      importProject(JSON.stringify(currentExport({ optionContracts: [contract, { ...contract }] }))),
    ).toThrow(/duplicate option contract/i);
    expect(() =>
      importProject(
        JSON.stringify(currentExport({ optionContracts: [{ ...contract, accountId: "account-foreign" }] })),
      ),
    ).toThrow(/option contract.*account/i);
  });

  it.each([
    ["negative market price", { ...quote, marketPrice: -0.01 }],
    ["nonfinite delta", { ...quote, delta: Number.POSITIVE_INFINITY }],
    ["day beyond expiration", { ...quote, day: 31 }],
    ["extra field", { ...quote, gamma: 0.03 }],
  ])("rejects an option quote with %s", (_, invalid) => {
    expect(() => importProject(JSON.stringify(currentExport({ optionQuotes: [invalid] })))).toThrow(
      /option quote/i,
    );
  });

  it("permits a zero-priced terminal OTM quote", () => {
    const terminal = {
      ...quote,
      id: "terminal-quote",
      day: contract.expirationDay,
      marketPrice: 0,
      theoreticalPrice: 0,
      intrinsicValue: 0,
      timeValue: 0,
      moneyness: "OTM" as const,
    };

    expect(importProject(JSON.stringify(currentExport({ optionQuotes: [terminal] }))).optionQuotes).toEqual([
      terminal,
    ]);
  });

  it("rejects delta outside the range implied by the resolved contract type", () => {
    const putContract = { ...contract, id: "option-put-32-d30", code: "PETR4-P32-D30", type: "put" as const };
    const isolated = {
      simulatedAccounts: [{ ...account, positions: [] }],
      simulatedOrders: [],
      timelineEvents: [],
      dailyAccountSnapshots: [],
    };
    const callQuote = { ...quote, delta: -0.01 };
    const putQuote = {
      ...quote,
      id: "quote-put-32-d1",
      contractId: putContract.id,
      delta: 0.01,
    };

    expect(() =>
      importProject(JSON.stringify(currentExport({ ...isolated, optionQuotes: [callQuote] }))),
    ).toThrow(/option quote.*delta/i);
    expect(() =>
      importProject(
        JSON.stringify(
          currentExport({ ...isolated, optionContracts: [putContract], optionQuotes: [putQuote] }),
        ),
      ),
    ).toThrow(/option quote.*delta/i);
  });

  it("rejects duplicate quote IDs, duplicate contract/day and invalid references", () => {
    expect(() =>
      importProject(JSON.stringify(currentExport({ optionQuotes: [quote, { ...quote }] }))),
    ).toThrow(/duplicate option quote/i);
    expect(() =>
      importProject(
        JSON.stringify(
          currentExport({ optionQuotes: [quote, { ...quote, id: "quote-other-id" }] }),
        ),
      ),
    ).toThrow(/contract.*day/i);
    expect(() =>
      importProject(JSON.stringify(currentExport({ optionQuotes: [{ ...quote, contractId: "missing" }] }))),
    ).toThrow(/option quote.*contract/i);
    expect(() =>
      importProject(
        JSON.stringify(currentExport({ optionQuotes: [{ ...quote, accountId: "account-foreign" }] })),
      ),
    ).toThrow(/option quote.*ownership/i);
  });

  it.each([
    ["position", { simulatedAccounts: [{ ...account, positions: [{ ...optionPosition, strike: 33 }] }] }],
    ["order", { simulatedOrders: [{ ...order, ticker: "WRONG" }] }],
    ["event", { timelineEvents: [{ ...event, metadata: { optionContractId: "missing" } }] }],
    [
      "snapshot position",
      { dailyAccountSnapshots: [{ ...snapshot, positions: [{ ...optionPosition, expirationDay: 29 }] }] },
    ],
  ])("rejects a semantic option %s mismatch", (_, overrides) => {
    expect(() => importProject(JSON.stringify(currentExport(overrides)))).toThrow(/option|contract/i);
  });

  it("requires null option metadata on current stock positions and orders", () => {
    const stockPosition = {
      ...optionPosition,
      id: "stock-position",
      ticker: "PETR4",
      name: "PETR4 sintetica",
      assetClass: "stock",
      optionContractId: null,
      underlyingTicker: "PETR4",
      strike: null,
      expirationDay: null,
    };
    const stockOrder = {
      ...order,
      id: "stock-order",
      ticker: "PETR4",
      assetClass: "stock",
      optionContractId: contract.id,
    };

    expect(() =>
      importProject(
        JSON.stringify(currentExport({ simulatedAccounts: [{ ...account, positions: [stockPosition] }] })),
      ),
    ).toThrow(/stock|ETF|option metadata/i);
    expect(() => importProject(JSON.stringify(currentExport({ simulatedOrders: [stockOrder] })))).toThrow(
      /stock|ETF|optionContractId/i,
    );
  });

  it("rejects a current option position whose accountId differs from its containing account", () => {
    expect(() =>
      importProject(
        JSON.stringify(
          currentExport({
            simulatedAccounts: [
              { ...account, positions: [{ ...optionPosition, accountId: "account-foreign" }] },
            ],
          }),
        ),
      ),
    ).toThrow(/option position.*account|owned option contract/i);
  });

  it("rejects a snapshot option position whose accountId differs from the snapshot account", () => {
    expect(() =>
      importProject(
        JSON.stringify(
          currentExport({
            dailyAccountSnapshots: [
              { ...snapshot, positions: [{ ...optionPosition, accountId: "account-foreign" }] },
            ],
          }),
        ),
      ),
    ).toThrow(/option position.*account|owned option contract/i);
  });

  it("rejects option references whose record ownership does not resolve to an account", () => {
    expect(() =>
      importProject(
        JSON.stringify(currentExport({ simulatedOrders: [{ ...order, accountId: "account-foreign" }] })),
      ),
    ).toThrow(/option order.*account|owned option contract/i);
    expect(() =>
      importProject(
        JSON.stringify(currentExport({ timelineEvents: [{ ...event, accountId: "account-foreign" }] })),
      ),
    ).toThrow(/option lifecycle event.*account|owned option contract/i);
  });

  it("imports legacy 1.5 without option arrays and normalizes omitted metadata without mutation", () => {
    const legacyPosition = { ...optionPosition } as Record<string, unknown>;
    delete legacyPosition.optionContractId;
    delete legacyPosition.underlyingTicker;
    delete legacyPosition.strike;
    delete legacyPosition.expirationDay;
    legacyPosition.assetClass = "stock";
    legacyPosition.ticker = "PETR4";
    const legacyOrder = { ...order } as Record<string, unknown>;
    delete legacyOrder.optionContractId;
    legacyOrder.assetClass = "stock";
    legacyOrder.ticker = "PETR4";
    const legacy = currentExport({
      schemaVersion: "1.5.0",
      simulatedAccounts: [{ ...account, positions: [legacyPosition] }],
      simulatedOrders: [legacyOrder],
      timelineEvents: [],
      dailyAccountSnapshots: [{ ...snapshot, positions: [legacyPosition] }],
    });
    delete legacy.optionContracts;
    delete legacy.optionQuotes;
    const before = structuredClone(legacy);

    const imported = importProject(JSON.stringify(legacy));

    expect(imported.optionContracts).toEqual([]);
    expect(imported.optionQuotes).toEqual([]);
    expect(imported.simulatedAccounts[0].positions[0]).toMatchObject({
      optionContractId: null,
      underlyingTicker: null,
      strike: null,
      expirationDay: null,
    });
    expect(imported.simulatedOrders[0].optionContractId).toBeNull();
    expect(imported.dailyAccountSnapshots[0].positions[0].optionContractId).toBeNull();
    expect(legacy).toEqual(before);

    const current = exportProject(imported, "2026-07-01T12:03:00.000Z");
    expect(importProject(current)).toEqual(imported);
  });

  it.each([
    ["account position optionContractId", { simulatedAccounts: [{ ...account, positions: [{ ...optionPosition, optionContractId: 42 }] }] }],
    ["account position underlyingTicker", { simulatedAccounts: [{ ...account, positions: [{ ...optionPosition, underlyingTicker: " " }] }] }],
    ["account position strike", { simulatedAccounts: [{ ...account, positions: [{ ...optionPosition, strike: 32.001 }] }] }],
    ["account position expirationDay", { simulatedAccounts: [{ ...account, positions: [{ ...optionPosition, expirationDay: 1.5 }] }] }],
    ["order optionContractId", { simulatedOrders: [{ ...order, optionContractId: 42 }] }],
    ["snapshot position strike", { dailyAccountSnapshots: [{ ...snapshot, positions: [{ ...optionPosition, strike: -1 }] }] }],
  ])("rejects invalid present legacy option metadata on %s", (_, override) => {
    const legacy = currentExport({ schemaVersion: "1.5.0", ...override });
    delete legacy.optionContracts;
    delete legacy.optionQuotes;

    expect(() => importProject(JSON.stringify(legacy))).toThrow(/option metadata/i);
  });

  it.each([
    ["account position", { simulatedAccounts: [{ ...account, positions: [{ ...optionPosition, assetClass: "stock", ticker: "PETR4", optionContractId: "fake" }] }] }],
    ["snapshot position", { simulatedAccounts: [{ ...account, positions: [] }], dailyAccountSnapshots: [{ ...snapshot, positions: [{ ...optionPosition, assetClass: "etf", ticker: "BOVA11", optionContractId: null, underlyingTicker: "fake" }] }] }],
  ])("rejects contradictory option metadata on a legacy spot %s", (_, override) => {
    const legacy = currentExport({
      schemaVersion: "1.5.0",
      simulatedOrders: [],
      timelineEvents: [],
      ...override,
    });
    delete legacy.optionContracts;
    delete legacy.optionQuotes;

    expect(() => importProject(JSON.stringify(legacy))).toThrow(/stock|ETF|option metadata/i);
  });

  it.each([
    ["account position", { simulatedAccounts: [account], dailyAccountSnapshots: [] }],
    ["snapshot position", { simulatedAccounts: [{ ...account, positions: [] }], dailyAccountSnapshots: [snapshot] }],
  ])("rejects a legacy %s option without migratable contracts", (_, override) => {
    const legacy = currentExport({
      schemaVersion: "1.5.0",
      simulatedOrders: [],
      timelineEvents: [],
      ...override,
    });
    delete legacy.optionContracts;
    delete legacy.optionQuotes;

    expect(() => importProject(JSON.stringify(legacy))).toThrow(/option position|option contract/i);
  });

  it.each([
    ["fake optionContractId", { ...order, assetClass: "stock", ticker: "PETR4", optionContractId: "fake" }],
    ["option asset class", { ...order, optionContractId: null }],
  ])("rejects a legacy order with %s", (_, legacyOrder) => {
    const legacy = currentExport({
      schemaVersion: "1.5.0",
      simulatedAccounts: [{ ...account, positions: [] }],
      simulatedOrders: [legacyOrder],
      timelineEvents: [],
      dailyAccountSnapshots: [],
    });
    delete legacy.optionContracts;
    delete legacy.optionQuotes;

    expect(() => importProject(JSON.stringify(legacy))).toThrow(/legacy option metadata|option order|option contract/i);
  });
});
