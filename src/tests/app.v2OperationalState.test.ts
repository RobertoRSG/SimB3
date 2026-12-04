import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import { ASSET_CATALOG, findCatalogAsset } from "../catalog/assetCatalog";
import { applyOptionMarketOrder } from "../options/optionOrderSimulator";
import { buildOptionQuote } from "../options/optionQuote";
import type { OptionContract } from "../options/optionTypes";
import {
  buildV2AccountStartState,
  buildV2CheckpointState,
  buildV2HistoricalResumeState,
  buildV2OptionOrderState,
  buildV2OrderState,
  buildV2PendingLimitOrderState,
  buildV2RevealDayState,
  buildV2SegmentGenerationState,
} from "../App";

const createdAt = "2026-06-08T12:00:00.000Z";
const appSource = readFileSync(new URL("../App.tsx", import.meta.url), "utf8");
const materializedAssets = ASSET_CATALOG.map((asset) => ({ ...asset }));
const assumptionRevisions = [
  createSimulationAssumptionRevision({
    simulation: { id: "sim-1", riskFreeRate: 0.1, createdAt },
    assets: materializedAssets,
    effectiveFromDay: 0,
    id: "assumptions:sim-1:0",
    createdAt,
  }),
];

describe("App V2 operational state helpers", () => {
  it("restores the operational ticker focus once per account and project generation", () => {
    const activeAccountIndex = appSource.indexOf("const activeAccount =");
    const activeTimelineEventsIndex = appSource.indexOf("const activeTimelineEvents =");
    const focusHelperIndex = appSource.indexOf("resolveOperationalMarketFocusTicker({");
    const importIndex = appSource.indexOf("const handleImport = async (file: File) => {");
    const importGenerationIndex = appSource.indexOf("advanceV2ProjectGeneration();", importIndex);
    const importApplyIndex = appSource.indexOf("setSimulations(nextProjectState.simulations);", importIndex);

    expect(appSource).toContain(
      'import { resolveOperationalMarketFocusTicker } from "./ui/operationalMarketFocus";',
    );
    expect(appSource).toContain(
      "const restoredOperationalFocusKeysRef = useRef<Set<string>>(new Set());",
    );
    expect(appSource).not.toContain("restoredOperationalFocusKeyRef");
    expect(activeAccountIndex).toBeGreaterThan(-1);
    expect(activeTimelineEventsIndex).toBeGreaterThan(activeAccountIndex);
    expect(focusHelperIndex).toBeGreaterThan(activeTimelineEventsIndex);
    expect(appSource).toContain("if (isHydrating || !activeAccount) {");
    expect(appSource).toContain(
      "const focusKey = `${projectGenerationRef.current}:${activeAccount.simulationId}:${activeAccount.id}`;",
    );
    expect(appSource).toContain("restoredOperationalFocusKeysRef.current.has(focusKey)");
    expect(appSource).toContain("restoredOperationalFocusKeysRef.current.add(focusKey);");
    expect(appSource).toContain("setSelectedCatalogTicker(focusTicker);");
    expect(appSource).toContain("setSelectedMarketTicker(focusTicker);");
    expect(appSource).toContain("setOptionUnderlyingTicker(focusTicker);");
    expect(appSource).toContain("setMarketTickerFollowsTicket(true);");
    expect(importGenerationIndex).toBeGreaterThan(importIndex);
    expect(importGenerationIndex).toBeLessThan(importApplyIndex);
  });

  it("binds serialized playback commands to their origin target and project generation", () => {
    const requestIndex = appSource.indexOf("const requestV2PlaybackCommand =");
    const coordinatorEffectIndex = appSource.indexOf("useEffect(() => {", requestIndex);
    const schedulerTimeoutIndex = appSource.indexOf(
      "const timeoutId = window.setTimeout",
      coordinatorEffectIndex,
    );
    const schedulerEffectIndex = appSource.lastIndexOf("useEffect(() => {", schedulerTimeoutIndex);
    const schedulerEndIndex = appSource.indexOf(
      "const createV2Checkpoint =",
      schedulerTimeoutIndex,
    );
    const controlsIndex = appSource.indexOf("<MarketPlaybackControls");
    const deleteIndex = appSource.indexOf("const deleteSimulation =");
    const importIndex = appSource.indexOf("const handleImport = async (file: File) => {");

    expect(appSource).toContain("coordinatePlaybackCommandAfterCommit");
    expect(appSource).toContain("createPlaybackCommandMachineState");
    expect(appSource).toContain("invalidatePlaybackCommandProject");
    expect(appSource).toContain("invalidatePlaybackCommandTarget");
    expect(appSource).toContain("requestPlaybackCommandForSelection");
    expect(appSource).toContain("const projectGenerationRef = useRef(0);");
    expect(appSource).toContain(
      "const v2PlaybackCommandMachineRef = useRef<PlaybackCommandMachineState>(",
    );
    expect(appSource).toContain(
      "const [v2PlaybackCommandMachine, setV2PlaybackCommandMachineState] =",
    );

    expect(requestIndex).toBeGreaterThan(-1);
    expect(coordinatorEffectIndex).toBeGreaterThan(requestIndex);
    const requestSource = appSource.slice(requestIndex, coordinatorEffectIndex);
    expect(requestSource).toContain("requestPlaybackCommandForSelection({");
    expect(requestSource).toContain("account: activeAccount");
    expect(requestSource).toContain("segment: activeMarketSegment");
    expect(requestSource).toContain("projectGeneration: projectGenerationRef.current");
    expect(requestSource).not.toContain("blockIfV2CommitPending");

    expect(schedulerTimeoutIndex).toBeGreaterThan(coordinatorEffectIndex);
    const coordinatorSource = appSource.slice(coordinatorEffectIndex, schedulerEffectIndex);
    expect(coordinatorSource).toContain("hasV2CommitPending");
    expect(coordinatorSource).toContain("coordinatePlaybackCommandAfterCommit({");
    expect(coordinatorSource).toContain("waitForCommit: persistenceQueue.current");
    expect(coordinatorSource).toContain("projectGeneration: projectGenerationRef.current");
    expect(coordinatorSource).toContain("simulations");
    expect(coordinatorSource).toContain("simulatedAccounts");
    expect(coordinatorSource).toContain("marketSegments");
    expect(coordinatorSource).toContain("executors: {");
    expect(coordinatorSource).toContain("pause: pauseV2Market");
    expect(coordinatorSource).toContain("await revealV2MarketDays(target, 1, false);");
    expect(coordinatorSource).toContain("finish: skipV2MarketToEnd");

    expect(schedulerEffectIndex).toBeGreaterThan(coordinatorEffectIndex);
    expect(schedulerEndIndex).toBeGreaterThan(schedulerTimeoutIndex);
    const schedulerSource = appSource.slice(schedulerEffectIndex, schedulerEndIndex);
    expect(schedulerSource).toContain('playbackStatus !== "playing"');
    expect(schedulerSource).toContain("v2PlaybackCommandMachine.pending !== null");
    expect(schedulerSource).toContain("v2PlaybackCommandMachine.runningRequestId !== null");
    expect(schedulerSource).toContain("hasV2CommitPending");
    expect(schedulerSource).toContain("v2PlaybackCommandMachineRef.current.pending !== null");
    expect(schedulerSource).toContain(
      "v2PlaybackCommandMachineRef.current.runningRequestId !== null",
    );
    expect(schedulerSource).toContain("isV2CommitPending.current");
    expect(schedulerSource).toContain(
      "PLAYBACK_DAYS_PER_CYCLE[marketPlaybackSpeed]",
    );
    expect(schedulerSource).toContain("PLAYBACK_CYCLE_MS");
    expect(schedulerSource).toContain("window.clearTimeout(timeoutId)");
    expect(appSource).not.toContain("setInterval");
    expect(appSource).not.toContain("PLAYBACK_INTERVAL_MS");
    expect(appSource).toContain(
      "const revealV2MarketDays = async (target: V2PlaybackExecutionTarget, maxDays: number, playing = false) => {",
    );
    expect(appSource).toContain("const result = buildV2RevealDaysState({");
    expect(appSource).toContain("assumptionRevisions,");
    expect(appSource).not.toContain("riskFreeRate: target.simulation.riskFreeRate");
    expect(appSource).toContain("const pauseV2Market = async (target: V2PlaybackExecutionTarget) => {");
    expect(appSource).toContain(
      "const skipV2MarketToEnd = async (target: V2PlaybackExecutionTarget) => {",
    );

    expect(deleteIndex).toBeGreaterThan(-1);
    expect(importIndex).toBeGreaterThan(deleteIndex);
    expect(appSource.slice(deleteIndex, importIndex)).toContain("invalidatePlaybackCommandTarget(");
    expect(appSource.slice(importIndex)).toContain("advanceV2ProjectGeneration();");

    expect(controlsIndex).toBeGreaterThan(-1);
    const controlsSource = appSource.slice(controlsIndex);
    expect(controlsSource).toContain('onPause={() => requestV2PlaybackCommand("pause")}');
    expect(controlsSource).toContain('onStep={() => requestV2PlaybackCommand("step")}');
    expect(controlsSource).toContain('onSkipToEnd={() => requestV2PlaybackCommand("finish")}');
  });

  it("starts a simulated account with an initial timeline event", () => {
    const result = buildV2AccountStartState({
      simulationId: "sim-1",
      initialCapitalInput: "50000",
      simulatedAccounts: [],
      timelineEvents: [],
      createdAt,
    });

    expect(result.simulatedAccounts[0]).toMatchObject({
      simulationId: "sim-1",
      initialCapital: 50000,
      cashBalance: 50000,
    });
    expect(result.timelineEvents[0]).toMatchObject({
      kind: "account_created",
      portfolioValueAfter: 50000,
    });
  });

  it("applies a simulated order to the active account", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");
    const started = buildV2AccountStartState({
      simulationId: "sim-1",
      initialCapitalInput: "50000",
      simulatedAccounts: [],
      timelineEvents: [],
      createdAt,
    });
    const result = buildV2OrderState({
      account: started.simulatedAccounts[0],
      asset,
      side: "buy",
      quantityInput: "100",
      priceInput: "32",
      simulatedAccounts: started.simulatedAccounts,
      simulatedOrders: [],
      timelineEvents: started.timelineEvents,
      createdAt,
    });

    expect(result.simulatedAccounts[0].cashBalance).toBe(46800);
    expect(result.simulatedOrders[0]).toMatchObject({ ticker: "PETR4", grossValue: 3200 });
    expect(result.timelineEvents.map((event) => event.kind)).toEqual([
      "account_created",
      "order_executed",
    ]);
  });

  it("advances market time by revealing the next reserved day", () => {
    const asset = findCatalogAsset("PETR4");
    if (!asset) throw new Error("Missing PETR4.");
    const started = buildV2AccountStartState({
      simulationId: "sim-1",
      initialCapitalInput: "50000",
      simulatedAccounts: [],
      timelineEvents: [],
      createdAt,
    });
    const ordered = buildV2OrderState({
      account: started.simulatedAccounts[0],
      asset,
      side: "buy",
      quantityInput: "100",
      priceInput: "32",
      simulatedAccounts: started.simulatedAccounts,
      simulatedOrders: [],
      timelineEvents: started.timelineEvents,
      createdAt,
    });
    const generated = buildV2SegmentGenerationState({
      account: ordered.simulatedAccounts[0],
      scenarioKind: "calm_sideways",
      durationDaysInput: "2",
      seedInput: "123",
      assets: materializedAssets,
      riskFreeRate: assumptionRevisions[0].riskFreeRate,
      simulatedAccounts: ordered.simulatedAccounts,
      marketSegments: [],
      marketCandles: [],
      dailyAccountSnapshots: [],
      timelineEvents: ordered.timelineEvents,
      createdAt,
    });
    const result = buildV2RevealDayState({
      account: generated.simulatedAccounts[0],
      segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts,
      marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles,
      dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents,
      assumptionRevisions,
      updatedAt: createdAt,
    });

    expect(result.simulatedAccounts[0].currentDay).toBe(1);
    expect(result.simulatedAccounts[0].positions[0].lastPrice).toBe(
      generated.marketCandles.find((candle) => candle.ticker === "PETR4" && candle.day === 1)
        ?.close,
    );
    expect(result.timelineEvents.map((event) => event.kind)).toEqual([
      "account_created",
      "order_executed",
      "segment_generated",
    ]);
  });

  it("creates a checkpoint for the active account", () => {
    const started = buildV2AccountStartState({
      simulationId: "sim-1",
      initialCapitalInput: "50000",
      simulatedAccounts: [],
      timelineEvents: [],
      createdAt,
    });
    const result = buildV2CheckpointState({
      account: started.simulatedAccounts[0],
      checkpointName: "Inicio",
      accountCheckpoints: [],
      createdAt,
    });

    expect(result.accountCheckpoints[0]).toMatchObject({
      name: "Inicio",
      equity: 50000,
      cashBalance: 50000,
    });
  });

  it("reprices and settles options from the confirmed reveal before snapshotting", () => {
    const started = buildV2AccountStartState({ simulationId: "sim-1", initialCapitalInput: "50000",
      simulatedAccounts: [], timelineEvents: [], createdAt });
    const account = started.simulatedAccounts[0];
    const contract: OptionContract = { id: "call-1", code: "PETR4-C-1-100", simulationId: "sim-1",
      accountId: account.id, underlyingTicker: "PETR4", type: "call", strike: 1, expirationDay: 1,
      source: "manual", exerciseStyle: "european", multiplier: 1, createdAt };
    const quote = buildOptionQuote({ contract, day: 0, spot: 32, volatility: .32, riskFreeRate: .1, seed: 3 });
    const ordered = applyOptionMarketOrder({ account, pendingOrders: [], contract, quote, side: "buy", quantity: 1,
      createdAt, idFactory: (prefix) => `${prefix}-1` });
    const generated = buildV2SegmentGenerationState({ account: ordered.account, scenarioKind: "calm_sideways",
      durationDaysInput: "1", seedInput: "3", assets: materializedAssets,
      riskFreeRate: assumptionRevisions[0].riskFreeRate, simulatedAccounts: [ordered.account], marketSegments: [],
      marketCandles: [], dailyAccountSnapshots: [], timelineEvents: [ordered.event], createdAt,
      optionContracts: [contract], optionQuotes: [quote] });
    const revealed = buildV2RevealDayState({ account: ordered.account, segment: generated.marketSegments[0],
      simulatedAccounts: [ordered.account], marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles, dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents, optionContracts: [contract], optionQuotes: [quote],
      assumptionRevisions, updatedAt: createdAt });

    expect(revealed.simulatedAccounts[0].positions.some((position) => position.optionContractId === contract.id)).toBe(false);
    expect(revealed.timelineEvents.some((event) => event.kind === "option_exercised")).toBe(true);
    const latestSnapshot = revealed.dailyAccountSnapshots[revealed.dailyAccountSnapshots.length - 1];
    expect(latestSnapshot.positions.some((position) => position.optionContractId === contract.id)).toBe(false);
  });

  it("cancels an option order without changing reserved future state", () => {
    const started = buildV2AccountStartState({ simulationId: "sim-1", initialCapitalInput: "50000",
      simulatedAccounts: [], timelineEvents: [], createdAt });
    const account = started.simulatedAccounts[0];
    const generated = buildV2SegmentGenerationState({ account, scenarioKind: "calm_sideways",
      durationDaysInput: "3", seedInput: "9", assets: materializedAssets,
      riskFreeRate: assumptionRevisions[0].riskFreeRate, simulatedAccounts: [account], marketSegments: [],
      marketCandles: [], dailyAccountSnapshots: [], timelineEvents: started.timelineEvents, createdAt });
    const contract: OptionContract = { id: "call-30", code: "PETR4-C-30-3200", simulationId: "sim-1",
      accountId: account.id, underlyingTicker: "PETR4", type: "call", strike: 32, expirationDay: 30,
      source: "manual", exerciseStyle: "european", multiplier: 1, createdAt };
    const quote = buildOptionQuote({ contract, day: 0, spot: 32, volatility: .32, riskFreeRate: .1, seed: 9 });
    const originalState = structuredClone({ account, generated, contract, quote });
    let confirmations = 0;
    const result = buildV2OptionOrderState({ account, contract, quote, side: "buy", quantity: 1,
      simulatedAccounts: [account], simulatedOrders: [], pendingOrders: [],
      timelineEvents: generated.timelineEvents, marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles, optionContracts: [contract], optionQuotes: [quote],
      confirmDiscardReservedFuture: () => { confirmations += 1; return false; }, createdAt });

    expect(result).toBeNull();
    expect(confirmations).toBe(1);
    expect(generated.marketSegments[0].endDay).toBe(3);
    expect(generated.marketCandles.some((candle) => candle.day > account.currentDay)).toBe(true);
    expect({ account, generated, contract, quote }).toEqual(originalState);
  });

  it("preserves future option quotes when an order does not discard reserved market state", () => {
    const started = buildV2AccountStartState({ simulationId: "sim-1", initialCapitalInput: "50000",
      simulatedAccounts: [], timelineEvents: [], createdAt });
    const account = started.simulatedAccounts[0];
    const contract: OptionContract = { id: "call-30", code: "PETR4-C-30-3200", simulationId: "sim-1",
      accountId: account.id, underlyingTicker: "PETR4", type: "call", strike: 32, expirationDay: 30,
      source: "manual", exerciseStyle: "european", multiplier: 1, createdAt };
    const quote = buildOptionQuote({ contract, day: 0, spot: 32, volatility: .32, riskFreeRate: .1, seed: 9 });
    const futureQuote = buildOptionQuote({ contract, day: 1, spot: 33, volatility: .32,
      riskFreeRate: .1, seed: 9 });
    let confirmations = 0;

    const result = buildV2OptionOrderState({ account, contract, quote, side: "buy", quantity: 1,
      simulatedAccounts: [account], simulatedOrders: [], pendingOrders: [],
      timelineEvents: started.timelineEvents, marketSegments: [], marketCandles: [],
      optionContracts: [contract], optionQuotes: [quote, futureQuote],
      confirmDiscardReservedFuture: () => { confirmations += 1; return true; }, createdAt });

    expect(result?.optionQuotes).toEqual([quote, futureQuote]);
    expect(confirmations).toBe(0);
  });

  it("keeps playback viable after a reserved-cash option attempt is rejected", () => {
    const started = buildV2AccountStartState({ simulationId: "sim-1", initialCapitalInput: "100",
      simulatedAccounts: [], timelineEvents: [], createdAt });
    const account = started.simulatedAccounts[0];
    const pending = buildV2PendingLimitOrderState({ account, asset: findCatalogAsset("PETR4")!,
      side: "buy", quantityInput: "1", limitPriceInput: "100", simulatedAccounts: [account],
      pendingOrders: [], timelineEvents: started.timelineEvents, createdAt });
    const contract: OptionContract = { id: "call-30", code: "PETR4-C-30-3200", simulationId: "sim-1",
      accountId: account.id, underlyingTicker: "PETR4", type: "call", strike: 32, expirationDay: 30,
      source: "manual", exerciseStyle: "european", multiplier: 1, createdAt };
    const quote = buildOptionQuote({ contract, day: 0, spot: 32, volatility: .32,
      riskFreeRate: .1, seed: 9 });
    const snapshot = structuredClone({ account, pending });

    expect(() => buildV2OptionOrderState({ account, contract,
      quote: { ...quote, marketPrice: 10 }, side: "buy", quantity: 1,
      simulatedAccounts: [account], simulatedOrders: [], pendingOrders: pending.pendingOrders,
      timelineEvents: pending.timelineEvents, marketSegments: [], marketCandles: [],
      optionContracts: [contract], optionQuotes: [quote], confirmDiscardReservedFuture: () => true,
      createdAt })).toThrow("Saldo livre insuficiente.");
    expect({ account, pending }).toEqual(snapshot);

    const generated = buildV2SegmentGenerationState({ account, scenarioKind: "calm_sideways",
      durationDaysInput: "1", seedInput: "9", assets: materializedAssets,
      riskFreeRate: assumptionRevisions[0].riskFreeRate, simulatedAccounts: [account], simulatedOrders: [],
      pendingOrders: pending.pendingOrders, marketSegments: [], marketCandles: [],
      dailyAccountSnapshots: [], timelineEvents: pending.timelineEvents, createdAt });
    const revealed = buildV2RevealDayState({ account, segment: generated.marketSegments[0],
      simulatedAccounts: generated.simulatedAccounts, simulatedOrders: generated.simulatedOrders,
      pendingOrders: generated.pendingOrders, marketSegments: generated.marketSegments,
      marketCandles: generated.marketCandles, dailyAccountSnapshots: generated.dailyAccountSnapshots,
      timelineEvents: generated.timelineEvents, assumptionRevisions, playing: true, updatedAt: createdAt });

    expect(revealed.pendingOrders[0]).toMatchObject({ status: "filled", filledDay: 1 });
    expect(revealed.marketSegments[0].status).toBe("paused");
  });

  it("atomically discards reserved future before an option order and resumes its day-one snapshot", () => {
    const started = buildV2AccountStartState({ simulationId: "sim-1", initialCapitalInput: "50000",
      simulatedAccounts: [], timelineEvents: [], createdAt });
    const initial = started.simulatedAccounts[0];
    const firstSegment = buildV2SegmentGenerationState({ account: initial, scenarioKind: "calm_sideways",
      durationDaysInput: "3", seedInput: "17", assets: materializedAssets,
      riskFreeRate: assumptionRevisions[0].riskFreeRate, simulatedAccounts: [initial], marketSegments: [],
      marketCandles: [], dailyAccountSnapshots: [], timelineEvents: started.timelineEvents, createdAt });
    const dayOne = buildV2RevealDayState({ account: initial, segment: firstSegment.marketSegments[0],
      simulatedAccounts: [initial], marketSegments: firstSegment.marketSegments,
      marketCandles: firstSegment.marketCandles, dailyAccountSnapshots: firstSegment.dailyAccountSnapshots,
      timelineEvents: firstSegment.timelineEvents, assumptionRevisions, updatedAt: createdAt });
    const accountDayOne = dayOne.simulatedAccounts[0];
    const spotDayOne = dayOne.marketCandles.find((candle) => candle.ticker === "PETR4" && candle.day === 1)!.close;
    const contract: OptionContract = { id: "call-31", code: "PETR4-C-31-3200", simulationId: "sim-1",
      accountId: initial.id, underlyingTicker: "PETR4", type: "call", strike: 32, expirationDay: 31,
      source: "manual", exerciseStyle: "european", multiplier: 1, createdAt };
    const quote = buildOptionQuote({ contract, day: 1, spot: spotDayOne, volatility: .32, riskFreeRate: .1, seed: 17 });
    const futureQuote = { ...quote, id: `${contract.id}:2`, day: 2 };
    const ordered = buildV2OptionOrderState({ account: accountDayOne, contract, quote, side: "buy", quantity: 2,
      simulatedAccounts: dayOne.simulatedAccounts, simulatedOrders: [], pendingOrders: [],
      timelineEvents: dayOne.timelineEvents, marketSegments: dayOne.marketSegments,
      marketCandles: dayOne.marketCandles, optionContracts: [contract], optionQuotes: [quote, futureQuote],
      confirmDiscardReservedFuture: () => true, createdAt });
    if (!ordered) throw new Error("Expected confirmed option order.");

    expect(ordered.marketCandles.every((candle) => candle.day <= 1)).toBe(true);
    expect(ordered.optionQuotes).toEqual([quote]);
    expect(ordered.simulatedOrders).toHaveLength(1);
    expect(ordered.timelineEvents.slice(-2).map((event) => event.kind)).toEqual([
      "future_discarded", "order_executed",
    ]);
    const orderedAccount = ordered.simulatedAccounts[0];
    const secondSegment = buildV2SegmentGenerationState({ account: orderedAccount,
      scenarioKind: "calm_sideways", durationDaysInput: "1", seedInput: "18",
      assets: materializedAssets, riskFreeRate: assumptionRevisions[0].riskFreeRate,
      simulatedAccounts: ordered.simulatedAccounts, simulatedOrders: ordered.simulatedOrders,
      pendingOrders: ordered.pendingOrders, marketSegments: ordered.marketSegments,
      marketCandles: ordered.marketCandles, dailyAccountSnapshots: dayOne.dailyAccountSnapshots,
      optionContracts: ordered.optionContracts, optionQuotes: ordered.optionQuotes,
      timelineEvents: ordered.timelineEvents, createdAt });
    const dayTwo = buildV2RevealDayState({ account: orderedAccount,
      segment: secondSegment.marketSegments.find((segment) => segment.endDay === 2)!,
      simulatedAccounts: secondSegment.simulatedAccounts, simulatedOrders: secondSegment.simulatedOrders,
      pendingOrders: secondSegment.pendingOrders, marketSegments: secondSegment.marketSegments,
      marketCandles: secondSegment.marketCandles, dailyAccountSnapshots: secondSegment.dailyAccountSnapshots,
      optionContracts: ordered.optionContracts, optionQuotes: ordered.optionQuotes,
      timelineEvents: secondSegment.timelineEvents, assumptionRevisions, updatedAt: createdAt });
    const resumed = buildV2HistoricalResumeState({ account: dayTwo.simulatedAccounts[0], day: 1,
      simulatedAccounts: dayTwo.simulatedAccounts, simulatedOrders: dayTwo.simulatedOrders,
      pendingOrders: dayTwo.pendingOrders, timelineEvents: dayTwo.timelineEvents, accountCheckpoints: [],
      marketSegments: dayTwo.marketSegments, marketCandles: dayTwo.marketCandles,
      dailyAccountSnapshots: dayTwo.dailyAccountSnapshots, optionContracts: dayTwo.optionContracts,
      optionQuotes: dayTwo.optionQuotes, createdAt });

    expect(resumed.simulatedAccounts[0].cashBalance).toBe(orderedAccount.cashBalance);
    expect(resumed.simulatedAccounts[0].positions).toEqual(orderedAccount.positions);
    expect(resumed.simulatedOrders).toEqual(ordered.simulatedOrders);
    expect(resumed.marketCandles.every((candle) => candle.day <= 1)).toBe(true);
    expect(resumed.optionQuotes.every((item) => item.day <= 1)).toBe(true);
    expect(resumed.timelineEvents.some((event) => event.kind === "future_discarded" && event.day === 1))
      .toBe(true);
    expect(resumed.timelineEvents.some((event) => event.kind === "order_executed" &&
      event.day === 1 && event.metadata.optionContractId === contract.id)).toBe(true);
    expect(resumed.timelineEvents[resumed.timelineEvents.length - 1]?.kind).toBe("historical_resumed");
    const resumedDayOneSnapshot = resumed.dailyAccountSnapshots.find((snapshot) => snapshot.day === 1);
    expect(resumedDayOneSnapshot?.cashBalance).toBe(orderedAccount.cashBalance);
    expect(resumedDayOneSnapshot?.positions).toEqual(orderedAccount.positions);
  });
});
