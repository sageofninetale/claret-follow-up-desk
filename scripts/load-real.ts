// One command for the real-data drop: npm run load-real [-- <folder or .zip>] [--no-warm]
// 1 find files (folder or zip)  2 validate + counts  3 point the app at them  4 full Claude run (cached)
// 5 baseline + in-app eval + their score.py  6 print score  7 fill DEVPOST.md / DEMO.md
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
let src = args[0] ? path.resolve(args[0].replace(/^~/, os.homedir())) : path.join(ROOT, "..", "briefs", "data");
const NEED = ["team.json", "crm_export.json", "mailbox.json", "signals.json", "labels_dev.json"];

function findDir(dir: string): string | null {
  if (!existsSync(dir)) return null;
  if (statSync(dir).isFile() && dir.endsWith(".zip")) return unzip(dir);
  if (existsSync(path.join(dir, "mailbox.json"))) return dir;
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f.endsWith(".zip")) return unzip(p);
    if (statSync(p).isDirectory() && !f.startsWith(".") && !f.startsWith("__")) { const d = findDir(p); if (d) return d; }
  }
  return null;
}
function unzip(zip: string) {
  const out = path.join(ROOT, "cache", "real-data");
  mkdirSync(out, { recursive: true });
  execFileSync("unzip", ["-o", "-q", zip, "-d", out]);
  console.log(`unzipped ${zip} -> ${out}`);
  return findDir(out);
}

