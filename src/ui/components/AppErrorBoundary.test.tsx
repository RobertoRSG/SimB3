// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppErrorBoundary } from "./AppErrorBoundary";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("AppErrorBoundary", () => {
  it("replaces a render crash with a focused reload-only fallback without deleting data", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reloadPage = vi.fn();
    const removeItem = vi.spyOn(window.localStorage, "removeItem");
    const clear = vi.spyOn(window.localStorage, "clear");
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);

    await act(async () => root.render(
      <AppErrorBoundary reloadPage={reloadPage}>
        <BrokenView />
      </AppErrorBoundary>,
    ));

    expect(container.querySelector('[role="alert"]')).not.toBeNull();
    expect(container.textContent).toContain("O simulador encontrou um erro inesperado");
    expect(container.textContent).toContain("Seus dados locais não foram apagados");
    expect(container.querySelectorAll("button")).toHaveLength(1);
    const reloadButton = container.querySelector("button")!;
    expect(reloadButton.textContent).toBe("Recarregar aplicação");
    expect(document.activeElement).toBe(container.querySelector("h1"));
    expect(removeItem).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();

    await act(async () => reloadButton.click());
    expect(reloadPage).toHaveBeenCalledOnce();
    await act(async () => root.unmount());
  });
});

function BrokenView(): never {
  throw new Error("render failed");
}
