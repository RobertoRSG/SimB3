import type { SimplifiedWorkspaceViewModel } from "../simplifiedWorkspaceViewModel";
import { formatCurrency } from "../formatters";
import { TemporalChart } from "./TemporalChart";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

export function MainSimulationView({
  chart,
  selectedDay,
  onDaySelect,
  onOpenGuideTopic,
}: {
  chart: SimplifiedWorkspaceViewModel["mainChart"];
  selectedDay?: number;
  onDaySelect?: (day: number) => void;
  onOpenGuideTopic?: OpenGuideTopic;
}) {
  return (
    <section className="main-simulation-view">
      <div className="main-simulation-header">
        <div>
          <p className="eyebrow">Evolução da simulação</p>
          <h2>{chart.scenarioName}</h2>
        </div>
        {onOpenGuideTopic ? (
          <GuideTopicLink topicId="temporal-simulation" onOpen={onOpenGuideTopic}>
            Entenda simulação temporal
          </GuideTopicLink>
        ) : null}
      </div>

      <TemporalChart
        pricePath={chart.pricePath}
        portfolioValuations={chart.portfolioValuations}
        selectedDay={selectedDay}
        onDaySelect={onDaySelect}
      />

      <div className="simulation-highlights" aria-label="Destaques da simulação temporal">
        <Highlight label="Ponto final" value={chart.finalPoint?.pnl} />
        <Highlight label="Melhor ponto" value={chart.bestPoint?.pnl} />
        <Highlight label="Pior ponto" value={chart.worstPoint?.pnl} />
      </div>
    </section>
  );
}

function Highlight({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="simulation-highlight">
      <span>{label}</span>
      <strong>{value === undefined ? "-" : formatCurrency(value)}</strong>
    </div>
  );
}
