import { analyse, loadAnalysis } from "./analyse";
import { loadState } from "./state";
import type { Analysis } from "./types";
let mem: { a: Analysis; at: number } | null = null;
export async function getAnalysis(): Promise<Analysis> {
  if (mem && Date.now() - mem.at < 3000) return mem.a;
  const a = loadAnalysis() ?? (await analyse({ useLLM: false }));
  mem = { a, at: Date.now() };
  return a;
}
export function invalidate() { mem = null; }
export { loadState };
