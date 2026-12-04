import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { createDefaultSimulation } from "../../domain/factories";
import { Sidebar } from "./Sidebar";

describe("Sidebar", () => {
  it("uses a V2-only product label publicly and preserves the legacy label internally", () => {
    const simulation = createDefaultSimulation();
    const renderSidebar = (legacyV1Enabled: boolean) => renderToStaticMarkup(
      <Sidebar
        simulations={[simulation]}
        selectedSimulationId={simulation.id}
        legacyV1Enabled={legacyV1Enabled}
        onCreateSimulation={vi.fn()}
        onSelectSimulation={vi.fn()}
        onDeleteSimulation={vi.fn()}
      />,
    );

    expect(renderSidebar(false)).toContain("V2 Operacional");
    expect(renderSidebar(false)).not.toContain("V1 Beta");
    expect(renderSidebar(true)).toContain("V1 Beta");
  });

  it("renders a removal action for each study when more than one exists", () => {
    const first = createDefaultSimulation();
    const second = { ...createDefaultSimulation(), id: "study-2", name: "Estudo 2" };
    const markup = renderToStaticMarkup(
      <Sidebar
        simulations={[first, second]}
        selectedSimulationId={first.id}
        onCreateSimulation={vi.fn()}
        onSelectSimulation={vi.fn()}
        onDeleteSimulation={vi.fn()}
      />,
    );

    expect(markup).toContain("simulation-item-row active");
    expect(markup).toContain(`aria-label="Remover ${first.name}"`);
    expect(markup).toContain('title="Remover estudo"');
    expect(markup).toContain(`aria-label="Remover ${second.name}"`);
    expect(markup).not.toContain("disabled");
  });

  it("disables removal when there is only one study", () => {
    const first = createDefaultSimulation();
    const markup = renderToStaticMarkup(
      <Sidebar
        simulations={[first]}
        selectedSimulationId={first.id}
        onCreateSimulation={vi.fn()}
        onSelectSimulation={vi.fn()}
        onDeleteSimulation={vi.fn()}
      />,
    );

    expect(markup).toContain(`aria-label="Remover ${first.name}"`);
    expect(markup).toContain("disabled");
    expect(markup).toContain("Crie outro estudo antes de remover este.");
  });
});
