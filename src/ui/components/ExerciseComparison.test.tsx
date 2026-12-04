import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ExerciseComparisonResult } from "../../pricing/exerciseComparison";
import { ExerciseComparison } from "./ExerciseComparison";

describe("ExerciseComparison", () => {
  it("uses the shared user-facing terminology in the option report", () => {
    const result: ExerciseComparisonResult = {
      totals: {
        exerciseValue: 0,
        closeValue: 0,
        difference: 0,
      },
      rows: [
        {
          legId: "leg-1",
          assetClass: "call",
          side: "sell",
          quantity: 100,
          strike: 34,
          expirationDay: 30,
          exerciseValue: 0,
          closeValue: 0,
          difference: 0,
        },
      ],
    };

    const markup = renderToStaticMarkup(
      <ExerciseComparison
        result={result}
        point={{ day: 30, underlyingPrice: 32, volatilityAnnual: 0.28 }}
        onOpenGuideTopic={vi.fn()}
      />,
    );

    expect(markup).toContain("Operação");
    expect(markup).toContain("Quantidade");
    expect(markup).toContain("Strike");
    expect(markup).toContain("Dias até venc.");
    expect(markup).not.toContain("Lado");
    expect(markup).not.toContain("Qtd.");
    expect(markup).not.toContain("Venc.");
    expect(markup).toContain("exercise-vs-close");
  });
});
