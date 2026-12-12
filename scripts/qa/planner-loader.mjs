// Test-only ESM loader. Use the app's TS/TSX, not an independent copy of its rules.
// Keep Next navigation, host identity, the browser snapshot and D1 at the boundary.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const root = new URL("../../", import.meta.url);
const stubs = new Map([
  ["@/components/Header", "export default () => null"],
  ["@/components/Footer", "export default () => null"],
  ["@/lib/server/owner", "export const currentOwner = async () => globalThis.plannerQA.owner"],
  ["@/lib/browser-defaults", "export const useHydrated = () => !!globalThis.window"],
  ["next/navigation", "export function notFound() { throw Error('QA: not found') }"],
  ["next/headers", "export const cookies = async () => globalThis.plannerQA.cookies"],
  ["cloudflare:workers", "export const env = { DB: globalThis.plannerQA.DB }"],
]);

// Service-page SSR tests exercise the real shared shell and date controls.
// Keep planner-only doubles for the default test suites.
export function initialize(options) {
  if (!options?.servicePages) return;
  for (const name of ["@/components/Header", "@/components/Footer", "@/lib/browser-defaults"]) stubs.delete(name);
  stubs.set("next/navigation", stubs.get("next/navigation") +
    "; export function usePathname() { return globalThis.studioPath }");
}

export function resolve(specifier, context, next) {
  const stub = specifier.endsWith(".css") ? "" : stubs.get(specifier);
  if (stub !== undefined) {
    return { url: "data:text/javascript," + encodeURIComponent(stub), shortCircuit: true };
  }
  const url = specifier.startsWith("@/") ? new URL(specifier.slice(2), root)
    : specifier.startsWith(".") && context.parentURL?.startsWith(root.href)
      ? new URL(specifier, context.parentURL) : null;
  if (url) {
    for (const suffix of [".ts", ".tsx", "/index.ts", "/index.tsx"]) {
      const candidate = new URL(url.href + suffix);
      if (existsSync(candidate)) return { url: candidate.href, shortCircuit: true };
    }
  }
  return next(specifier, context);
}

export function load(url, context, next) {
  // The production bundle imports this single reviewed JSON file directly.
  // Node ESM otherwise expects an import attribute for the same module.
  if (url === new URL("lib/server/catalog-frozen.json", root).href) {
    const source = "export default JSON.parse(" + JSON.stringify(readFileSync(new URL(url), "utf8")) + ");";
    return { format: "module", source, shortCircuit: true };
  }
  if (!url.startsWith(root.href) || !/\.tsx?$/.test(url)) return next(url, context);
  // tsx preload can resolve aliased modules to full file URLs before the
  // resolve hook. Keep these same narrowly scoped test doubles in that case.
  const stub = stubs.get("@/" + url.slice(root.href.length).replace(/\.tsx?$/, ""));
  if (stub !== undefined) return { format: "module", source: stub, shortCircuit: true };
  const fileName = fileURLToPath(url);
  const { outputText } = ts.transpileModule(readFileSync(fileName, "utf8"), {
    fileName, compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022,
    },
  });
  return { format: "module", source: outputText, shortCircuit: true };
}
