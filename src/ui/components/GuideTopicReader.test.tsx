// @vitest-environment happy-dom

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GuideTopicReader } from "./GuideTopicReader";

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

describe("GuideTopicReader", () => {
  it("styles the consequence line as the signature and keeps contextual links discreetly grouped", () => {
    const styles = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf8");
    const consequenceRule = styles.match(/\.guide-consequence-line \{[^}]*\}/)?.[0] ?? "";
    const topicLinkRule = styles.match(/\.guide-topic-link \{[^}]*\}/)?.[0] ?? "";

    expect(consequenceRule).toContain("display: grid");
    expect(consequenceRule).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
    expect(topicLinkRule).toContain("background: transparent");
    expect(topicLinkRule).toContain("color: var(--text-secondary)");
    expect(styles).toContain(":has(> .guide-topic-link + .guide-topic-link)");
  });

  it("renders the six editorial layers in order with the technical calculation closed", async () => {
    const onSelectTopic = vi.fn();
    const { container } = await mount(
      <GuideTopicReader topicId="risk-free-rate" onSelectTopic={onSelectTopic} />,
    );

    const title = container.querySelector<HTMLHeadingElement>("h1");
    expect(title?.textContent).toBe("Taxa livre de risco");
    expect(title?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(title);

    const layerTitles = [...container.querySelectorAll(".guide-topic-layer-title")].map(
      (heading) => heading.textContent,
    );
    expect(layerTitles).toEqual([
      "Em poucas palavras",
      "Por que aparece aqui",
      "O que acontece quando muda",
      "Exemplo simples",
      "Ver cálculo completo",
      "Limitações relacionadas",
    ]);

    const calculation = container.querySelector<HTMLDetailsElement>("details.guide-topic-calculation");
    expect(calculation?.open).toBe(false);
    expect(calculation?.textContent).toContain("taxa anual digitada");
    expect(container.textContent).toContain("Assuntos relacionados");

    const related = findButton(container, "Volatilidade anual do ativo");
    related.focus();
    expect(document.activeElement).toBe(related);
    await act(async () => related.click());
    expect(onSelectTopic).toHaveBeenCalledWith("asset-volatility-annual");
  });

  it("moves focus to the new topic title and gives direction for an unavailable topic", async () => {
    const { container, root } = await mount(
      <GuideTopicReader topicId="risk-free-rate" onSelectTopic={() => {}} />,
    );

    await act(async () =>
      root.render(
        <GuideTopicReader topicId="asset-drift-annual" onSelectTopic={() => {}} />,
      ),
    );
    expect(document.activeElement?.textContent).toBe("Tendência anual do ativo");

    await act(async () =>
      root.render(
        <GuideTopicReader topicId={"missing-topic" as never} onSelectTopic={() => {}} />,
      ),
    );
    expect(container.querySelector('[role="status"]')?.textContent).toContain(
      "Este assunto não está disponível",
    );
    expect(container.textContent).toContain("Volte à visão geral ou use a busca");
  });
});

async function mount(element: React.ReactNode): Promise<{
  container: HTMLDivElement;
  root: Root;
}> {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  mountedRoots.push(root);
  await act(async () => root.render(element));
  return { container, root };
}

function findButton(container: ParentNode, name: string): HTMLButtonElement {
  const button = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (candidate) => candidate.textContent?.trim() === name,
  );
  if (!button) throw new Error(`Expected button ${name}.`);
  return button;
}
