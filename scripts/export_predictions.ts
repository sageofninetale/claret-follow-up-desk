// Writes cache/predictions.json (one row per thread) for score.py. Adapt the shape to score.py once it lands.
import { writeFileSync } from "node:fs";
import { loadAnalysis } from "../lib/analyse";
import { loadState } from "../lib/state";
const a = loadAnalysis();
if (!a) throw new Error("run scripts/analyse.ts first");
const corr = process.argv.includes("--with-corrections") ? loadState().corrections : {};
const rows = a.threads.map((t) => ({ conversationId: t.key, thread_id: t.key, status: corr[t.key]?.status ?? t.status, confidence: t.confidence, company_id: t.companyId }));
writeFileSync("cache/predictions.json", JSON.stringify(rows, null, 1));
console.log(`wrote ${rows.length} predictions to cache/predictions.json`);
