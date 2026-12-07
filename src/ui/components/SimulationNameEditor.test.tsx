import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  normalizeSimulationName,
  SimulationNameEditor,
} from "./SimulationNameEditor";

describe("normalizeSimulationName", () => {
  it("trims and collapses internal whitespace", () => {
    expect(normalizeSimulationName("  Estudo   PETR4  ")).toBe("Estudo PETR4");
  });

  it("rejects empty and whitespace-only names", () => {
    expect(normalizeSimulationName("")).toBeNull();
    expect(normalizeSimulationName("   ")).toBeNull();
  });

  it("keeps already clean names unchanged", () => {
    expect(normalizeSimulationName("Estudo VALE3")).toBe("Estudo VALE3");
  });
});

describe("SimulationNameEditor", () => {
  it("shows the current name with a rename affordance", () => {
    const markup = renderToStaticMarkup(
      <SimulationNameEditor name="Estudo PETR4 sintética" onRename={vi.fn()} />,
    );

    expect(markup).toContain("simulation-name-editor");
    expect(markup).toContain("Estudo PETR4 sintética");
    expect(markup).toContain("Renomear");
  });

  it("shows the edit form with save and cancel when editing", () => {
    const markup = renderToStaticMarkup(
      <SimulationNameEditor
        name="Estudo PETR4 sintética"
        onRename={vi.fn()}
        defaultEditing
      />,
    );

    expect(markup).toContain('aria-label="Nome da simulação"');
    expect(markup).toContain('value="Estudo PETR4 sintética"');
    expect(markup).toContain("Salvar");
    expect(markup).toContain("Cancelar");
  });
});
