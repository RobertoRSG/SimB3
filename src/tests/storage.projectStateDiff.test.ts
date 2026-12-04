import { describe, expect, it } from "vitest";
import type { ProjectState } from "../domain/types";
import {
  buildProjectStateDiff,
  PROJECT_STORE_FIELDS,
  type ProjectStoreField,
} from "../storage/projectStateDiff";

type TestRecord = { id: string; value?: number; nested?: { label: string } };

function projectState(
  collections: Partial<Record<ProjectStoreField, TestRecord[]>> = {},
): ProjectState {
  return {
    simulations: [],
    assumptionRevisions: [],
    portfolios: [],
    runs: [],
    journalEntries: [],
    tradeTheses: [],
    simulatedAccounts: [],
    simulatedOrders: [],
    pendingOrders: [],
    timelineEvents: [],
    accountCheckpoints: [],
    marketSegments: [],
    marketCandles: [],
    dailyAccountSnapshots: [],
    optionContracts: [],
    optionQuotes: [],
    ...collections,
  } as unknown as ProjectState;
}

describe("buildProjectStateDiff", () => {
  it("does not put a record kept by the same reference", () => {
    const record = { id: "simulation-1", nested: { label: "kept" } };
    const previous = projectState({ simulations: [record] });
    const next = projectState({ simulations: [record] });

    expect(buildProjectStateDiff(previous, next).simulations).toEqual({
      deleteIds: [],
      putRecords: [],
    });
  });

  it("does not put a structurally equal clone", () => {
    const previous = projectState({ simulations: [{ id: "simulation-1", nested: { label: "same" } }] });
    const next = projectState({ simulations: [{ id: "simulation-1", nested: { label: "same" } }] });

    expect(buildProjectStateDiff(previous, next).simulations).toEqual({
      deleteIds: [],
      putRecords: [],
    });
  });

  it("puts each new or changed record once in ID order", () => {
    const previous = projectState({
      simulations: [{ id: "simulation-b", value: 1 }],
    });
    const changed = { id: "simulation-b", value: 2 };
    const added = { id: "simulation-a", value: 1 };
    const next = projectState({ simulations: [changed, added] });

    expect(buildProjectStateDiff(previous, next).simulations).toEqual({
      deleteIds: [],
      putRecords: [added, changed],
    });
  });

  it("deletes each removed record once in ID order", () => {
    const previous = projectState({
      simulations: [{ id: "simulation-b" }, { id: "simulation-a" }],
    });
    const next = projectState();

    expect(buildProjectStateDiff(previous, next).simulations).toEqual({
      deleteIds: ["simulation-a", "simulation-b"],
      putRecords: [],
    });
  });

  it("orders delete IDs and put records by code units instead of locale collation", () => {
    const previous = projectState({
      simulations: [{ id: "z-removed" }, { id: "ä-removed" }],
    });
    const zAdded = { id: "z-added" };
    const aUmlautAdded = { id: "ä-added" };
    const next = projectState({ simulations: [aUmlautAdded, zAdded] });

    expect(buildProjectStateDiff(previous, next).simulations).toEqual({
      deleteIds: ["z-removed", "ä-removed"],
      putRecords: [zAdded, aUmlautAdded],
    });
  });

  it("does not operate on a reordered collection with unchanged records", () => {
    const first = { id: "simulation-a", value: 1 };
    const second = { id: "simulation-b", value: 2 };
    const previous = projectState({ simulations: [first, second] });
    const next = projectState({ simulations: [second, first] });

    expect(buildProjectStateDiff(previous, next).simulations).toEqual({
      deleteIds: [],
      putRecords: [],
    });
  });

  it("covers every persisted project collection", () => {
    const previous = projectState();
    const next = projectState(
      Object.fromEntries(
        PROJECT_STORE_FIELDS.map((field) => [field, [{ id: `${field}-1` }]]),
      ) as Partial<Record<ProjectStoreField, TestRecord[]>>,
    );

    const diff = buildProjectStateDiff(previous, next);

    expect(PROJECT_STORE_FIELDS).toEqual([
      "simulations",
      "assumptionRevisions",
      "portfolios",
      "runs",
      "journalEntries",
      "tradeTheses",
      "simulatedAccounts",
      "simulatedOrders",
      "pendingOrders",
      "timelineEvents",
      "accountCheckpoints",
      "marketSegments",
      "marketCandles",
      "dailyAccountSnapshots",
      "optionContracts",
      "optionQuotes",
    ]);
    expect(Object.keys(diff)).toEqual(PROJECT_STORE_FIELDS);
    for (const field of PROJECT_STORE_FIELDS) {
      expect(diff[field]).toEqual({
        deleteIds: [],
        putRecords: [{ id: `${field}-1` }],
      });
    }
  });

  it("emits only new or changed assumption revision records", () => {
    const unchanged = { id: "revision-unchanged", value: 1 };
    const previous = projectState({
      assumptionRevisions: [unchanged, { id: "revision-changed", value: 1 }],
    });
    const changed = { id: "revision-changed", value: 2 };
    const added = { id: "revision-added", value: 1 };
    const next = projectState({ assumptionRevisions: [changed, unchanged, added] });

    expect(buildProjectStateDiff(previous, next).assumptionRevisions).toEqual({
      deleteIds: [],
      putRecords: [added, changed],
    });
  });

  it("does not mutate either input collection or record", () => {
    const previous = projectState({ simulations: [{ id: "simulation-b", value: 1 }] });
    const next = projectState({ simulations: [{ id: "simulation-a", value: 2 }] });
    const before = structuredClone({ previous, next });

    buildProjectStateDiff(previous, next);

    expect({ previous, next }).toEqual(before);
  });
});
