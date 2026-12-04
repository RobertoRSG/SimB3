// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { ImportExportBar } from "./ImportExportBar";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("ImportExportBar complete reset", () => {
  it("offers export without starting reset and requires an explicit destructive confirmation", async () => {
    const onExport = vi.fn();
    const onReset = vi.fn(async () => {});
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(
      <ImportExportBar onExport={onExport} onImport={vi.fn()} onReset={onReset} />,
    ));

    await click(container, "Recomeçar do zero");
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(container.textContent).toContain("todas as simulações, contas, históricos e configurações");

    const dialogButtons = [...container.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')];
    const firstDialogButton = dialogButtons[0];
    const lastDialogButton = dialogButtons[dialogButtons.length - 1];
    if (!firstDialogButton || !lastDialogButton) throw new Error("Reset dialog buttons not found");

    lastDialogButton.focus();
    const forwardTab = await pressKey(lastDialogButton, "Tab");
    expect(forwardTab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(firstDialogButton);

    firstDialogButton.focus();
    const backwardTab = await pressKey(firstDialogButton, "Tab", true);
    expect(backwardTab.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(lastDialogButton);

    await click(container, "Exportar antes");
    expect(onExport).toHaveBeenCalledOnce();
    expect(onReset).not.toHaveBeenCalled();
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();

    await click(container, "Cancelar");
    expect(container.querySelector('[role="dialog"]')).toBeNull();

    await click(container, "Recomeçar do zero");
    await click(container, "Apagar dados locais");
    expect(onReset).toHaveBeenCalledOnce();
    await act(async () => root.unmount());
    container.remove();
  });
});

async function click(container: ParentNode, label: string): Promise<void> {
  const button = [...container.querySelectorAll("button")].find(
    (candidate) => candidate.textContent?.trim() === label,
  );
  if (!button) throw new Error(`Button not found: ${label}`);
  await act(async () => button.click());
}

async function pressKey(
  target: HTMLElement,
  key: string,
  shiftKey = false,
): Promise<KeyboardEvent> {
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key,
    shiftKey,
  });
  await act(async () => target.dispatchEvent(event));
  return event;
}
