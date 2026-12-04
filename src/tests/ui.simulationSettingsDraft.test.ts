import { describe, expect, it } from "vitest";
import { ASSET_CATALOG } from "../catalog/assetCatalog";
import { createSimulationAssumptionRevision } from "../assumptions/simulationAssumptions";
import {
  createSimulationSettingsDraft,
  discardSimulationSettingsDraft,
  restoreSimulationSettingsDraftAll,
  restoreSimulationSettingsDraftAsset,
  restoreSimulationSettingsDraftField,
  updateSimulationSettingsDraft,
  validateSimulationSettingsDraft,
} from "../ui/simulationSettingsDraft";

function createRevision(id = "revision-current") {
  return createSimulationAssumptionRevision({
    simulation: {
      id: "simulation-a",
      riskFreeRate: 0.105,
      createdAt: "2026-07-21T12:00:00.000Z",
    },
    assets: ASSET_CATALOG,
    id,
    createdAt: "2026-07-21T12:00:00.000Z",
  });
}

describe("simulation settings draft", () => {
  it("creates a human-percent draft without mutating the immutable revision", () => {
    const revision = createRevision();
    const draft = createSimulationSettingsDraft(revision);

    expect(draft).toMatchObject({
      baseRevisionId: "revision-current",
      riskFreeRatePercent: "10.5",
      assets: { PETR4: { volatilityAnnualPercent: "32", driftAnnualPercent: "6" } },
    });
    draft.assets.PETR4.volatilityAnnualPercent = "40";
    expect(revision.assets.find((asset) => asset.ticker === "PETR4")?.volatilityAnnual).toBe(0.32);
  });

  it("updates one field immutably", () => {
    const draft = createSimulationSettingsDraft(createRevision());
    const next = updateSimulationSettingsDraft(draft, "PETR4", "volatilityAnnualPercent", "40.125");

    expect(next.assets.PETR4.volatilityAnnualPercent).toBe("40.125");
    expect(draft.assets.PETR4.volatilityAnnualPercent).toBe("32");
    expect(next).not.toBe(draft);
    expect(next.assets).not.toBe(draft.assets);
    expect(next.assets.PETR4).not.toBe(draft.assets.PETR4);
  });

  it("restores one field, one asset, and all values from the initial revision", () => {
    const initial = createRevision("revision-initial");
    const current = {
      ...initial,
      id: "revision-current",
      riskFreeRate: 0.12,
      assets: initial.assets.map((asset) =>
        asset.ticker === "PETR4" ? { ...asset, volatilityAnnual: 0.4 } : asset,
      ),
    };
    const changed = {
      ...updateSimulationSettingsDraft(
        updateSimulationSettingsDraft(createSimulationSettingsDraft(current), "PETR4", "driftAnnualPercent", "11"),
        "VALE3",
        "volatilityAnnualPercent",
        "44",
      ),
      riskFreeRatePercent: "12",
    };

    const oneField = restoreSimulationSettingsDraftField(
      changed,
      initial,
      "PETR4",
      "driftAnnualPercent",
    );
    const oneAsset = restoreSimulationSettingsDraftAsset(oneField, initial, "VALE3");
    const all = restoreSimulationSettingsDraftAll(oneAsset, initial);

    expect(oneField.assets.PETR4.driftAnnualPercent).toBe("6");
    expect(oneAsset.assets.VALE3.volatilityAnnualPercent).toBe("34");
    expect(all).toMatchObject({
      baseRevisionId: "revision-current",
      riskFreeRatePercent: "10.5",
      assets: { PETR4: { volatilityAnnualPercent: "32", driftAnnualPercent: "6" } },
    });
    expect(changed.assets.PETR4.driftAnnualPercent).toBe("11");
  });

  it("discards pending strings by returning a fresh current-revision draft", () => {
    const current = createRevision();
    const discarded = discardSimulationSettingsDraft(
      updateSimulationSettingsDraft(createSimulationSettingsDraft(current), "PETR4", "driftAnnualPercent", "99"),
      current,
    );

    expect(discarded).toEqual(createSimulationSettingsDraft(current));
    expect(discarded).not.toBe(createSimulationSettingsDraft(current));
  });

  it("returns no review values for an unchanged draft", () => {
    const base = createRevision();
    const review = validateSimulationSettingsDraft(createSimulationSettingsDraft(base), base);

    expect(review).toEqual({ changes: [], values: null, hasErrors: false, hasWarnings: false });
  });

  it.each(["10,5", "10.50", "+10.5", " 10.5 "])(
    "treats the supported in-range equivalent %s as clean",
    (riskFreeRatePercent) => {
      const base = createRevision();
      const draft = { ...createSimulationSettingsDraft(base), riskFreeRatePercent };

      expect(validateSimulationSettingsDraft(draft, base)).toEqual({
        changes: [],
        values: null,
        hasErrors: false,
        hasWarnings: false,
      });
    },
  );

  it("keeps tiny stored ratios as human decimal draft strings without a phantom change", () => {
    const base = {
      ...createRevision(),
      riskFreeRate: 1e-9,
      assets: createRevision().assets.map((asset) =>
        asset.ticker === "PETR4"
          ? { ...asset, volatilityAnnual: 1e-9 }
          : asset.ticker === "VALE3"
            ? { ...asset, driftAnnual: -1e-9 }
            : asset,
      ),
    };
    const draft = createSimulationSettingsDraft(base);
    const review = validateSimulationSettingsDraft(draft, base);

    expect(draft.riskFreeRatePercent).toBe("0.0000001");
    expect(draft.assets.PETR4.volatilityAnnualPercent).toBe("0.0000001");
    expect(draft.assets.VALE3.driftAnnualPercent).toBe("-0.0000001");
    expect(review).toEqual({ changes: [], values: null, hasErrors: false, hasWarnings: false });
  });

  it.each([
    ["volatility lower boundary", "PETR4", "volatilityAnnualPercent", "0", "valid"],
    ["volatility upper boundary", "PETR4", "volatilityAnnualPercent", "1000", "warning"],
    ["volatility warning threshold", "PETR4", "volatilityAnnualPercent", "150", "valid"],
    ["volatility above warning", "PETR4", "volatilityAnnualPercent", "150.0001", "warning"],
    ["drift lower boundary", "PETR4", "driftAnnualPercent", "-500", "warning"],
    ["drift upper boundary", "PETR4", "driftAnnualPercent", "500", "warning"],
    ["drift warning threshold", "PETR4", "driftAnnualPercent", "-100", "valid"],
    ["drift negative warning", "PETR4", "driftAnnualPercent", "-100.0001", "warning"],
    ["drift positive warning threshold", "PETR4", "driftAnnualPercent", "100", "valid"],
    ["drift above warning", "PETR4", "driftAnnualPercent", "100.0001", "warning"],
    ["rate lower boundary", null, "riskFreeRatePercent", "-100", "warning"],
    ["rate upper boundary", null, "riskFreeRatePercent", "500", "warning"],
    ["rate zero", null, "riskFreeRatePercent", "0", "valid"],
    ["rate negative warning", null, "riskFreeRatePercent", "-0.0001", "warning"],
    ["rate warning threshold", null, "riskFreeRatePercent", "100", "valid"],
    ["rate above warning", null, "riskFreeRatePercent", "100.0001", "warning"],
  ] as const)("accepts %s with the expected assessment", (_name, ticker, field, value, kind) => {
    const base = createRevision();
    const draft = ticker
      ? updateSimulationSettingsDraft(createSimulationSettingsDraft(base), ticker, field, value)
      : { ...createSimulationSettingsDraft(base), riskFreeRatePercent: value };
    const review = validateSimulationSettingsDraft(draft, base);

    expect(review.hasErrors).toBe(false);
    expect(review.changes).toHaveLength(1);
    expect(review.changes[0].assessment.kind).toBe(kind);
  });

  it.each([
    ["volatility below", "PETR4", "volatilityAnnualPercent", "-0.0001"],
    ["volatility above", "PETR4", "volatilityAnnualPercent", "1000.0001"],
    ["drift below", "PETR4", "driftAnnualPercent", "-500.0001"],
    ["drift above", "PETR4", "driftAnnualPercent", "500.0001"],
    ["rate below", null, "riskFreeRatePercent", "-100.0001"],
    ["rate above", null, "riskFreeRatePercent", "500.0001"],
    ["blank", null, "riskFreeRatePercent", ""],
    ["nan", null, "riskFreeRatePercent", "NaN"],
    ["infinity", null, "riskFreeRatePercent", "Infinity"],
    ["mixed separators", null, "riskFreeRatePercent", "10,5.2"],
    ["multiple separators", null, "riskFreeRatePercent", "10,5,2"],
    ["hexadecimal", null, "riskFreeRatePercent", "0x10"],
    ["binary", null, "riskFreeRatePercent", "0b10"],
    ["octal", null, "riskFreeRatePercent", "0o10"],
    ["exponential", null, "riskFreeRatePercent", "1e2"],
    ["fraction without integer", null, "riskFreeRatePercent", ".5"],
    ["separator without fraction", null, "riskFreeRatePercent", "10,"],
  ] as const)("rejects %s as a technical simulator limit or format error", (_name, ticker, field, value) => {
    const base = createRevision();
    const draft = ticker
      ? updateSimulationSettingsDraft(createSimulationSettingsDraft(base), ticker, field, value)
      : { ...createSimulationSettingsDraft(base), riskFreeRatePercent: value };
    const review = validateSimulationSettingsDraft(draft, base);

    expect(review.hasErrors).toBe(true);
    expect(review.values).toBeNull();
    expect(review.changes[0].assessment).toMatchObject({ kind: "error" });
  });

  it("parses one comma decimal, preserves stored precision, and orders review copy deterministically", () => {
    const base = createRevision();
    const rateDraft = { ...createSimulationSettingsDraft(base), riskFreeRatePercent: "10,6" };
    const withRate = validateSimulationSettingsDraft(rateDraft, base);
    const draft = updateSimulationSettingsDraft(
      updateSimulationSettingsDraft(rateDraft, "VALE3", "volatilityAnnualPercent", "40.123456"),
      "PETR4",
      "driftAnnualPercent",
      "7.75",
    );
    const review = validateSimulationSettingsDraft(draft, base);

    expect(withRate.values?.riskFreeRate).toBe(0.106);
    expect(review.values?.assets.find((asset) => asset.ticker === "VALE3")?.volatilityAnnual).toBe(
      0.40123456,
    );
    expect(review.changes.map((change) => change.key)).toEqual([
      "0:riskFreeRate",
      "1:PETR4:driftAnnual",
      "1:VALE3:volatilityAnnual",
    ]);
    expect(review.changes[1]).toMatchObject({
      affects: ["novos preços sintéticos", "novas cotações de opções", "novas projeções de risco"],
      doesNotAffect: ["candles confirmados", "eventos históricos", "resultados salvos anteriormente"],
    });
    expect(review.changes[0].affects).toEqual([
      "novas cotações teóricas de opções",
      "novas projeções de risco e Monte Carlo",
    ]);
    expect(review.changes.flatMap((change) => [change.assessment, ...change.affects, ...change.doesNotAffect]).join(" "))
      .not.toMatch(/recomend|normal|ideal/i);
  });

  it("round-trips a stored high-precision decimal without creating a phantom change", () => {
    const base = {
      ...createRevision(),
      assets: createRevision().assets.map((asset) =>
        asset.ticker === "PETR4" ? { ...asset, volatilityAnnual: 0.12345678901234566 } : asset,
      ),
    };
    const draft = updateSimulationSettingsDraft(
      createSimulationSettingsDraft(base),
      "VALE3",
      "driftAnnualPercent",
      "5.5",
    );
    const review = validateSimulationSettingsDraft(draft, base);

    expect(draft.assets.PETR4.volatilityAnnualPercent).toBe("12.345678901234566");
    expect(review.values?.assets.find((asset) => asset.ticker === "PETR4")?.volatilityAnnual).toBe(
      0.12345678901234566,
    );
    expect(review.changes.map((change) => change.key)).toEqual(["1:VALE3:driftAnnual"]);
  });

  it("grandfathers an untouched finite legacy rate while applying another valid field", () => {
    const base = { ...createRevision(), riskFreeRate: 6 };
    const cleanDraft = createSimulationSettingsDraft(base);
    const cleanReview = validateSimulationSettingsDraft(cleanDraft, base);
    const changedDraft = updateSimulationSettingsDraft(
      cleanDraft,
      "PETR4",
      "driftAnnualPercent",
      "7",
    );
    const changedReview = validateSimulationSettingsDraft(changedDraft, base);

    expect(cleanDraft.riskFreeRatePercent).toBe("600");
    expect(cleanReview).toEqual({ changes: [], values: null, hasErrors: false, hasWarnings: false });
    expect(changedReview.hasErrors).toBe(false);
    expect(changedReview.changes.map((change) => change.key)).toEqual([
      "1:PETR4:driftAnnual",
    ]);
    expect(changedReview.values?.riskFreeRate).toBe(6);
  });

  it("applies the current hard range after a legacy rate is edited and becomes clean when restored", () => {
    const base = { ...createRevision(), riskFreeRate: 6 };
    const cleanDraft = createSimulationSettingsDraft(base);
    const editedDraft = { ...cleanDraft, riskFreeRatePercent: "600,0" };
    const editedReview = validateSimulationSettingsDraft(editedDraft, base);
    const restoredDraft = restoreSimulationSettingsDraftField(
      editedDraft,
      base,
      null,
      "riskFreeRatePercent",
    );

    expect(editedReview.hasErrors).toBe(true);
    expect(editedReview.values).toBeNull();
    expect(editedReview.changes).toHaveLength(1);
    expect(editedReview.changes[0].assessment.kind).toBe("error");
    expect(validateSimulationSettingsDraft(restoredDraft, base)).toEqual({
      changes: [],
      values: null,
      hasErrors: false,
      hasWarnings: false,
    });
  });
});
