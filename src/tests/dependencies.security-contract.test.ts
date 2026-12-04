import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(resolve(repositoryRoot, path), "utf8"));
}

describe("dependency security contract", () => {
  it("uses the patched ECharts and Vitest lines", () => {
    const packageJson = readJson("package.json") as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
      scripts: Record<string, string>;
    };
    const packageLock = readJson("package-lock.json") as {
      packages: Record<string, { version?: string }>;
    };

    expect(packageJson.dependencies.echarts).toBe("^6.1.0");
    expect(packageJson.devDependencies.vitest).toBe("^4.1.12");
    expect(packageLock.packages["node_modules/echarts"]?.version).toBe("6.1.0");
    expect(packageLock.packages["node_modules/vitest"]?.version).toBe("4.1.12");
    expect(Object.values(packageJson.scripts).join(" ")).not.toMatch(/vitest\s+--ui|vitest\s+--api/);
  });
});
