import type { Simulation } from "../domain/types";
import { getGuidedScenarioMetadata } from "../simulation/guidedScenarioMetadata";
import type { GuidedScenarioMetadata } from "../simulation/guidedScenarioMetadata";
import { generateScenarioPath } from "../simulation/pathGenerator";
import { SCENARIO_PRESETS } from "../simulation/scenarioPresets";
import type { ScenarioConfig } from "../simulation/scenarioTypes";

export interface ScenarioPreviewRow {
  day: number;
  underlyingPrice: number;
  volatilityAnnual: number;
}

export type ScenarioNumberField =
  | "durationDays"
  | "driftAnnual"
  | "volatilityAnnual"
  | "shockDay"
  | "shockPercent"
  | "volatilityShiftPercent";

export type ScenarioRawFields = Record<ScenarioNumberField, string>;

const DEFAULT_SCENARIO_KIND = "calm_sideways";
const PERCENT_FIELDS = new Set<ScenarioNumberField>([
  "driftAnnual",
  "volatilityAnnual",
  "shockPercent",
  "volatilityShiftPercent",
]);

export function findScenarioForSimulation(simulation: Simulation): ScenarioConfig {
  const matchedPreset = SCENARIO_PRESETS.find(
    (preset) => preset.id === simulation.scenarioId,
  );
  const fallbackPreset = SCENARIO_PRESETS.find(
    (preset) => preset.kind === DEFAULT_SCENARIO_KIND,
  );
  const scenario = matchedPreset ?? fallbackPreset ?? SCENARIO_PRESETS[0];

  return { ...scenario };
}

export function getGuidedMetadataForScenario(
  scenario: ScenarioConfig,
): GuidedScenarioMetadata {
  return getGuidedScenarioMetadata(scenario.id);
}

export function buildScenarioPreviewRows(
  scenario: ScenarioConfig,
  initialPrice: number,
): ScenarioPreviewRow[] {
  const path = generateScenarioPath(initialPrice, scenario);
  const selectedDays = new Set<number>([0, scenario.durationDays]);
  const interval = Math.max(1, Math.ceil(scenario.durationDays / 5));

  for (let day = interval; day < scenario.durationDays; day += interval) {
    selectedDays.add(day);
  }

  if (scenario.shockDay !== null) {
    selectedDays.add(scenario.shockDay);
    selectedDays.add(Math.min(scenario.durationDays, scenario.shockDay + 1));
  }

  if (scenario.volatilityShiftPercent !== null) {
    selectedDays.add(Math.min(scenario.durationDays, 1));
  }

  return path.filter((point) => selectedDays.has(point.day));
}

export function updateScenarioNumberField(
  scenario: ScenarioConfig,
  field: ScenarioNumberField,
  rawValue: string,
): ScenarioConfig {
  const value = parseScenarioNumberField(field, rawValue);

  return {
    ...scenario,
    [field]: value,
  };
}

export function buildScenarioRawFields(scenario: ScenarioConfig): ScenarioRawFields {
  return {
    durationDays: formatScenarioNumberInput(scenario.durationDays, "durationDays"),
    driftAnnual: formatScenarioNumberInput(scenario.driftAnnual, "driftAnnual"),
    volatilityAnnual: formatScenarioNumberInput(
      scenario.volatilityAnnual,
      "volatilityAnnual",
    ),
    shockDay: formatScenarioNumberInput(scenario.shockDay, "shockDay"),
    shockPercent: formatScenarioNumberInput(scenario.shockPercent, "shockPercent"),
    volatilityShiftPercent: formatScenarioNumberInput(
      scenario.volatilityShiftPercent,
      "volatilityShiftPercent",
    ),
  };
}

export function parseScenarioRawFields(
  scenario: ScenarioConfig,
  rawFields: ScenarioRawFields,
): ScenarioConfig {
  return {
    ...scenario,
    durationDays: parseScenarioNumberField("durationDays", rawFields.durationDays) ?? Number.NaN,
    driftAnnual: parseScenarioNumberField("driftAnnual", rawFields.driftAnnual) ?? Number.NaN,
    volatilityAnnual:
      parseScenarioNumberField("volatilityAnnual", rawFields.volatilityAnnual) ?? Number.NaN,
    shockDay: parseScenarioNumberField("shockDay", rawFields.shockDay),
    shockPercent: parseScenarioNumberField("shockPercent", rawFields.shockPercent),
    volatilityShiftPercent: parseScenarioNumberField(
      "volatilityShiftPercent",
      rawFields.volatilityShiftPercent,
    ),
  };
}

export function hasLocalScenarioEdits(
  presetScenario: ScenarioConfig,
  previewScenario: ScenarioConfig,
): boolean {
  return (
    presetScenario.durationDays !== previewScenario.durationDays ||
    !sameNumberValue(presetScenario.driftAnnual, previewScenario.driftAnnual) ||
    !sameNumberValue(presetScenario.volatilityAnnual, previewScenario.volatilityAnnual) ||
    !sameNumberValue(presetScenario.shockDay, previewScenario.shockDay) ||
    !sameNumberValue(presetScenario.shockPercent, previewScenario.shockPercent) ||
    !sameNumberValue(
      presetScenario.volatilityShiftPercent,
      previewScenario.volatilityShiftPercent,
    )
  );
}

export function parseScenarioNumberField(
  field: ScenarioNumberField,
  rawValue: string,
): number | null {
  const trimmed = rawValue.trim();

  if (trimmed === "") {
    return isNullableScenarioField(field) ? null : Number.NaN;
  }

  const parsed = Number(trimmed);

  if (!Number.isFinite(parsed)) {
    return Number.NaN;
  }

  const normalized = PERCENT_FIELDS.has(field) ? parsed / 100 : parsed;

  return field === "durationDays" || field === "shockDay"
    ? Math.trunc(normalized)
    : normalized;
}

export function formatScenarioNumberInput(
  value: number | null,
  field: ScenarioNumberField,
): string {
  if (value === null || !Number.isFinite(value)) {
    return "";
  }

  const normalized = PERCENT_FIELDS.has(field) ? value * 100 : value;

  return String(normalized);
}

function isNullableScenarioField(field: ScenarioNumberField): boolean {
  return (
    field === "shockDay" ||
    field === "shockPercent" ||
    field === "volatilityShiftPercent"
  );
}

function sameNumberValue(left: number | null, right: number | null): boolean {
  if (left === null || right === null) {
    return left === right;
  }

  return Object.is(left, right);
}
