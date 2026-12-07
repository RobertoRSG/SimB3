import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardTabs, type DashboardTab } from "./DashboardTabs";

const tabs = [
  { id: "study", label: "Estudo" },
  { id: "diagnostic", label: "Diagnóstico" },
  { id: "replay", label: "Replay" },
  { id: "details", label: "Detalhes" },
] satisfies DashboardTab[];

describe("DashboardTabs", () => {
  it("links every top-level tab to an existing dashboard tabpanel", () => {
    const markup = renderToStaticMarkup(
      <DashboardTabs activeTab="details" tabs={tabs} onChange={() => undefined}>
        <p>Conteúdo técnico</p>
      </DashboardTabs>,
    );

    expect(markup).toContain("Estudo");
    expect(markup).toContain("Diagnóstico");
    expect(markup).toContain("Replay");
    expect(markup).toContain("Detalhes");
    expect(markup).toContain(
      'id="dashboard-tab-details" class="dashboard-tab active" type="button" role="tab" aria-selected="true" aria-controls="dashboard-panel-details"',
    );
    expect(markup).toContain(
      'id="dashboard-tab-study" class="dashboard-tab" type="button" role="tab" aria-selected="false" aria-controls="dashboard-panel-study"',
    );
    expect(markup).toContain(
      'id="dashboard-tab-diagnostic" class="dashboard-tab" type="button" role="tab" aria-selected="false" aria-controls="dashboard-panel-diagnostic"',
    );
    expect(markup).toContain(
      'id="dashboard-tab-replay" class="dashboard-tab" type="button" role="tab" aria-selected="false" aria-controls="dashboard-panel-replay"',
    );
    expect(markup).toContain(
      'class="dashboard-content" id="dashboard-panel-details" role="tabpanel" aria-labelledby="dashboard-tab-details"',
    );
    expect(markup).toContain("Conteúdo técnico");

    const controlledPanelIds = [...markup.matchAll(/aria-controls="([^"]+)"/g)].map(
      ([, panelId]) => panelId,
    );

    expect(controlledPanelIds).toHaveLength(tabs.length);
    for (const tab of tabs) {
      const panelId = `dashboard-panel-${tab.id}`;

      expect(controlledPanelIds).toContain(panelId);
      expect(markup).toContain(`id="${panelId}"`);
      expect(markup).toContain(`aria-labelledby="dashboard-tab-${tab.id}"`);
    }
  });
});
