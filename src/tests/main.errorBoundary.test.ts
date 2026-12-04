import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("application root recovery", () => {
  it("wraps App with the global error boundary", () => {
    const source = readFileSync(new URL("../main.tsx", import.meta.url), "utf8");

    expect(source).toContain('import { AppErrorBoundary } from "./ui/components/AppErrorBoundary"');
    expect(source).toContain("<AppErrorBoundary>");
    expect(source).toContain("<App />");
    expect(source).toContain("</AppErrorBoundary>");
  });
});
