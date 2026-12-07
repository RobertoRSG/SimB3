import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PositionsTimelineTabs } from "./PositionsTimelineTabs";

describe("PositionsTimelineTabs", () => {
  it("renders default tab with positions panel active", () => {
    const markup = renderToStaticMarkup(
      <PositionsTimelineTabs
        positionsPanel={<p>painel de posições</p>}
        timelinePanel={<p>painel de timeline</p>}
      />,
    );

    expect(markup).toContain("positions-timeline-tabs");
    expect(markup).toContain("Posições");
    expect(markup).toContain("Timeline");
    expect(markup).toContain("painel de posições");
    expect(markup).not.toContain("painel de timeline");
    expect(markup).toContain('aria-selected="true"');
  });

  it("renders timeline panel when defaultTab is timeline", () => {
    const markup = renderToStaticMarkup(
      <PositionsTimelineTabs
        positionsPanel={<p>painel de posições</p>}
        timelinePanel={<p>painel de timeline</p>}
        defaultTab="timeline"
      />,
    );

    expect(markup).toContain("painel de timeline");
    expect(markup).not.toContain("painel de posições");
  });

  it("contains a tabpanel container", () => {
    const markup = renderToStaticMarkup(
      <PositionsTimelineTabs
        positionsPanel={<p>painel de posições</p>}
        timelinePanel={<p>painel de timeline</p>}
      />,
    );

    expect(markup).toContain('role="tabpanel"');
  });
});
