import { useEffect, useMemo, useState, type ReactNode } from "react";
import { buildOperationalReplay } from "../../analysis/operationalReplay";
import type { Portfolio, Simulation } from "../../domain/types";
import type { ScenarioConfig } from "../../simulation/scenarioTypes";
import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";
import { InsightSummary } from "./InsightSummary";
import { MainSimulationView } from "./MainSimulationView";
import { MetricStrip } from "./MetricStrip";
import { OperationalReplayPanel } from "./OperationalReplayPanel";
import { DEFAULT_SELECTED_SCENARIO_ID, ScenarioQuickSwitch } from "./ScenarioQuickSwitch";
import { ScenarioMatrixPanel } from "./ScenarioMatrixPanel";
import { SimulationHeader } from "./SimulationHeader";
import type { OpenGuideTopic } from "./GuideTopicLink";

export function SimplifiedSimulationWorkspace({
  viewModel,
  simulation,
  portfolio,
  selectedScenarioId,
  monteCarloPanel,
  strategyPanel,
  advancedDrawer,
  onScenarioChange,
  onScenarioSelect,
  onDurationDaysChange,
  onOpenGuideTopic,
}: {
  viewModel: SimplifiedWorkspaceViewModel;
  simulation: Simulation;
  portfolio: Portfolio;
  selectedScenarioId: string | null;
  monteCarloPanel: ReactNode;
  strategyPanel: ReactNode;
  advancedDrawer: ReactNode;
  onScenarioChange: (scenario: ScenarioConfig) => void;
  onScenarioSelect: (scenarioId: string) => void;
  onDurationDaysChange: (value: string) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}) {
  const effectiveSelectedScenarioId = selectedScenarioId ?? DEFAULT_SELECTED_SCENARIO_ID;
  const [selectedReplayDay, setSelectedReplayDay] = useState(0);
  const maxReplayDay =
    viewModel.mainChart.pricePath[viewModel.mainChart.pricePath.length - 1]?.day ?? 0;

  useEffect(() => {
    setSelectedReplayDay((day) => Math.min(day, maxReplayDay));
  }, [maxReplayDay]);

  const operationalReplay = useMemo(
    () =>
      buildOperationalReplay({
        simulation,
        portfolio,
        pricePath: viewModel.mainChart.pricePath,
        portfolioValuations: viewModel.mainChart.portfolioValuations,
        selectedDay: selectedReplayDay,
      }),
    [
      portfolio,
      selectedReplayDay,
      simulation,
      viewModel.mainChart.portfolioValuations,
      viewModel.mainChart.pricePath,
    ],
  );

  return (
    <main className="simplified-workspace">
      <SimulationHeader
        {...viewModel.header}
        onDurationDaysChange={onDurationDaysChange}
      />
      <section className="operational-station-grid">
        <section className="operational-chart-stack">
          <section className="simplified-hero">
            <MainSimulationView
              chart={viewModel.mainChart}
              selectedDay={operationalReplay.selectedDay}
              onDaySelect={setSelectedReplayDay}
              onOpenGuideTopic={onOpenGuideTopic}
            />
            <aside className="simplified-side">
              <MetricStrip metrics={viewModel.metrics} onOpenGuideTopic={onOpenGuideTopic} />
              <InsightSummary {...viewModel.insight} />
              <ScenarioQuickSwitch
                selectedScenarioId={effectiveSelectedScenarioId}
                scenario={viewModel.scenario}
                onScenarioChange={onScenarioChange}
              />
            </aside>
          </section>
        </section>
        {strategyPanel}
      </section>
      <section className="operational-results-stack">
        <OperationalReplayPanel
          replay={operationalReplay}
          onSelectedDayChange={setSelectedReplayDay}
          onOpenGuideTopic={onOpenGuideTopic}
        />
        <ScenarioMatrixPanel
          matrix={viewModel.scenarioMatrix}
          selectedScenarioId={effectiveSelectedScenarioId}
          onSelectScenario={onScenarioSelect}
          onOpenGuideTopic={onOpenGuideTopic}
        />
        {monteCarloPanel}
      </section>
      {advancedDrawer}
    </main>
  );
}
