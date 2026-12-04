import type { ScenarioConfig, ScenarioKind } from "./scenarioTypes";

export const SCENARIO_PRESET_KINDS = [
  "gradual_up",
  "explosive_up",
  "gradual_down",
  "sharp_drop",
  "calm_sideways",
  "volatile_sideways",
  "crisis_recovery",
  "vol_crush",
] as const satisfies readonly ScenarioKind[];

const scenarioPresetDefinitions: ScenarioConfig[] = [
  {
    id: "scenario-gradual_up",
    name: "Alta gradual",
    kind: "gradual_up",
    driftAnnual: 0.18,
    volatilityAnnual: 0.24,
    durationDays: 60,
    shockDay: null,
    shockPercent: null,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-explosive_up",
    name: "Alta explosiva",
    kind: "explosive_up",
    driftAnnual: 0.45,
    volatilityAnnual: 0.38,
    durationDays: 45,
    shockDay: 10,
    shockPercent: 0.08,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-gradual_down",
    name: "Queda gradual",
    kind: "gradual_down",
    driftAnnual: -0.16,
    volatilityAnnual: 0.25,
    durationDays: 60,
    shockDay: null,
    shockPercent: null,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-sharp_drop",
    name: "Queda brusca",
    kind: "sharp_drop",
    driftAnnual: -0.08,
    volatilityAnnual: 0.42,
    durationDays: 45,
    shockDay: 7,
    shockPercent: -0.12,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-calm_sideways",
    name: "Lateral calmo",
    kind: "calm_sideways",
    driftAnnual: 0,
    volatilityAnnual: 0.18,
    durationDays: 30,
    shockDay: null,
    shockPercent: null,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-volatile_sideways",
    name: "Lateral volatil",
    kind: "volatile_sideways",
    driftAnnual: 0,
    volatilityAnnual: 0.45,
    durationDays: 30,
    shockDay: 15,
    shockPercent: 0.04,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-crisis_recovery",
    name: "Crise e recuperacao",
    kind: "crisis_recovery",
    driftAnnual: 0.05,
    volatilityAnnual: 0.5,
    durationDays: 60,
    shockDay: 8,
    shockPercent: -0.16,
    volatilityShiftPercent: null,
  },
  {
    id: "scenario-vol_crush",
    name: "Queda de volatilidade",
    kind: "vol_crush",
    driftAnnual: 0.02,
    volatilityAnnual: 0.36,
    durationDays: 30,
    shockDay: null,
    shockPercent: null,
    volatilityShiftPercent: -0.45,
  },
];

export const SCENARIO_PRESETS: readonly Readonly<ScenarioConfig>[] = Object.freeze(
  scenarioPresetDefinitions.map((preset) => Object.freeze({ ...preset })),
);

export function getScenarioPreset(kind: ScenarioKind): ScenarioConfig {
  const preset = SCENARIO_PRESETS.find((candidate) => candidate.kind === kind);

  if (!preset) {
    throw new Error(`Unknown scenario preset kind: ${kind}`);
  }

  return { ...preset };
}
