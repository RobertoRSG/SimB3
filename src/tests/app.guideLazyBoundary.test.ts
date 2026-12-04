import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

describe("App guide lazy boundary", () => {
  it("loads GuideAndSettingsWorkspace only through a dynamic import", () => {
    const filePath = join(process.cwd(), "src", "App.tsx");
    const source = readFileSync(filePath, "utf8");
    const sourceFile = ts.createSourceFile(
      filePath,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    let hasStaticImport = false;
    let hasDynamicImport = false;

    const visit = (node: ts.Node) => {
      if (
        ts.isImportDeclaration(node) &&
        ts.isStringLiteral(node.moduleSpecifier) &&
        node.moduleSpecifier.text === "./ui/components/GuideAndSettingsWorkspace"
      ) {
        hasStaticImport = true;
      }
      if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments.length === 1 &&
        ts.isStringLiteral(node.arguments[0]) &&
        node.arguments[0].text === "./ui/components/GuideAndSettingsWorkspace"
      ) {
        hasDynamicImport = true;
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);

    expect(hasStaticImport).toBe(false);
    expect(hasDynamicImport).toBe(true);
  });
});
