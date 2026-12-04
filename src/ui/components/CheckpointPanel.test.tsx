import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckpointPanel } from "./CheckpointPanel";

describe("CheckpointPanel", () => {
  it("renders checkpoint creation and list", () => {
    const markup = renderToStaticMarkup(
      <CheckpointPanel
        checkpointName="Apos tres meses"
        onCheckpointNameChange={() => {}}
        onCreateCheckpoint={() => {}}
        checkpoints={[
          {
            id: "checkpoint-1",
            name: "Inicio",
            day: 0,
            equity: 50000,
            cashBalance: 50000,
          },
        ]}
      />,
    );

    expect(markup).toContain("Checkpoints");
    expect(markup).toContain("Criar checkpoint");
    expect(markup).toContain("Inicio");
  });

  it("disables checkpoint creation while a V2 commit is pending", () => {
    const markup = renderToStaticMarkup(
      <CheckpointPanel
        checkpointName="Apos tres meses"
        onCheckpointNameChange={() => {}}
        onCreateCheckpoint={() => {}}
        checkpoints={[]}
        isCreateDisabled
      />,
    );

    expect(markup).toContain("<button type=\"button\" disabled=\"\"");
  });
});