(async () => {
  const dir = findDir(src);
  if (!dir) { console.error(`No mailbox.json found under ${src}`); process.exit(1); }
  console.log(`\n== 1. Data folder: ${dir}`);
  for (const f of NEED) console.log(`  ${existsSync(path.join(dir, f)) ? "found  " : "MISSING"} ${f}`);
  // --test: never touch the live app (separate analysis file, no pointer, no doc fill)
  const TEST = process.argv.includes("--test");
  if (TEST) process.env.CLARET_ANALYSIS_FILE = path.join(ROOT, "cache", "analysis-test.json");
  else writeFileSync(path.join(ROOT, "cache", "data-dir.txt"), dir);
  process.env.CLARET_DATA_DIR = dir;

  const { loadAll } = await import("../lib/data");
  const d = loadAll();
  console.log(`\n== 2. Validation`);
  const convs = new Set(d.messages.map((m) => m.conversationId).filter(Boolean));
  const out = d.messages.filter((m) => m.outbound).length;
  console.log(`  team ${d.team.length} (${d.team.filter((t) => t.email).length} with email)`);
  console.log(`  companies ${d.companies.length} (${d.companies.filter((c) => c.domain).length} with domain, ${d.companies.reduce((n, c) => n + c.contacts.length, 0)} contacts)`);
  console.log(`  messages ${d.messages.length}: ${out} outbound, ${d.messages.length - out} inbound, ${d.messages.filter((m) => m.auto === "bounce").length} bounces, ${d.messages.filter((m) => m.auto === "ooo").length} auto-replies, ${convs.size} conversationIds, ${d.messages.filter((m) => !m.conversationId).length} without one`);
  console.log(`  signals ${d.signals.length}; labels ${d.labels.length}`);
  const bad: string[] = [];
  if (!d.team.length) bad.push("no team"); if (!d.messages.length) bad.push("no messages"); if (!out) bad.push("no outbound messages: team emails do not match senders");
  if (d.messages.some((m) => !m.date)) bad.push(`${d.messages.filter((m) => !m.date).length} messages without a date`);
  if (bad.length) console.log(`  WARNINGS: ${bad.join("; ")}`);

  console.log(`\n== 3+4. Classifying with model ${process.env.KIT_CLI_MODEL || "opus"} (cached)`);
  const { analyse } = await import("../lib/analyse");
  const t0 = Date.now();
  const a = await analyse({ useLLM: !process.argv.includes("--no-llm"), log: (s) => console.log("  " + s) });
  const c: Record<string, number> = {}; for (const t of a.threads) c[t.status] = (c[t.status] ?? 0) + 1;
  console.log(`  ${a.threads.length} threads, ${a.stats.matched} matched to CRM, ${a.stats.ruleClassified} by rules, ${a.stats.llmClassified} by Claude, ${((Date.now() - t0) / 1000).toFixed(0)}s`, c);

  console.log(`\n== 5. Evaluation`);
  const { buildView } = await import("../lib/view");
  const { loadState } = await import("../lib/state");
  const { DEFAULT_SETTINGS } = await import("../lib/types");
  // Scored with the brief's default rules, no human corrections
  const v = buildView(a, { ...loadState(), settings: DEFAULT_SETTINGS, corrections: {}, triage: {} });
  const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
  console.log(`  in-app: ours ${pct(v.evaluation.ours)} vs last-sender baseline ${pct(v.evaluation.baseline)} on ${v.evaluation.n} labelled threads`);
  for (const m of v.evaluation.misses) console.log(`   miss: ${m.company} expected ${m.expected}, got ${m.ours}`);
  const SNAKE: Record<string, string> = { "Awaiting reply": "awaiting_reply", Live: "live", "Meeting booked": "meeting_booked", "Not now": "not_now", Referred: "referred", Declined: "declined", "Bounced/OOO": "bounced_ooo" };
  const byKey = new Map(v.items.map((i) => [i.key, i]));
  const predObj: Record<string, { status: string; due_date: string | null; action: string; confidence: number }> = {};
  for (const t of a.threads) { const i = byKey.get(t.key)!; predObj[t.key] = { status: SNAKE[t.status], due_date: i.due, action: i.actionKey, confidence: Math.round(t.confidence * 100) / 100 }; }
  const predFile = TEST ? path.join(ROOT, "cache", "predictions-test.json") : path.join(ROOT, "predictions.json");
  writeFileSync(predFile, JSON.stringify(predObj, null, 1));
  if (!TEST && dir.includes("briefs")) { const dest = path.join(ROOT, "..", "briefs", "predictions.json"); writeFileSync(dest, JSON.stringify(predObj, null, 1)); console.log(`  predictions for ${a.threads.length} threads -> ${predFile} and ${dest}`); }
  let scoreOut = "";
  const score = path.join(dir, "score.py");
  if (existsSync(score)) {
    for (const argv of [[predFile], [predFile, path.join(dir, "labels_dev.json")]]) {
      const r = spawnSync("python3", ["-I", score, ...argv], { encoding: "utf8", timeout: 60000, cwd: dir });
      scoreOut = (r.stdout + r.stderr).trim();
      console.log(`  python3 score.py ${argv.map((x) => path.basename(x)).join(" ")} -> exit ${r.status}\n${scoreOut.split("\n").map((l) => "    " + l).join("\n")}`);
      if (r.status === 0) break;
    }
  } else console.log("  score.py not found; in-app eval only");

  const labelled = a.labels.map((l) => ({ l, t: a.threads.find((x) => x.key === l.key) }));
  const rulesOnly = labelled.filter(({ l, t }) => t?.ruleStatus === l.status).length / (labelled.length || 1);
  const disagree = a.threads.filter((t) => t.ruleStatus && t.ruleStatus !== t.status).length;
  console.log(`  rules only: ${pct(rulesOnly)}; hybrid: ${pct(v.evaluation.ours)}; rules and hybrid disagree on ${disagree} of ${a.threads.length} threads`);
  console.log(`\n== 6. RESULT: ${pct(v.evaluation.ours)} vs ${pct(v.evaluation.baseline)} last-sender baseline (${v.evaluation.n} labelled threads)`);
  for (const f of TEST ? [] : ["DEVPOST", "DEMO"]) {
    const tpl = path.join(ROOT, `${f}.template.md`);
    if (!existsSync(tpl)) continue;
    writeFileSync(path.join(ROOT, `${f}.md`), readFileSync(tpl, "utf8").replace(/ACCURACY_OURS/g, pct(v.evaluation.ours)).replace(/ACCURACY_BASELINE/g, pct(v.evaluation.baseline)).replace(/RULES_ONLY/g, pct(rulesOnly)));
  }
  console.log(`== 7. DEVPOST.md and DEMO.md filled in.`);
  if (!TEST) writeFileSync(path.join(ROOT, "cache", "score.json"), JSON.stringify({ at: new Date().toISOString(), dir, ours: v.evaluation.ours, baseline: v.evaluation.baseline, n: v.evaluation.n, scorePy: scoreOut.slice(-2000) }, null, 1));

  if (!process.argv.includes("--no-warm")) {
    const { draft } = await import("../lib/drafts");
    const { prepPack } = await import("../lib/prep");
    const { pool } = await import("../lib/llm");
    const jobs = v.items.filter((i) => i.draftKind !== "none" || i.status === "Meeting booked" || i.warmRoute);
    console.log(`\n== Warming ${jobs.length} drafts and prep packs`);
    let n = 0;
    await pool(jobs, Number(process.env.KIT_CONCURRENCY || 6), async (i) => {
      const t = a.threads.find((x) => x.key === i.key)!;
      try { if (i.draftKind !== "none") await draft(a, t, i.draftKind, i.owner, i.ownerName); if (i.status === "Meeting booked") await prepPack(a, i.key); if (i.warmRoute) await draft(a, t, "warmintro", i.owner, i.ownerName); } catch (e) { console.log("  warm fail", (e as Error).message.slice(0, 100)); }
      if (++n % 10 === 0) console.log(`  warm ${n}/${jobs.length}`);
    });
    console.log("  done");
  }
})();
