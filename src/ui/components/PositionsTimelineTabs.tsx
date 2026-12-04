import { useState, type ReactNode } from "react";

export type PositionsTimelineTab = "positions" | "timeline";

export interface PositionsTimelineTabsProps {
  positionsPanel: ReactNode;
  timelinePanel: ReactNode;
  defaultTab?: PositionsTimelineTab;
}

export function PositionsTimelineTabs({
  positionsPanel,
  timelinePanel,
  defaultTab = "positions",
}: PositionsTimelineTabsProps) {
  const [tab, setTab] = useState<PositionsTimelineTab>(defaultTab);

  return (
    <section className="positions-timeline-tabs">
      <div role="tablist" aria-label="Posicoes e timeline">
        <button
          type="button"
          role="tab"
          className={tab === "positions" ? "is-active" : ""}
          aria-selected={tab === "positions"}
          onClick={() => setTab("positions")}
        >
          Posicoes
        </button>
        <button
          type="button"
          role="tab"
          className={tab === "timeline" ? "is-active" : ""}
          aria-selected={tab === "timeline"}
          onClick={() => setTab("timeline")}
        >
          Timeline
        </button>
      </div>
      <div className="positions-timeline-panel" role="tabpanel">
        {tab === "positions" ? positionsPanel : timelinePanel}
      </div>
    </section>
  );
}
