// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ASSET_CATALOG } from "../../catalog/assetCatalog";
import type { OptionsMarketViewModel } from "../optionsMarketViewModel";
import { buildAssetQuoteBoard } from "../tradingWidgetsViewModel";
import { OptionsWorkspace } from "./OptionsWorkspace";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const viewModel: OptionsMarketViewModel = {
  underlyingTicker: "PETR4",
  underlyingPrice: "R$ 32,00",
  expirationDay: 35,
  daysToExpiration: 30,
  volatility: "30,00%",
  cashBalance: "R$ 50.000,00",
  uncoveredCount: 0,
  netPosition: "0",
  averageDelta: "0,00",
  rows: [],
};

describe("OptionsWorkspace guide interactions", () => {
  it("keeps grouped explanations clickable before a contract is selected", async () => {
    const onOpenGuideTopic = vi.fn();
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <OptionsWorkspace
          viewModel={viewModel}
          underlyingQuoteBoard={buildAssetQuoteBoard(ASSET_CATALOG[0], [])}
          availableUnderlyings={["PETR4"]}
          availableExpirations={[35]}
          selectedMoneyness="all"
          selectedStrike="all"
          selectedContractId={null}
          orderSide="buy"
          orderQuantity="1"
          projectedOrderCoverage={null}
          onBackToMarket={() => {}}
          onUnderlyingChange={() => {}}
          onExpirationChange={() => {}}
          onMoneynessChange={() => {}}
          onStrikeChange={() => {}}
          onSelectContract={() => {}}
          onOrderSideChange={() => {}}
          onOrderQuantityChange={() => {}}
          onSubmitOrder={() => {}}
          onOpenGuideTopic={onOpenGuideTopic}
        />,
      );
    });

    for (const topicId of [
      "option-delta-theta",
      "option-coverage",
      "option-exercise-expiration",
      "option-moneyness",
    ]) {
      const matches = container.querySelectorAll<HTMLButtonElement>(
        `button[data-topic-id="${topicId}"]`,
      );
      expect(matches, topicId).toHaveLength(1);
      await act(async () => matches[0]?.click());
      expect(onOpenGuideTopic).toHaveBeenLastCalledWith(topicId);
    }
    expect(container.querySelector('button[data-topic-id="synthetic-book-volume"]')).toBeNull();

    act(() => root.unmount());
    container.remove();
  });
});
