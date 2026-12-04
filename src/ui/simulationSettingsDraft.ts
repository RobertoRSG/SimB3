import type { AssumptionChangeValues } from "../assumptions/applyAssumptionChange";
import type { AssetAssumption, SimulationAssumptionRevision } from "../assumptions/assumptionTypes";

export interface SimulationSettingsDraft {
  baseRevisionId: string;
  riskFreeRatePercent: string;
  assets: Record<
    string,
    {
      volatilityAnnualPercent: string;
      driftAnnualPercent: string;
    }
  >;
}

export type SettingsFieldAssessment =
  | { kind: "valid" }
  | { kind: "warning"; message: string }
  | { kind: "error"; message: string };

export interface SimulationSettingsChange {
  key: string;
  label: string;
  beforePercent: number;
  afterPercent: number;
  assessment: SettingsFieldAssessment;
  affects: string[];
  doesNotAffect: string[];
}

export interface SimulationSettingsReview {
  changes: SimulationSettingsChange[];
  values: AssumptionChangeValues | null;
  hasErrors: boolean;
  hasWarnings: boolean;
}

export type AssetSettingsDraftField = "volatilityAnnualPercent" | "driftAnnualPercent";

export function createSimulationSettingsDraft(
  revision: SimulationAssumptionRevision,
): SimulationSettingsDraft {
  return {
    baseRevisionId: revision.id,
    riskFreeRatePercent: formatPercent(revision.riskFreeRate),
    assets: Object.fromEntries(
      revision.assets.map((asset) => [
        asset.ticker,
        {
          volatilityAnnualPercent: formatPercent(asset.volatilityAnnual),
          driftAnnualPercent: formatPercent(asset.driftAnnual),
        },
      ]),
    ),
  };
}

export function updateSimulationSettingsDraft(
  draft: SimulationSettingsDraft,
  ticker: string,
  field: AssetSettingsDraftField,
  value: string,
): SimulationSettingsDraft {
  const asset = draft.assets[ticker];
  if (!asset) {
    throw new Error(`Unknown asset settings ticker: ${ticker}.`);
  }

  return {
    ...draft,
    assets: {
      ...draft.assets,
      [ticker]: {
        ...asset,
        [field]: value,
      },
    },
  };
}

export function updateSimulationSettingsDraftRiskFreeRate(
  draft: SimulationSettingsDraft,
  value: string,
): SimulationSettingsDraft {
  return { ...draft, riskFreeRatePercent: value };
}

export function restoreSimulationSettingsDraftField(
  draft: SimulationSettingsDraft,
  initialRevision: SimulationAssumptionRevision,
  ticker: string | null,
  field: AssetSettingsDraftField | "riskFreeRatePercent",
): SimulationSettingsDraft {
  if (ticker === null || field === "riskFreeRatePercent") {
    if (ticker !== null || field !== "riskFreeRatePercent") {
      throw new Error("Risk-free rate restoration does not accept an asset ticker.");
    }
    return { ...draft, riskFreeRatePercent: formatPercent(initialRevision.riskFreeRate) };
  }

  const initialAsset = findAsset(initialRevision, ticker);
  return updateSimulationSettingsDraft(
    draft,
    ticker,
    field,
    formatPercent(
      field === "volatilityAnnualPercent"
        ? initialAsset.volatilityAnnual
        : initialAsset.driftAnnual,
    ),
  );
}

export function restoreSimulationSettingsDraftAsset(
  draft: SimulationSettingsDraft,
  initialRevision: SimulationAssumptionRevision,
  ticker: string,
): SimulationSettingsDraft {
  const initialAsset = findAsset(initialRevision, ticker);
  if (!draft.assets[ticker]) {
    throw new Error(`Unknown asset settings ticker: ${ticker}.`);
  }

  return {
    ...draft,
    assets: {
      ...draft.assets,
      [ticker]: {
        volatilityAnnualPercent: formatPercent(initialAsset.volatilityAnnual),
        driftAnnualPercent: formatPercent(initialAsset.driftAnnual),
      },
    },
  };
}

export function restoreSimulationSettingsDraftAll(
  draft: SimulationSettingsDraft,
  initialRevision: SimulationAssumptionRevision,
): SimulationSettingsDraft {
  return {
    ...createSimulationSettingsDraft(initialRevision),
    baseRevisionId: draft.baseRevisionId,
  };
}

export function discardSimulationSettingsDraft(
  _draft: SimulationSettingsDraft,
  currentRevision: SimulationAssumptionRevision,
): SimulationSettingsDraft {
  return createSimulationSettingsDraft(currentRevision);
}

