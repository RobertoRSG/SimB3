import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { STRATEGY_PRESETS } from "../../strategies/strategyPresets";
import { StrategyPresetPicker } from "./StrategyPresetPicker";

describe("StrategyPresetPicker", () => {
  it("renders every strategy preset with its objective, warning, and apply button", () => {
    const markup = renderToStaticMarkup(
      <StrategyPresetPicker onApplyPreset={() => undefined} />,
    );

    for (const preset of STRATEGY_PRESETS) {
      expect(markup).toContain(preset.name);
      expect(markup).toContain(preset.objective);
      expect(markup).toContain(preset.warning);
    }

    expect(markup.match(/<button[^>]*>Aplicar<\/button>/g)?.length).toBe(
      STRATEGY_PRESETS.length,
    );
  });
});
