import { existsSync, readFileSync } from "node:fs";
import ts from "typescript";

const root = new URL("../src/", import.meta.url);
const cache = new Map();

function resolve(specifier, from) {
  const base = specifier.startsWith("@/") ? new URL(specifier.slice(2), root) : new URL(specifier, from);
  for (const candidate of [base.href + ".ts", base.href + ".tsx", base.href + "/index.ts"]) {
    if (existsSync(new URL(candidate))) return new URL(candidate);
  }
  throw new Error("Cannot resolve " + specifier + " from " + from);
}

/** Transpile a source module and every "@/" or relative module it imports into one data URL. */
export function moduleUrl(file) {
  const key = file.href;
  if (cache.has(key)) return cache.get(key);
  let code = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  code = code.replace(/(from\s+|import\s+)(["'])((?:@\/|\.\.?\/)[^"']+)\2/g,
    (_all, keyword, _quote, specifier) => keyword + JSON.stringify(moduleUrl(resolve(specifier, file))));
  const url = "data:text/javascript;base64," + Buffer.from(code).toString("base64");
  cache.set(key, url);
  return url;
}

/** Import a module by its path under src/, for example "lib/api.ts". */
export function loadSource(path) {
  return import(moduleUrl(new URL(path, root)));
}
