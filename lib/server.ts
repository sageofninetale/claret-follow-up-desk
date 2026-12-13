import { analyse, loadAnalysis } from "./analyse";
import { loadState } from "./state";
import type { Analysis } from "./types";
import { statSync } from "node:fs";
let mem: { a: Analysis; at: number; mtime: number } | null = null;
const FILE = () => process.env.CLARET_ANALYSIS_FILE || `${process.cwd()}/cache/analysis.json`;
const mtimeOf = () => { try { return statSync(FILE()).mtimeMs; } catch { return 0; } };
/** Parsed analysis cached at module scope; re-read only when the file on disk changes (checked at most every 3 s). */
export async function getAnalysis(): Promise<Analysis> {
  if (mem && Date.now() - mem.at < 3000) return mem.a;
  const mtime = mtimeOf();
  if (mem && mtime && mtime === mem.mtime) { mem.at = Date.now(); return mem.a; }
  const a = loadAnalysis() ?? (await analyse({ useLLM: false }));
  mem = { a, at: Date.now(), mtime };
  return a;
}
export function invalidate() { mem = null; }
export { loadState };
