import { describe, expect, it } from "vitest";
import { createDailyAccountSnapshot } from "../account/dailyAccountSnapshot";
import { createSimulatedAccount } from "../account/accountFactory";
import { applySimulatedOrder } from "../account/orderSimulator";
import type { TimelineEvent } from "../account/accountTypes";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import { ensureInitialAssumptionRevisions } from "../assumptions/assumptionMigration";
import { ASSET_CATALOG, findCatalogAsset } from "../catalog/assetCatalog";
import type { ProjectState, Simulation } from "../domain/types";
import { applyOptionMarketOrder } from "../options/optionOrderSimulator";
import { buildOptionQuote } from "../options/optionQuote";
import type { OptionContract } from "../options/optionTypes";
import {
  PLAYBACK_CYCLE_MS,
  PLAYBACK_DAYS_PER_CYCLE,
  buildV2OptionUnderlyingQuoteBoard,
  buildV2CancelPendingOrderState,
  buildV2DiscardFutureState,
  buildV2HistoricalResumeState,
  buildV2PendingLimitOrderState,
  buildV2RevealDayState,
  buildV2RevealDaysState,
  buildV2RevealToEndState,
  buildV2SegmentGenerationState,
  createDefaultMarketSeed,
  ensureV2OptionMarketState,
  findSegmentContainingDay,
  findV2MaterializedAsset,
} from "../App";
import type { MarketCandle, MarketSegment } from "../simulation/marketSegmentTypes";
import { exportProject, importProject } from "../storage/projectExport";

const createdAt = "2026-06-17T12:00:00.000Z";