export function validateSimulationSettingsDraft(
  draft: SimulationSettingsDraft,
  base: SimulationAssumptionRevision,
): SimulationSettingsReview {
  const rate = assessDraftPercent(
    draft.riskFreeRatePercent,
    "riskFreeRate",
    base.riskFreeRate,
  );
  const parsedAssets: AssetAssumption[] = [];
  const changes: SimulationSettingsChange[] = [];
  let hasErrors = false;
  let hasWarnings = false;

  if (rate.changed) {
    hasErrors ||= rate.assessment.kind === "error";
    hasWarnings ||= rate.assessment.kind === "warning";
    changes.push(
      createChange(
        "0:riskFreeRate",
        "Taxa de juros",
        base.riskFreeRate,
        rate.value,
        rate.assessment,
      ),
    );
  }

  for (const baseAsset of base.assets) {
    const assetDraft = draft.assets[baseAsset.ticker];
    const volatility = assessDraftPercent(
      assetDraft?.volatilityAnnualPercent ?? "",
      "volatilityAnnual",
      baseAsset.volatilityAnnual,
    );
    const drift = assessDraftPercent(
      assetDraft?.driftAnnualPercent ?? "",
      "driftAnnual",
      baseAsset.driftAnnual,
    );
    parsedAssets.push({
      ticker: baseAsset.ticker,
      volatilityAnnual: volatility.value ?? Number.NaN,
      driftAnnual: drift.value ?? Number.NaN,
    });

    if (drift.changed) {
      hasErrors ||= drift.assessment.kind === "error";
      hasWarnings ||= drift.assessment.kind === "warning";
      changes.push(
        createChange(
          `1:${baseAsset.ticker}:driftAnnual`,
          `${baseAsset.ticker} tendência anual`,
          baseAsset.driftAnnual,
          drift.value,
          drift.assessment,
        ),
      );
    }
    if (volatility.changed) {
      hasErrors ||= volatility.assessment.kind === "error";
      hasWarnings ||= volatility.assessment.kind === "warning";
      changes.push(
        createChange(
          `1:${baseAsset.ticker}:volatilityAnnual`,
          `${baseAsset.ticker} volatilidade anual`,
          baseAsset.volatilityAnnual,
          volatility.value,
          volatility.assessment,
        ),
      );
    }
  }

  const sortedChanges = changes.sort((left, right) => compareCodeUnits(left.key, right.key));
  return {
    changes: sortedChanges,
    values:
      hasErrors || sortedChanges.length === 0 || rate.value === null
        ? null
        : { riskFreeRate: rate.value, assets: parsedAssets },
    hasErrors,
    hasWarnings,
  };
}

type PercentField = "riskFreeRate" | "volatilityAnnual" | "driftAnnual";

function assessDraftPercent(
  input: string,
  field: PercentField,
  baseValue: number,
): ReturnType<typeof assessPercent> & { changed: boolean } {
  const changed = input !== formatPercent(baseValue);
  if (!changed) {
    return {
      value: baseValue,
      assessment: { kind: "valid" },
      changed: false,
    };
  }

  const assessed = assessPercent(input, field);
  if (assessed.value === baseValue) {
    return {
      value: baseValue,
      assessment: { kind: "valid" },
      changed: false,
    };
  }

  return { ...assessed, changed: true };
}

interface ParsedAssessment {
  value: number | null;
  assessment: SettingsFieldAssessment;
}

function assessPercent(input: string, field: PercentField): ParsedAssessment {
  const parsed = parsePercent(input);
  if (parsed === null) {
    return { value: null, assessment: { kind: "error", message: "Informe um número finito." } };
  }

  const range = fieldRanges[field];
  if (parsed < range.minimum || parsed > range.maximum) {
    return {
      value: null,
      assessment: {
        kind: "error",
        message: `O limite técnico do simulador para ${range.label} é de ${range.minimum}% a ${range.maximum}%.`,
      },
    };
  }

  const value = decimalFromPercentInput(input, parsed);
  if (
    (field === "volatilityAnnual" && parsed > 150) ||
    (field === "driftAnnual" && Math.abs(parsed) > 100) ||
    (field === "riskFreeRate" && (parsed < 0 || parsed > 100))
  ) {
    return { value, assessment: { kind: "warning", message: warningMessage(field) } };
  }
  return { value, assessment: { kind: "valid" } };
}

