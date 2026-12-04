export interface AssetAssumption {
  ticker: string;
  volatilityAnnual: number;
  driftAnnual: number;
}

export interface SimulationAssumptionRevision {
  id: string;
  simulationId: string;
  effectiveFromDay: number;
  createdAt: string;
  previousRevisionId: string | null;
  riskFreeRate: number;
  assets: AssetAssumption[];
}