function buildSegment(id: string, overrides: Partial<MarketSegment> = {}): MarketSegment {
  return {
    id,
    simulationId: "sim-1",
    accountId: "account-1",
    startDay: 0,
    endDay: 5,
    scenario: {
      id: "calm_sideways",
      name: "Lateral calmo",
      kind: "calm_sideways",
      driftAnnual: 0,
      volatilityAnnual: 0.2,
      shockDay: null,
      shockPercent: null,
      volatilityShiftPercent: null,
    },
    seed: 20260615,
    algorithmVersion: "1",
    tickers: ["PETR4"],
    revealedThroughDay: 5,
    status: "completed",
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
}

const simulation: Simulation = {
  id: "sim-1",
  name: "Mercado continuo sintético",
  createdAt,
  updatedAt: createdAt,
  baseAsset: { ticker: "PETR4", name: "PETR4 sintética", initialPrice: 32 },
  durationDays: 30,
  riskFreeRate: 0.105,
  defaultVolatility: 0.28,
  scenarioId: "scenario-calm_sideways",
  portfolioIds: [],
  runIds: [],
  journalEntryIds: [],
};

const initialAssumptionRevisions = ensureInitialAssumptionRevisions([simulation], []).revisions;
const defaultAssumptionAssets = ASSET_CATALOG.map((asset) => ({ ...asset }));
const defaultAssumptionRiskFreeRate = initialAssumptionRevisions[0].riskFreeRate;

function createAccount() {
  return createSimulatedAccount({
    simulationId: "sim-1",
    initialCapital: 100_000,
    createdAt,
  });
}

function buildRevealDaysInput(durationDays = 10) {
  const account = createAccount();
  const generated = buildV2SegmentGenerationState({
    account,
    scenarioKind: "calm_sideways",
    durationDaysInput: String(durationDays),
    seedInput: "20260720",
    assets: defaultAssumptionAssets,
    riskFreeRate: defaultAssumptionRiskFreeRate,
    simulatedAccounts: [account],
    simulatedOrders: [],
    pendingOrders: [],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    optionContracts: [],
    optionQuotes: [],
    timelineEvents: [],
    createdAt,
  });

  return {
    account: generated.simulatedAccounts[0],
    segment: generated.marketSegments[0],
    simulatedAccounts: generated.simulatedAccounts,
    simulatedOrders: generated.simulatedOrders,
    pendingOrders: generated.pendingOrders,
    marketSegments: generated.marketSegments,
    marketCandles: generated.marketCandles,
    dailyAccountSnapshots: generated.dailyAccountSnapshots,
    timelineEvents: generated.timelineEvents,
    optionContracts: generated.optionContracts,
    optionQuotes: generated.optionQuotes,
    assumptionRevisions: initialAssumptionRevisions,
    updatedAt: createdAt,
    playing: true,
  };
}

function buildDay2ImportedProject(): ProjectState {
  const account = createAccount();
  const generated = buildV2SegmentGenerationState({
    account,
    scenarioKind: "calm_sideways",
    durationDaysInput: "5",
    seedInput: "20260615",
    assets: defaultAssumptionAssets,
    riskFreeRate: defaultAssumptionRiskFreeRate,
    simulatedAccounts: [account],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    timelineEvents: [],
    createdAt,
  });
  const day1 = buildV2RevealDayState({
    account: generated.simulatedAccounts[0],
    segment: generated.marketSegments[0],
    simulatedAccounts: generated.simulatedAccounts,
    marketSegments: generated.marketSegments,
    marketCandles: generated.marketCandles,
    dailyAccountSnapshots: generated.dailyAccountSnapshots,
    timelineEvents: generated.timelineEvents,
    assumptionRevisions: initialAssumptionRevisions,
    updatedAt: createdAt,
  });
  const day2 = buildV2RevealDayState({
    account: day1.simulatedAccounts[0],
    segment: day1.marketSegments[0],
    simulatedAccounts: day1.simulatedAccounts,
    marketSegments: day1.marketSegments,
    marketCandles: day1.marketCandles,
    dailyAccountSnapshots: day1.dailyAccountSnapshots,
    timelineEvents: day1.timelineEvents,
    assumptionRevisions: initialAssumptionRevisions,
    updatedAt: createdAt,
  });
  const project: ProjectState = {
    simulations: [simulation],
    assumptionRevisions: initialAssumptionRevisions,
    portfolios: [],
    runs: [],
    journalEntries: [],
    tradeTheses: [],
    simulatedAccounts: day2.simulatedAccounts,
    simulatedOrders: [],
    pendingOrders: [],
    timelineEvents: day2.timelineEvents,
    accountCheckpoints: [],
    marketSegments: day2.marketSegments,
    marketCandles: day2.marketCandles,
    dailyAccountSnapshots: day2.dailyAccountSnapshots,
    optionContracts: [],
    optionQuotes: [],
  };

  return importProject(exportProject(project, createdAt));
}

function resumeImportedProjectToDay1(project: ProjectState): Pick<
  ProjectState,
  | "simulatedAccounts"
  | "simulatedOrders"
  | "timelineEvents"
  | "accountCheckpoints"
  | "marketSegments"
  | "marketCandles"
  | "dailyAccountSnapshots"
> {
  return buildV2HistoricalResumeState({
    account: project.simulatedAccounts[0],
    day: 1,
    simulatedAccounts: project.simulatedAccounts,
    simulatedOrders: project.simulatedOrders,
    timelineEvents: project.timelineEvents,
    accountCheckpoints: project.accountCheckpoints,
    marketSegments: project.marketSegments,
    marketCandles: project.marketCandles,
    dailyAccountSnapshots: project.dailyAccountSnapshots,
    createdAt,
  });
}

function normalizedCandles(candles: MarketCandle[]) {
  return candles.map(({ ticker, day, open, high, low, close, effectiveVolatilityAnnual }) => ({
    ticker,
    day,
    open,
    high,
    low,
    close,
    effectiveVolatilityAnnual,
  }));
}

describe("App V2 continuous market state helpers", () => {
  it("creates and cancels pending limit orders without moving cash immediately", () => {
    const account = createAccount();
    const created = buildV2PendingLimitOrderState({
      account,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "100",
      limitPriceInput: "31",
      simulatedAccounts: [account],
      pendingOrders: [],
      timelineEvents: [],
      createdAt,
    });

    expect(created.simulatedAccounts[0].cashBalance).toBe(account.cashBalance);
    expect(created.pendingOrders[0]).toMatchObject({
      status: "pending",
      reservedCash: 3100,
      blockedQuantity: 0,
    });
    expect(created.timelineEvents[0]).toMatchObject({
      kind: "limit_order_created",
      label: "Ordem limitada criada",
    });

    const cancelled = buildV2CancelPendingOrderState({
      account,
      pendingOrderId: created.pendingOrders[0].id,
      pendingOrders: created.pendingOrders,
      timelineEvents: created.timelineEvents,
      createdAt,
    });

    expect(cancelled.pendingOrders[0]).toMatchObject({
      status: "cancelled",
      cancelledAt: createdAt,
    });
    expect(cancelled.timelineEvents[cancelled.timelineEvents.length - 1]).toMatchObject({
      kind: "limit_order_cancelled",
    });
  });

  it("executes pending orders during reveal and pauses playback", () => {
    const account = createAccount();
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "1",
      seedInput: "9",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      pendingOrders: [],
      timelineEvents: [],
      createdAt,
    });
    const firstCandle = generated.marketCandles.find(
      (item) => item.ticker === "PETR4" && item.day === 1,
    )!;
    const pending = buildV2PendingLimitOrderState({
      account,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "10",
      limitPriceInput: String(firstCandle.high),
      simulatedAccounts: generated.simulatedAccounts,
      pendingOrders: [],
      timelineEvents: generated.timelineEvents,
      createdAt,
    });

    const revealed = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      simulatedOrders: [],
      pendingOrders: pending.pendingOrders,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: pending.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
      playing: true,
    });

    expect(revealed.pendingOrders[0]).toMatchObject({ status: "filled", filledDay: 1 });
    expect(revealed.simulatedOrders).toHaveLength(1);
    expect(revealed.marketSegments[0].status).toBe("paused");
    expect(revealed.timelineEvents.map((event) => event.kind)).toContain("limit_order_filled");
  });

  it("stores untouched pending orders in revealed daily snapshots", () => {
    const account = createAccount();
    const otherAccount = createSimulatedAccount({
      simulationId: "sim-2",
      initialCapital: 50_000,
      createdAt,
    });
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "1",
      seedInput: "9",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      pendingOrders: [],
      timelineEvents: [],
      createdAt,
    });
    const pending = buildV2PendingLimitOrderState({
      account,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "10",
      limitPriceInput: "1",
      simulatedAccounts: generated.simulatedAccounts,
      pendingOrders: [],
      timelineEvents: generated.timelineEvents,
      createdAt,
    });
    const otherPending = buildV2PendingLimitOrderState({
      account: otherAccount,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "10",
      limitPriceInput: "1",
      simulatedAccounts: [otherAccount],
      pendingOrders: [],
      timelineEvents: [],
      createdAt,
    });

    const revealed = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      simulatedOrders: [],
      pendingOrders: [...pending.pendingOrders, ...otherPending.pendingOrders],
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: pending.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
    });

    expect(revealed.pendingOrders[0]).toMatchObject({ status: "pending" });
    expect(revealed.pendingOrders.map((order) => order.id)).toEqual([
      pending.pendingOrders[0].id,
      otherPending.pendingOrders[0].id,
    ]);
    expect(
      revealed.dailyAccountSnapshots.find((snapshot) => snapshot.day === 1)?.pendingOrders,
    ).toEqual([revealed.pendingOrders[0]]);
  });

  it("preserves pending orders through export/import and discards future orders on historical resume", () => {
    const account = createAccount();
    const day0Pending = buildV2PendingLimitOrderState({
      account,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "10",
      limitPriceInput: "1",
      simulatedAccounts: [account],
      pendingOrders: [],
      timelineEvents: [],
      createdAt,
    });
    const day0Snapshot = createDailyAccountSnapshot({
      account,
      day: 0,
      segmentId: null,
      closingPrices: { PETR4: 32 },
      pendingOrders: day0Pending.pendingOrders,
      createdAt,
    });
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "1",
      seedInput: "20260623",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: day0Pending.simulatedAccounts,
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [day0Snapshot],
      pendingOrders: day0Pending.pendingOrders,
      timelineEvents: day0Pending.timelineEvents,
      createdAt,
    });
    const revealed = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      simulatedOrders: [],
      pendingOrders: generated.pendingOrders,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
    });
    const day1Pending = buildV2PendingLimitOrderState({
      account: revealed.simulatedAccounts[0],
      asset: findCatalogAsset("VALE3")!,
      side: "buy",
      quantityInput: "5",
      limitPriceInput: "1",
      simulatedAccounts: revealed.simulatedAccounts,
      pendingOrders: revealed.pendingOrders,
      timelineEvents: revealed.timelineEvents,
      createdAt,
    });
    const project: ProjectState = {
      simulations: [simulation],
      assumptionRevisions: initialAssumptionRevisions,
      portfolios: [],
      runs: [],
      journalEntries: [],
      tradeTheses: [],
      simulatedAccounts: day1Pending.simulatedAccounts,
      simulatedOrders: revealed.simulatedOrders,
      pendingOrders: day1Pending.pendingOrders,
      timelineEvents: day1Pending.timelineEvents,
      accountCheckpoints: [],
      marketSegments: revealed.marketSegments,
      marketCandles: revealed.marketCandles,
      dailyAccountSnapshots: revealed.dailyAccountSnapshots,
      optionContracts: [],
      optionQuotes: [],
    };

    const imported = importProject(exportProject(project, createdAt));

    expect(imported.pendingOrders.map((order) => order.status)).toEqual(["pending", "pending"]);

    const resumed = buildV2HistoricalResumeState({
      account: imported.simulatedAccounts[0],
      day: 0,
      simulatedAccounts: imported.simulatedAccounts,
      simulatedOrders: imported.simulatedOrders,
      pendingOrders: imported.pendingOrders,
      timelineEvents: imported.timelineEvents,
      accountCheckpoints: imported.accountCheckpoints,
      marketSegments: imported.marketSegments,
      marketCandles: imported.marketCandles,
      dailyAccountSnapshots: imported.dailyAccountSnapshots,
      createdAt,
    });
    const resumedDay0Order = resumed.pendingOrders.find(
      (order) => order.id === day0Pending.pendingOrders[0].id,
    );
    const discardedDay1Order = resumed.pendingOrders.find(
      (order) => order.id === day1Pending.pendingOrders[1].id,
    );
    const resumedDay0Snapshot = resumed.dailyAccountSnapshots.find((snapshot) => snapshot.day === 0);

    expect(resumedDay0Order).toMatchObject({
      status: "pending",
      reservedCash: 10,
    });
    expect(discardedDay1Order).toMatchObject({
      status: "discarded",
      discardedAt: createdAt,
    });
    expect(resumedDay0Snapshot?.pendingOrders).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: day0Pending.pendingOrders[0].id,
          status: "pending",
          reservedCash: 10,
        }),
      ]),
    );
  });

  it("generates a reserved segment from simulation prices without letting a D0 order rewrite them", () => {
    const account = createAccount();
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");
    const ordered = applySimulatedOrder({
      account,
      asset,
      side: "buy",
      quantity: 10,
      price: 33.5,
      createdAt,
    });

    const result = buildV2SegmentGenerationState({
      account: ordered.account,
      scenarioKind: "gradual_up",
      durationDaysInput: "3",
      seedInput: "42",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [ordered.account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });

    expect(result.simulatedAccounts[0].currentDay).toBe(0);
    expect(result.marketSegments[0]).toMatchObject({
      status: "reserved",
      startDay: 0,
      endDay: 3,
      revealedThroughDay: 0,
      seed: 42,
    });
    expect(result.marketSegments[0].tickers).toEqual(
      [...ASSET_CATALOG].map((assetItem) => assetItem.ticker).sort(),
    );
    expect(result.marketCandles).toHaveLength(ASSET_CATALOG.length * 3);
    expect(result.dailyAccountSnapshots[0]).toMatchObject({
      day: 0,
      segmentId: null,
      accountId: account.id,
    });
    expect(result.timelineEvents[0]).toMatchObject({
      kind: "segment_generated",
      day: 0,
      metadata: { durationDays: 3, seed: 42, scenarioKind: "gradual_up" },
    });
    expect(result.marketCandles.find((candle) => candle.ticker === "PETR4" && candle.day === 1)?.open).toBe(42.7);
  });

  it("keeps the segment first-day assumptions for fills and quotes revealed on day 2", () => {
    const account = createAccount();
    const firstDayAssets = ASSET_CATALOG.map((asset) =>
      asset.ticker === "PETR4"
        ? { ...asset, volatilityAnnual: 0.61, driftAnnual: 0.17 }
        : { ...asset },
    );
    const laterAssets = ASSET_CATALOG.map((asset) =>
      asset.ticker === "PETR4"
        ? { ...asset, volatilityAnnual: 0.12, driftAnnual: -0.08 }
        : { ...asset },
    );
    const firstDayRevision = createSimulationAssumptionRevision({
      simulation: { ...simulation, riskFreeRate: 0.03 },
      assets: firstDayAssets,
      effectiveFromDay: 1,
      previousRevisionId: initialAssumptionRevisions[0].id,
      id: "revision-day-1",
      createdAt,
    });
    const laterRevision = createSimulationAssumptionRevision({
      simulation: { ...simulation, riskFreeRate: 0.22 },
      assets: laterAssets,
      effectiveFromDay: 2,
      previousRevisionId: firstDayRevision.id,
      id: "revision-day-2",
      createdAt: "2026-06-17T13:00:00.000Z",
    });
    const defaultGenerated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "73",
      assets: ASSET_CATALOG.map((asset) => ({ ...asset })),
      riskFreeRate: simulation.riskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });
    const initialOptions = ensureV2OptionMarketState({
      account,
      underlyingTicker: "PETR4",
      spot: firstDayAssets.find((asset) => asset.ticker === "PETR4")!.syntheticPrice,
      assets: firstDayAssets,
      riskFreeRate: firstDayRevision.riskFreeRate,
      seed: 73,
      contracts: [],
      quotes: [],
      createdAt,
    });
    const customizedGenerated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "73",
      assets: firstDayAssets,
      riskFreeRate: firstDayRevision.riskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      optionContracts: initialOptions.contracts,
      optionQuotes: initialOptions.quotes,
      timelineEvents: [],
      createdAt,
    });
    const assumptionRevisions = [
      ...initialAssumptionRevisions,
      firstDayRevision,
      laterRevision,
    ];
    const dayOne = buildV2RevealDayState({
      account,
      simulatedAccounts: [account],
      segment: customizedGenerated.marketSegments[0],
      simulatedOrders: [],
      pendingOrders: [],
      marketSegments: customizedGenerated.marketSegments,
      marketCandles: customizedGenerated.marketCandles,
      dailyAccountSnapshots: customizedGenerated.dailyAccountSnapshots,
      timelineEvents: customizedGenerated.timelineEvents,
      optionContracts: customizedGenerated.optionContracts,
      optionQuotes: customizedGenerated.optionQuotes,
      assumptionRevisions,
      updatedAt: createdAt,
    });
    const dayOneAccount = dayOne.simulatedAccounts[0];
    const pending = buildV2PendingLimitOrderState({
      account: dayOneAccount,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "1",
      limitPriceInput: "100",
      simulatedAccounts: dayOne.simulatedAccounts,
      pendingOrders: dayOne.pendingOrders,
      timelineEvents: dayOne.timelineEvents,
      createdAt,
    });
    const dayTwo = buildV2RevealDayState({
      account: dayOneAccount,
      segment: dayOne.marketSegments[0],
      simulatedAccounts: pending.simulatedAccounts,
      simulatedOrders: dayOne.simulatedOrders,
      pendingOrders: pending.pendingOrders,
      marketSegments: dayOne.marketSegments,
      marketCandles: dayOne.marketCandles,
      dailyAccountSnapshots: dayOne.dailyAccountSnapshots,
      timelineEvents: pending.timelineEvents,
      optionContracts: dayOne.optionContracts,
      optionQuotes: dayOne.optionQuotes,
      assumptionRevisions,
      updatedAt: "2026-06-18T12:00:00.000Z",
    });
    const contract = initialOptions.contracts.find((item) => item.type === "call")!;
    const dayTwoCandle = dayTwo.marketCandles.find(
      (candle) => candle.ticker === "PETR4" && candle.day === 2,
    )!;
    const dayTwoQuote = dayTwo.optionQuotes.find(
      (quote) => quote.contractId === contract.id && quote.day === 2,
    )!;
    const expectedOriginQuote = buildOptionQuote({
      contract,
      day: 2,
      spot: dayTwoCandle.close,
      volatility: 0.61,
      riskFreeRate: 0.03,
      seed: customizedGenerated.marketSegments[0].seed,
    });
    const forbiddenLaterQuote = buildOptionQuote({
      contract,
      day: 2,
      spot: dayTwoCandle.close,
      volatility: 0.12,
      riskFreeRate: 0.22,
      seed: customizedGenerated.marketSegments[0].seed,
    });

    expect(
      normalizedCandles(
        customizedGenerated.marketCandles.filter((candle) => candle.ticker === "PETR4"),
      ),
    ).not.toEqual(
      normalizedCandles(
        defaultGenerated.marketCandles.filter((candle) => candle.ticker === "PETR4"),
      ),
    );
    expect(dayTwo.simulatedAccounts[0].currentDay).toBe(2);
    expect(dayTwo.simulatedAccounts[0].positions[0]).toMatchObject({
      ticker: "PETR4",
      volatilityAnnual: 0.61,
      driftAnnual: 0.17,
    });
    expect(dayTwoQuote).toMatchObject({
      volatilityAnnual: 0.61,
      theoreticalPrice: expectedOriginQuote.theoreticalPrice,
      marketPrice: expectedOriginQuote.marketPrice,
    });
    expect(dayTwoQuote.theoreticalPrice).not.toBe(forbiddenLaterQuote.theoreticalPrice);
  });

  it("uses materialized assets for new orders and newly ensured option quotes", () => {
    const account = createAccount();
    const assets = ASSET_CATALOG.map((asset) =>
      asset.ticker === "PETR4"
        ? { ...asset, volatilityAnnual: 0.57, driftAnnual: -0.03 }
        : { ...asset },
    );
    const selected = findV2MaterializedAsset(assets, "petr4");

    const ordered = applySimulatedOrder({
      account,
      asset: selected,
      side: "buy",
      quantity: 2,
      price: selected.syntheticPrice,
      createdAt,
    });
    const ensured = ensureV2OptionMarketState({
      account,
      underlyingTicker: selected.ticker,
      spot: selected.syntheticPrice,
      assets,
      riskFreeRate: 0.037,
      seed: 19,
      contracts: [],
      quotes: [],
      createdAt,
    });
    const contract = ensured.contracts.find((item) => item.type === "call")!;
    const quote = ensured.quotes.find((item) => item.contractId === contract.id)!;
    const expected = buildOptionQuote({
      contract,
      day: account.currentDay,
      spot: selected.syntheticPrice,
      volatility: selected.volatilityAnnual,
      riskFreeRate: 0.037,
      seed: 19,
    });

    expect(ordered.account.positions[0]).toMatchObject({
      volatilityAnnual: 0.57,
      driftAnnual: -0.03,
    });
    expect(quote).toMatchObject({
      volatilityAnnual: 0.57,
      theoreticalPrice: expected.theoreticalPrice,
    });
  });

  it("uses the simulation initial price in the options quote board before candles exist", () => {
    const assets = ASSET_CATALOG.map((asset) =>
      asset.ticker === "PETR4" ? { ...asset, syntheticPrice: 43.21 } : { ...asset },
    );

    expect(buildV2OptionUnderlyingQuoteBoard(assets, "petr4", [])).toMatchObject({
      ticker: "PETR4",
      price: "R$ 43,21",
      dayLow: "43,21",
      dayHigh: "43,21",
    });
  });

  it("rejects generation while a reserved future is still active", () => {
    const account = createAccount();
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "7",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });

    expect(() =>
      buildV2SegmentGenerationState({
        account,
        scenarioKind: "calm_sideways",
        durationDaysInput: "2",
        seedInput: "8",
        assets: defaultAssumptionAssets,
        riskFreeRate: defaultAssumptionRiskFreeRate,
        simulatedAccounts: generated.simulatedAccounts,
        marketSegments: generated.marketSegments,
        marketCandles: generated.marketCandles,
        dailyAccountSnapshots: generated.dailyAccountSnapshots,
        timelineEvents: generated.timelineEvents,
        createdAt,
      }),
    ).toThrow(
      "Existe um futuro reservado. Conclua ou descarte o segmento atual antes de gerar outro.",
    );
  });

  it("reveals one day without creating one timeline event per day", () => {
    const account = createAccount();
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "9",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });
    const revealed = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
    });

    expect(revealed.simulatedAccounts[0].currentDay).toBe(1);
    expect(revealed.marketSegments[0]).toMatchObject({
      revealedThroughDay: 1,
      status: "paused",
    });
    expect(revealed.dailyAccountSnapshots.map((snapshot) => snapshot.day)).toEqual([0, 1]);
    expect(revealed.timelineEvents.map((event) => event.kind)).toEqual(["segment_generated"]);
  });

  it.each([1, 2, 5, 10])("reveals %i market days in one playback cycle", (maxDays) => {
    const input = buildRevealDaysInput(10);

    const revealed = buildV2RevealDaysState({ ...input, maxDays });

    expect(revealed.simulatedAccounts[0].currentDay).toBe(maxDays);
    expect(revealed.marketSegments[0].revealedThroughDay).toBe(maxDays);
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects invalid maxDays %s", (maxDays) => {
    const input = buildRevealDaysInput();

    expect(() => buildV2RevealDaysState({ ...input, maxDays })).toThrow(
      "maxDays deve ser um inteiro positivo.",
    );
  });

  it("stops a playback batch at the end of the reserved segment", () => {
    const input = buildRevealDaysInput(3);

    const revealed = buildV2RevealDaysState({ ...input, maxDays: 10 });

    expect(revealed.simulatedAccounts[0].currentDay).toBe(3);
    expect(revealed.marketSegments[0]).toMatchObject({
      revealedThroughDay: 3,
      status: "completed",
    });
  });

  it("matches repeated daily transitions for accounts, segment, snapshots, events, and quotes", () => {
    const input = buildRevealDaysInput(5);
    const contract: OptionContract = {
      id: "call-day-10",
      code: "PETR4-C-10-3200",
      simulationId: input.account.simulationId,
      accountId: input.account.id,
      underlyingTicker: "PETR4",
      type: "call",
      strike: 32,
      expirationDay: 10,
      source: "manual",
      exerciseStyle: "european",
      multiplier: 1,
      createdAt,
    };
    let repeated = { ...input, optionContracts: [contract] };

    for (let day = 0; day < 5; day += 1) {
      const daily = buildV2RevealDayState(repeated);
      repeated = {
        ...repeated,
        account: daily.simulatedAccounts[0],
        segment: daily.marketSegments[0],
        simulatedAccounts: daily.simulatedAccounts,
        simulatedOrders: daily.simulatedOrders,
        pendingOrders: daily.pendingOrders,
        marketSegments: daily.marketSegments,
        marketCandles: daily.marketCandles,
        dailyAccountSnapshots: daily.dailyAccountSnapshots,
        timelineEvents: daily.timelineEvents,
        optionContracts: daily.optionContracts,
        optionQuotes: daily.optionQuotes,
      };
    }

    const batched = buildV2RevealDaysState({
      ...input,
      optionContracts: [contract],
      maxDays: 5,
    });

    expect(batched).toEqual({
      simulatedAccounts: repeated.simulatedAccounts,
      simulatedOrders: repeated.simulatedOrders,
      pendingOrders: repeated.pendingOrders,
      marketSegments: repeated.marketSegments,
      marketCandles: repeated.marketCandles,
      dailyAccountSnapshots: repeated.dailyAccountSnapshots,
      timelineEvents: repeated.timelineEvents,
      optionContracts: repeated.optionContracts,
      optionQuotes: repeated.optionQuotes,
    });
  });

  it("stops a playback batch on the limited-order fill day", () => {
    const input = buildRevealDaysInput(5);
    const firstCandle = input.marketCandles.find(
      (candle) => candle.ticker === "PETR4" && candle.day === 1,
    )!;
    const pending = buildV2PendingLimitOrderState({
      account: input.account,
      asset: findCatalogAsset("PETR4")!,
      side: "buy",
      quantityInput: "10",
      limitPriceInput: String(firstCandle.high),
      simulatedAccounts: input.simulatedAccounts,
      pendingOrders: input.pendingOrders,
      timelineEvents: input.timelineEvents,
      createdAt,
    });

    const revealed = buildV2RevealDaysState({
      ...input,
      simulatedAccounts: pending.simulatedAccounts,
      pendingOrders: pending.pendingOrders,
      timelineEvents: pending.timelineEvents,
      maxDays: 5,
    });

    expect(revealed.simulatedAccounts[0].currentDay).toBe(1);
    expect(revealed.pendingOrders[0]).toMatchObject({ status: "filled", filledDay: 1 });
    expect(revealed.marketSegments[0].status).toBe("paused");
  });

  it("settles an option exactly once when a playback batch crosses its expiration", () => {
    const input = buildRevealDaysInput(5);
    const contract: OptionContract = {
      id: "call-day-3",
      code: "PETR4-C-3-100",
      simulationId: input.account.simulationId,
      accountId: input.account.id,
      underlyingTicker: "PETR4",
      type: "call",
      strike: 1,
      expirationDay: 3,
      source: "manual",
      exerciseStyle: "european",
      multiplier: 1,
      createdAt,
    };
    const quote = buildOptionQuote({
      contract,
      day: 0,
      spot: 32,
      volatility: 0.32,
      riskFreeRate: 0.1,
      seed: 3,
    });
    const ordered = applyOptionMarketOrder({
      account: input.account,
      pendingOrders: [],
      contract,
      quote,
      side: "buy",
      quantity: 1,
      createdAt,
      idFactory: (prefix) => `${prefix}-batch-expiration`,
    });

    const revealed = buildV2RevealDaysState({
      ...input,
      account: ordered.account,
      simulatedAccounts: [ordered.account],
      timelineEvents: [...input.timelineEvents, ordered.event],
      optionContracts: [contract],
      optionQuotes: [quote],
      maxDays: 5,
    });
    const lifecycleEvents = revealed.timelineEvents.filter(
      (event) => event.kind === "option_exercised" || event.kind === "option_expired",
    );

    expect(lifecycleEvents).toHaveLength(1);
    expect(lifecycleEvents[0]).toMatchObject({ kind: "option_exercised", day: 3 });
    expect(
      revealed.simulatedAccounts[0].positions.some(
        (position) => position.optionContractId === contract.id,
      ),
    ).toBe(false);
  });

  it("does not mutate playback batch inputs", () => {
    const input = { ...buildRevealDaysInput(5), maxDays: 5 };
    const original = structuredClone(input);

    buildV2RevealDaysState(input);

    expect(input).toEqual(original);
  });

  it("maps every playback speed to proportional days in a fixed 900 ms cycle", () => {
    expect(PLAYBACK_DAYS_PER_CYCLE).toEqual({ 1: 1, 2: 2, 5: 5, 10: 10 });
    expect(PLAYBACK_CYCLE_MS).toBe(900);
  });

  it("reveals to end equivalently to repeated daily reveal, including timeline completion", () => {
    const account = createAccount();
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "gradual_up",
      durationDaysInput: "3",
      seedInput: "77",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });

    let repeated = generated;
    while (repeated.marketSegments[0].revealedThroughDay < repeated.marketSegments[0].endDay) {
      repeated = buildV2RevealDayState({
        account: repeated.simulatedAccounts[0],
        segment: repeated.marketSegments[0],
        simulatedAccounts: repeated.simulatedAccounts,
        marketSegments: repeated.marketSegments,
        marketCandles: repeated.marketCandles,
        dailyAccountSnapshots: repeated.dailyAccountSnapshots,
        timelineEvents: repeated.timelineEvents,
        assumptionRevisions: initialAssumptionRevisions,
        updatedAt: createdAt,
        playing: true,
      });
    }

    const skipped = buildV2RevealToEndState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
    });

    expect(skipped).toEqual(repeated);
    expect(skipped.timelineEvents.map((event) => event.kind)).toEqual([
      "segment_generated",
      "playback_completed",
    ]);
  });

  it("records playback completion exactly once when daily reveal reaches the end", () => {
    const account = createAccount();
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "1",
      seedInput: "31",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });

    const revealed = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
      playing: true,
    });

    expect(revealed.timelineEvents.filter((event) => event.kind === "playback_completed")).toHaveLength(1);
    expect(revealed.timelineEvents[revealed.timelineEvents.length - 1]).toMatchObject({
      kind: "playback_completed",
      day: 1,
      metadata: { segmentId: generated.marketSegments[0].id },
    });
  });

  it("discards future candles and records a future_discarded event when applicable", () => {
    const account = createAccount();
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "3",
      seedInput: "11",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });
    const revealed = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
    });

    const discarded = buildV2DiscardFutureState({
      account: revealed.simulatedAccounts[0],
      marketSegments: revealed.marketSegments,
      marketCandles: revealed.marketCandles,
      timelineEvents: revealed.timelineEvents,
      createdAt,
    });

    expect(Object.keys(discarded)).toEqual([
      "marketSegments",
      "marketCandles",
      "pendingOrders",
      "timelineEvents",
    ]);
    expect(discarded.marketSegments[0]).toMatchObject({
      endDay: 1,
      revealedThroughDay: 1,
      status: "completed",
    });
    expect(discarded.marketCandles.every((candle) => candle.day <= 1)).toBe(true);
    expect(discarded.timelineEvents[discarded.timelineEvents.length - 1]).toMatchObject({
      kind: "future_discarded",
      day: 1,
    });
  });

  it("preserves market data from other accounts when discarding a reserved future", () => {
    const account = createAccount();
    const otherAccount = createSimulatedAccount({
      simulationId: "sim-2",
      initialCapital: 50_000,
      createdAt,
    });
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "21",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });
    const otherGenerated = buildV2SegmentGenerationState({
      account: otherAccount,
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "22",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [otherAccount],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: [],
      createdAt,
    });

    const discarded = buildV2DiscardFutureState({
      account,
      marketSegments: [...generated.marketSegments, ...otherGenerated.marketSegments],
      marketCandles: [...generated.marketCandles, ...otherGenerated.marketCandles],
      timelineEvents: generated.timelineEvents,
      createdAt,
    });

    expect(discarded.marketSegments.some((segment) => segment.accountId === otherAccount.id)).toBe(true);
    expect(discarded.marketCandles.some((candle) => candle.accountId === otherAccount.id)).toBe(true);
  });

  it("resumes a historical day through snapshots and records historical_resumed", () => {
    const account = createAccount();
    const dayZero = createDailyAccountSnapshot({
      account,
      day: 0,
      segmentId: null,
      closingPrices: {},
      createdAt,
    });
    const generated = buildV2SegmentGenerationState({
      account,
      scenarioKind: "gradual_up",
      durationDaysInput: "2",
      seedInput: "12",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: [account],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [dayZero],
      timelineEvents: [],
      createdAt,
    });
    const revealed = buildV2RevealToEndState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions: initialAssumptionRevisions,
      updatedAt: createdAt,
    });

    const resumed = buildV2HistoricalResumeState({
      account: revealed.simulatedAccounts[0],
      day: 1,
      simulatedAccounts: revealed.simulatedAccounts,
      simulatedOrders: [],
      timelineEvents: revealed.timelineEvents,
      accountCheckpoints: [],
      marketSegments: revealed.marketSegments,
      marketCandles: revealed.marketCandles,
      dailyAccountSnapshots: revealed.dailyAccountSnapshots,
      createdAt,
    });

    expect(resumed.simulatedAccounts[0].currentDay).toBe(1);
    expect(resumed.marketCandles.every((candle) => candle.day <= 1)).toBe(true);
    expect(resumed.dailyAccountSnapshots.map((snapshot) => snapshot.day)).toEqual([0, 1]);
    expect(resumed.timelineEvents[resumed.timelineEvents.length - 1]).toMatchObject({
      kind: "historical_resumed",
      day: 1,
    });
  });

  it("removes future simulation-level assumption events and preserves retained ones once", () => {
    const account = createAccount();
    const dayZero = createDailyAccountSnapshot({
      account,
      day: 0,
      segmentId: null,
      closingPrices: {},
      createdAt,
    });
    const revision0 = createSimulationAssumptionRevision({
      simulation,
      assets: ASSET_CATALOG,
      id: "revision-0",
      effectiveFromDay: 0,
      createdAt,
    });
    const revision2 = {
      ...revision0,
      id: "revision-2",
      effectiveFromDay: 2,
      previousRevisionId: revision0.id,
    };
    const assumptionEvents: TimelineEvent[] = [
      {
        id: "event-revision-0",
        simulationId: simulation.id,
        accountId: null,
        day: 0,
        kind: "assumptions_changed",
        label: "Premissas alteradas",
        detail: "Revisão inicial.",
        cashImpact: 0,
        portfolioValueAfter: null,
        createdAt,
        metadata: { assumptionRevisionId: revision0.id, effectiveFromDay: 0 },
      },
      {
        id: "event-revision-2",
        simulationId: simulation.id,
        accountId: null,
        day: 0,
        kind: "assumptions_changed",
        label: "Premissas alteradas",
        detail: "Revisão futura.",
        cashImpact: 0,
        portfolioValueAfter: null,
        createdAt,
        metadata: { assumptionRevisionId: revision2.id, effectiveFromDay: 2 },
      },
    ];

    const resumed = buildV2HistoricalResumeState({
      account: { ...account, currentDay: 2 },
      day: 0,
      simulatedAccounts: [{ ...account, currentDay: 2 }],
      simulatedOrders: [],
      assumptionRevisions: [revision0, revision2],
      timelineEvents: assumptionEvents,
      accountCheckpoints: [],
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [dayZero],
      createdAt,
    });

    expect(resumed.assumptionRevisions.map((revision) => revision.id)).toEqual([
      "revision-0",
    ]);
    expect(
      resumed.timelineEvents.filter((event) => event.kind === "assumptions_changed").map((event) => event.id),
    ).toEqual(["event-revision-0"]);
    expect(resumed.timelineEvents.filter((event) => event.id === "event-revision-0")).toHaveLength(1);
  });

  it("resumes an imported day-2 state to day 1 and generates deterministic continuation", () => {
    const imported = buildDay2ImportedProject();
    const resumed = resumeImportedProjectToDay1(imported);
    const secondImported = buildDay2ImportedProject();
    const secondResumed = resumeImportedProjectToDay1(secondImported);

    expect(resumed.simulatedAccounts[0].currentDay).toBe(1);
    expect(resumed.marketCandles.every((candle) => candle.day <= 1)).toBe(true);
    expect(resumed.timelineEvents[resumed.timelineEvents.length - 1]).toMatchObject({
      kind: "historical_resumed",
      day: 1,
      metadata: { resumedDay: 1 },
    });

    const continuation = buildV2SegmentGenerationState({
      account: resumed.simulatedAccounts[0],
      scenarioKind: "gradual_up",
      durationDaysInput: "4",
      seedInput: "4242",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: resumed.simulatedAccounts,
      marketSegments: resumed.marketSegments,
      marketCandles: resumed.marketCandles,
      dailyAccountSnapshots: resumed.dailyAccountSnapshots,
      timelineEvents: resumed.timelineEvents,
      createdAt,
    });
    const repeatedContinuation = buildV2SegmentGenerationState({
      account: secondResumed.simulatedAccounts[0],
      scenarioKind: "gradual_up",
      durationDaysInput: "4",
      seedInput: "4242",
      assets: defaultAssumptionAssets,
      riskFreeRate: defaultAssumptionRiskFreeRate,
      simulatedAccounts: secondResumed.simulatedAccounts,
      marketSegments: secondResumed.marketSegments,
      marketCandles: secondResumed.marketCandles,
      dailyAccountSnapshots: secondResumed.dailyAccountSnapshots,
      timelineEvents: secondResumed.timelineEvents,
      createdAt,
    });
    const newCandles = continuation.marketCandles.filter((candle) => candle.day > 1);
    const repeatedNewCandles = repeatedContinuation.marketCandles.filter((candle) => candle.day > 1);
    const previousCloses = Object.fromEntries(
      resumed.marketCandles.map((candle) => [candle.ticker, candle.close]),
    );

    expect(continuation.marketSegments[continuation.marketSegments.length - 1]).toMatchObject({
      startDay: 1,
      endDay: 5,
      revealedThroughDay: 1,
      status: "reserved",
      seed: 4242,
    });
    expect(newCandles).toHaveLength(ASSET_CATALOG.length * 4);
    expect(normalizedCandles(newCandles)).toEqual(normalizedCandles(repeatedNewCandles));
    for (const candle of newCandles.filter((item) => item.day === 2)) {
      expect(candle.open).toBe(previousCloses[candle.ticker]);
    }
  });

  it("creates deterministic normalized default seeds from timestamps", () => {
    expect(createDefaultMarketSeed(42.9)).toBe(42);
    expect(createDefaultMarketSeed(-42.9)).toBe(42);
    expect(createDefaultMarketSeed(2_147_483_647)).toBe(0);
    expect(createDefaultMarketSeed(-2_147_483_648)).toBe(1);

    const seed = createDefaultMarketSeed(9_999_999_999);
    expect(Number.isSafeInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThan(2_147_483_647);
  });
});

