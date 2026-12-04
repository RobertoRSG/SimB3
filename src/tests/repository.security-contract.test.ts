import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();

function readRepositoryFile(path: string): string {
  return readFileSync(resolve(repositoryRoot, path), "utf8");
}

describe("repository security contract", () => {
  it("keeps local environment files private and documents the only public build flag", () => {
    const gitignore = readRepositoryFile(".gitignore");
    const example = readRepositoryFile(".env.example");

    expect(gitignore).toMatch(/^\.env$/m);
    expect(gitignore).toMatch(/^\.env\.\*$/m);
    expect(gitignore).toMatch(/^!\.env\.example$/m);
    expect(example).toContain("VITE_ENABLE_LEGACY_V1=false");
    expect(example).toMatch(/VITE_.*public/i);
  });

  it("keeps development servers local and production source maps disabled", () => {
    const viteConfig = readRepositoryFile("vite.config.ts");

    expect(viteConfig).toContain('host: "127.0.0.1"');
    expect(viteConfig).toContain("sourcemap: false");
  });

  it("pins third-party Actions and audits the complete dependency tree", () => {
    const workflow = readRepositoryFile(".github/workflows/ci.yml");

    expect(workflow).toContain("runs-on: ubuntu-24.04");
    expect(workflow).toMatch(/uses: actions\/checkout@[a-f0-9]{40}\s+# v7/);
    expect(workflow).toMatch(/uses: actions\/setup-node@[a-f0-9]{40}\s+# v7/);
    expect(workflow).toMatch(/name: Checkout[\s\S]*?persist-credentials: false/);
    expect(workflow).toContain("npm audit --audit-level=moderate");
    expect(workflow).not.toContain("npm audit --omit=dev");
  });

  it("schedules bounded dependency maintenance for npm and GitHub Actions", () => {
    const dependabot = readRepositoryFile(".github/dependabot.yml");

    expect(dependabot).toContain('package-ecosystem: "npm"');
    expect(dependabot).toContain('package-ecosystem: "github-actions"');
    expect(dependabot.match(/interval: "weekly"/g)).toHaveLength(2);
    expect(dependabot.match(/open-pull-requests-limit: 3/g)).toHaveLength(2);
  });
});
