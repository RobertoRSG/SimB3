// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GuideTopicId } from "../../guide/guideTypes";
import { GuideTopicLink, type OpenGuideTopic } from "./GuideTopicLink";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("GuideTopicLink", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("keeps a human accessible name while exposing the typed ID only as test metadata", () => {
    const onOpen = vi.fn<OpenGuideTopic>();
    const topicId = "risk-free-rate" satisfies GuideTopicId;
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    act(() => {
      root.render(
        <GuideTopicLink topicId={topicId} onOpen={onOpen}>
          Entenda a taxa livre de risco
        </GuideTopicLink>,
      );
    });

    const button = container.querySelector("button");
    expect(button?.type).toBe("button");
    expect(button?.getAttribute("aria-label")).toBe(
      "Entenda a taxa livre de risco no Guia e configurações",
    );
    expect(button?.getAttribute("aria-label")).not.toContain("risk-free-rate");
    expect(button?.getAttribute("data-topic-id")).toBe("risk-free-rate");

    act(() => button?.click());

    expect(onOpen).toHaveBeenCalledOnce();
    expect(onOpen).toHaveBeenCalledWith("risk-free-rate");

    act(() => root.unmount());
  });
});
