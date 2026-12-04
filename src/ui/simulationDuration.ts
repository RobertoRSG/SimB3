export const MIN_SIMULATION_DURATION_DAYS = 1;
export const MAX_SIMULATION_DURATION_DAYS = 252;

export function clampSimulationDuration(durationDays: number): number {
  if (!Number.isFinite(durationDays)) {
    return MIN_SIMULATION_DURATION_DAYS;
  }

  const roundedDurationDays = Math.round(durationDays);

  if (roundedDurationDays < MIN_SIMULATION_DURATION_DAYS) {
    return MIN_SIMULATION_DURATION_DAYS;
  }

  if (roundedDurationDays > MAX_SIMULATION_DURATION_DAYS) {
    return MAX_SIMULATION_DURATION_DAYS;
  }

  return roundedDurationDays;
}

export function normalizeSimulationDuration(rawValue: number | string, fallbackDays: number): number {
  if (typeof rawValue === "string" && rawValue.trim() === "") {
    return clampSimulationDuration(fallbackDays);
  }

  const durationDays = typeof rawValue === "number" ? rawValue : Number(rawValue);

  if (!Number.isFinite(durationDays) || durationDays <= 0) {
    return clampSimulationDuration(fallbackDays);
  }

  return clampSimulationDuration(durationDays);
}