describe("findSegmentContainingDay", () => {
  it("picks the segment that contains the current day", () => {
    const segments = [
      buildSegment("segment-1", { startDay: 0, endDay: 5, revealedThroughDay: 5, status: "completed" }),
      buildSegment("segment-2", { startDay: 5, endDay: 10, revealedThroughDay: 7, status: "paused" }),
    ];

    const found = findSegmentContainingDay(segments, "account-1", "sim-1", 6);

    expect(found?.id).toBe("segment-2");
  });

  it("still returns segment 1 on its last day, in the gap before segment 2 is generated", () => {
    const segments = [
      buildSegment("segment-1", { startDay: 0, endDay: 5, revealedThroughDay: 5, status: "completed" }),
    ];

    const found = findSegmentContainingDay(segments, "account-1", "sim-1", 5);

    expect(found?.id).toBe("segment-1");
  });

  it("on a startDay tie, prefers the segment with the greater endDay", () => {
    const segments = [
      buildSegment("segment-short", { startDay: 5, endDay: 8, revealedThroughDay: 8, status: "completed" }),
      buildSegment("segment-long", { startDay: 5, endDay: 12, revealedThroughDay: 6, status: "paused" }),
    ];

    const found = findSegmentContainingDay(segments, "account-1", "sim-1", 6);

    expect(found?.id).toBe("segment-long");
  });

  it("returns null when there are no segments", () => {
    expect(findSegmentContainingDay([], "account-1", "sim-1", 3)).toBeNull();
  });

  it("ignores segments belonging to another account", () => {
    const segments = [
      buildSegment("other-account-segment", { accountId: "account-2", startDay: 0, endDay: 5 }),
    ];

    expect(findSegmentContainingDay(segments, "account-1", "sim-1", 3)).toBeNull();
  });
});
