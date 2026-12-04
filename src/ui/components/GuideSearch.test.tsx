// @vitest-environment happy-dom

import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuideSearch } from "./GuideSearch";

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean | undefined;
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mountedRoots: Root[] = [];

afterEach(() => {
  for (const root of mountedRoots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
});

describe("GuideSearch", () => {
  it("keeps the local query controlled, finds synonyms and selects the stable topic id", async () => {
    const onSelectTopic = vi.fn();

    function Harness() {
      const [query, setQuery] = useState("");
      return (
        <GuideSearch
          query={query}
          onQueryChange={setQuery}
          onSelectTopic={onSelectTopic}
        />
      );
    }

    const container = await mount(<Harness />);
    const input = requiredInput(container);
    await changeInput(input, "Selic");

    expect(input.value).toBe("Selic");
    const result = findButton(container, "Taxa livre de risco");
    expect(result.closest("article")?.textContent).toContain("Taxa de juros anual");
    expect(container.querySelector('[role="status"][aria-live="polite"]')?.contains(result)).toBe(
      false,
    );

    await act(async () => result.click());
    expect(onSelectTopic).toHaveBeenCalledWith("risk-free-rate");
  });

  it("offers a useful empty state without wrapping controls in the live region", async () => {
    const container = await mount(
      <GuideSearch
        query="expressão sem assunto"
        onQueryChange={() => {}}
        onSelectTopic={() => {}}
      />,
    );

    const status = container.querySelector('[role="status"][aria-live="polite"]');
    expect(status?.textContent).toContain("Nenhum assunto encontrado");
    expect(status?.textContent).toContain("tente buscar por juros, volatilidade ou ordens");
    expect(status?.querySelector("button, input")).toBeNull();
  });
});

async function mount(element: React.ReactNode): Promise<HTMLDivElement> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () => root.render(element));
  return container;
}

function requiredInput(container: ParentNode): HTMLInputElement {
  const input = container.querySelector<HTMLInputElement>('input[type="search"]');
  if (!input) throw new Error("Expected guide search input.");
  return input;
}

async function changeInput(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!setter) throw new Error("Expected native input value setter.");
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`Expected button ${name}.`);
  return button;
}