function parsePercent(input: string): number | null {
  const normalizedInput = input.trim();
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(normalizedInput)) {
    return null;
  }

  const value = Number(normalizedInput.replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

function decimalFromPercentInput(input: string, parsed: number): number {
  const normalized = input.trim().replace(",", ".");
  const parts = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(normalized);
  if (!parts) return parsed / 100;

  const sign = parts[1] === "-" ? "-" : "";
  const whole = parts[2] || "0";
  const fraction = parts[3] ?? "";
  const digits = `${whole}${fraction}`;
  const decimalIndex = whole.length - 2;
  const decimal =
    decimalIndex <= 0
      ? `0.${"0".repeat(-decimalIndex)}${digits}`
      : `${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
  return Number(`${sign}${decimal}`);
}

function createChange(
  key: string,
  label: string,
  before: number,
  after: number | null,
  assessment: SettingsFieldAssessment,
): SimulationSettingsChange {
  return {
    key,
    label,
    beforePercent: decimalRatioToPercent(before),
    afterPercent: after === null ? Number.NaN : decimalRatioToPercent(after),
    assessment,
    affects: affectedCopyFor(key),
    doesNotAffect: [
      "candles confirmados",
      "eventos históricos",
      "resultados salvos anteriormente",
    ],
  };
}

function affectedCopyFor(key: string): string[] {
  if (key === "0:riskFreeRate") {
    return [
      "novas cotações teóricas de opções",
      "novas projeções de risco e Monte Carlo",
    ];
  }
  return [
    "novos preços sintéticos",
    "novas cotações de opções",
    "novas projeções de risco",
  ];
}

function warningMessage(field: PercentField): string {
  switch (field) {
    case "volatilityAnnual":
      return "Este valor é aceito, mas produz oscilações muito intensas no cenário sintético.";
    case "driftAnnual":
      return "Este valor é aceito, mas produz uma tendência muito intensa no cenário sintético.";
    case "riskFreeRate":
      return "Este valor é aceito, mas pode alterar de forma intensa as cotações teóricas de opções.";
  }
}

const fieldRanges: Record<PercentField, { label: string; minimum: number; maximum: number }> = {
  volatilityAnnual: { label: "volatilidade anual", minimum: 0, maximum: 1000 },
  driftAnnual: { label: "tendência anual", minimum: -500, maximum: 500 },
  riskFreeRate: { label: "taxa de juros", minimum: -100, maximum: 500 },
};

function findAsset(revision: SimulationAssumptionRevision, ticker: string): AssetAssumption {
  const asset = revision.assets.find((candidate) => candidate.ticker === ticker);
  if (!asset) {
    throw new Error(`Unknown initial settings ticker: ${ticker}.`);
  }
  return asset;
}

export function decimalRatioToPercent(value: number): number {
  return Number(shiftDecimalRight(toPlainDecimal(value), 2));
}

function formatPercent(value: number): string {
  return shiftDecimalRight(toPlainDecimal(value), 2);
}

function toPlainDecimal(value: number): string {
  const source = value.toString();
  const exponentIndex = source.search(/e/i);
  if (exponentIndex === -1) return source;

  const [mantissa, exponentText] = source.split(/e/i);
  const exponent = Number(exponentText);
  const sign = mantissa.startsWith("-") ? "-" : "";
  const unsigned = mantissa.replace(/^[+-]/, "");
  const [whole, fraction = ""] = unsigned.split(".");
  const digits = `${whole}${fraction}`;
  const decimalIndex = whole.length + exponent;
  if (decimalIndex <= 0) return `${sign}0.${"0".repeat(-decimalIndex)}${digits}`;
  if (decimalIndex >= digits.length) return `${sign}${digits}${"0".repeat(decimalIndex - digits.length)}`;
  return `${sign}${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
}

function shiftDecimalRight(value: string, places: number): string {
  const sign = value.startsWith("-") ? "-" : "";
  const unsigned = value.replace(/^[+-]/, "");
  const [whole, fraction = ""] = unsigned.split(".");
  const digits = `${whole}${fraction}`;
  const decimalIndex = whole.length + places;
  const shifted =
    decimalIndex >= digits.length
      ? `${digits}${"0".repeat(decimalIndex - digits.length)}`
      : `${digits.slice(0, decimalIndex)}.${digits.slice(decimalIndex)}`;
  return `${sign}${shifted.replace(/^0+(?=\d)/, "")}`;
}

function compareCodeUnits(left: string, right: string): number {
  return left === right ? 0 : left < right ? -1 : 1;
}
