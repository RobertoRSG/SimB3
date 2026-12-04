import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const repositoryRoot = process.cwd();

function readRepositoryFile(path: string): string {
  return readFileSync(resolve(repositoryRoot, path), "utf8");
}

describe("GitHub Pages and PWA contract", () => {
  it("builds below a configurable base path and registers the PWA plugin", () => {
    const config = readRepositoryFile("vite.config.ts");
    const packageJson = JSON.parse(readRepositoryFile("package.json")) as {
      devDependencies: Record<string, string>;
    };

    expect(config).toMatch(/base:\s*process\.env\.BASE_PATH\s*\?\?\s*["']\/["']/);
    expect(config).toContain('from "vite-plugin-pwa"');
    expect(config).toContain("VitePWA({");
    expect(config).toContain('registerType: "autoUpdate"');
    expect(packageJson.devDependencies["vite-plugin-pwa"]).toBeDefined();
    expect(config).toContain("sourcemap: false");
    expect(config.match(/host: "127\.0\.0\.1"/g)).toHaveLength(2);
  });

  it("publishes a Brazilian Portuguese standalone manifest with local assets", () => {
    const config = readRepositoryFile("vite.config.ts");

    expect(config).toContain('name: "SimB3 — Simulador de estratégias com opções"');
    expect(config).toContain('short_name: "SimB3"');
    expect(config).toMatch(/description:\s*"[^"]*sint[ée]ticos/i);
    expect(config).toContain('lang: "pt-BR"');
    expect(config).toContain('display: "standalone"');
    expect(config.match(/#0a0d13/g)).toHaveLength(2);
    expect(config).toMatch(/start_url:\s*["']\.\/["']/);
    expect(config).toMatch(/scope:\s*["']\.\/["']/);
    expect(config).toContain('"pwa-192x192.png"');
    expect(config).toContain('"pwa-512x512.png"');
    expect(config).toContain('"maskable-512x512.png"');
    expect(config).toContain('purpose: "maskable"');
    expect(config).toMatch(/globPatterns:\s*\[[^\]]*woff2[^\]]*\]/);
    expect(config).not.toContain("runtimeCaching");
  });

  it("deploys through pinned GitHub Pages actions with least-privilege permissions", () => {
    const workflow = readRepositoryFile(".github/workflows/pages.yml");

    expect(workflow).toMatch(/^ {2}push:\r?\n {4}branches: \[main\]/m);
    expect(workflow).toMatch(/^ {2}workflow_dispatch:/m);
    expect(workflow).toMatch(/^permissions:\r?\n {2}contents: read\r?\n {2}pages: write\r?\n {2}id-token: write/m);
    expect(workflow).toMatch(/group: ["']?pages["']?/);
    expect(workflow).toContain("node-version: 24");
    expect(workflow).toContain("run: npm ci");
    expect(workflow).toContain("run: npm test -- --run");
    expect(workflow).toContain("BASE_PATH: /${{ github.event.repository.name }}/");
    expect(workflow).toContain('VITE_ENABLE_LEGACY_V1: "false"');
    expect(workflow).toContain("path: dist");
    expect(workflow).toContain("persist-credentials: false");

    const actions = [...workflow.matchAll(/uses: ([^\s]+)/g)].map((match) => match[1]);
    expect(actions).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^actions\/checkout@[a-f0-9]{40}$/),
        expect.stringMatching(/^actions\/setup-node@[a-f0-9]{40}$/),
        expect.stringMatching(/^actions\/configure-pages@[a-f0-9]{40}$/),
        expect.stringMatching(/^actions\/upload-pages-artifact@[a-f0-9]{40}$/),
        expect.stringMatching(/^actions\/deploy-pages@[a-f0-9]{40}$/),
      ]),
    );
    expect(actions).toHaveLength(5);
    expect(workflow).toMatch(/uses: actions\/[a-z-]+@[a-f0-9]{40} # v\d+/);
  });
});
