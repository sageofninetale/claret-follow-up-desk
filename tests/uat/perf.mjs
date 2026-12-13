// Perf: page vitals for the landing page and the desk, API latency, and UI interaction timings.
// Run: npm run test:perf   Env: BASE_URL, DESK_PATH, CHROME_PATH, RUNS (page loads per URL, default 3).
// Writes tests/uat/PERF.md and tests/uat/perf-results.json. Never calls /api/tts or /api/analyse.
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE_URL, api, detectDeskPath, launch, median, pct } from "./common.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNS = Number(process.env.RUNS || 3);
const DESK_PATH = await detectDeskPath();
const pages = DESK_PATH === "/" ? [["Desk (/)", "/"]] : [["Landing (/)", "/"], [`Desk (${DESK_PATH})`, DESK_PATH]];
console.log(`Perf against ${BASE_URL}, desk at ${DESK_PATH}`);

const VITALS_INIT = () => {
  window.__v = { lcp: 0, cls: 0 };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.renderTime || e.loadTime || e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
};

const browser = await launch();
const vitals = {};
for (const [label, p] of pages) {
  const runs = [];
  for (let r = 0; r < RUNS; r++) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await ctx.addInitScript(VITALS_INIT);
    const page = await ctx.newPage();
    const resp = await page.goto(BASE_URL + p, { waitUntil: "load", timeout: 60000 });
    if (!resp || resp.status() !== 200) throw new Error(`${p} returned ${resp?.status()}`);
    if (p === DESK_PATH) await page.getByRole("heading", { name: /My actions today/ }).waitFor({ timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(2500); // let LCP and late layout shifts settle
    const m = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const js = performance.getEntriesByType("resource").filter((e) => e.initiatorType === "script" || /\.js(\?|$)/.test(e.name));
      return { ttfb: nav.responseStart - nav.startTime, dcl: nav.domContentLoadedEventEnd - nav.startTime, load: nav.loadEventEnd - nav.startTime, lcp: window.__v.lcp, cls: window.__v.cls, jsKB: js.reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0) / 1024, jsFiles: js.length };
    });
    runs.push(m);
    await ctx.close();
  }
  const agg = {};
  for (const k of Object.keys(runs[0])) agg[k] = median(runs.map((x) => x[k]));
  vitals[label] = { ...agg, runs };
  console.log(label, JSON.stringify(agg));
}

// API latency
const state = await api("/api/state");
const me = state.team[0].email;
const mine = state.todayItems.filter((i) => i.owner === me);
const draftItem = mine.find((i) => i.draftKind !== "none") || state.todayItems.find((i) => i.draftKind !== "none");
const prepItem = mine.find((i) => i.status === "Meeting booked") || state.todayItems.find((i) => i.status === "Meeting booked");
async function time(fn, n = 10) { const out = []; for (let i = 0; i < n; i++) { const t = performance.now(); await fn(); out.push(performance.now() - t); } return out; }
const apiRes = {};
apiRes["/api/state"] = { samples: await time(() => api("/api/state")) };
const warmD = await time(() => api("/api/draft", { key: draftItem.key, kind: draftItem.draftKind }), 1);
apiRes["/api/draft (cached)"] = { samples: await time(() => api("/api/draft", { key: draftItem.key, kind: draftItem.draftKind })), warm: warmD[0], key: draftItem.key };
const warmP = await time(() => api("/api/prep", { key: prepItem.key }), 1);
apiRes["/api/prep (cached)"] = { samples: await time(() => api("/api/prep", { key: prepItem.key })), warm: warmP[0], key: prepItem.key };
for (const v of Object.values(apiRes)) { v.p50 = pct(v.samples, 50); v.p95 = pct(v.samples, 95); }
console.log("API", JSON.stringify(Object.fromEntries(Object.entries(apiRes).map(([k, v]) => [k, { p50: v.p50, p95: v.p95, warm: v.warm }]))));

// Interaction timings on the desk: keydown T until the triage overlay paints; click Draft until the draft body paints.
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(BASE_URL + DESK_PATH, { waitUntil: "load" });
await page.getByRole("heading", { name: /My actions today/ }).waitFor({ timeout: 30000 });
const triage = [];
for (let i = 0; i < 5; i++) {
  const ms = await page.evaluate(() => new Promise((res) => {
    const t0 = performance.now();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "t", bubbles: true }));
    const check = () => (/Morning triage/.test(document.body.innerText) ? requestAnimationFrame(() => res(performance.now() - t0)) : requestAnimationFrame(check));
    check();
  }));
  triage.push(ms);
  await page.getByText("Morning triage").waitFor();
  await page.keyboard.press("Escape");
  await page.getByText("Morning triage").waitFor({ state: "detached" });
  await page.waitForTimeout(300);
}
const draftOpen = [];
for (let i = 0; i < 5; i++) {
  await page.reload({ waitUntil: "load" });
  await page.getByRole("heading", { name: /My actions today/ }).waitFor({ timeout: 30000 });
  const ms = await page.evaluate(() => new Promise((res) => {
    const card = document.querySelector("main ul.brand-mark-first > li");
    const btn = [...card.querySelectorAll("button")].find((b) => b.textContent.trim() === "Draft");
    const t0 = performance.now();
    btn.click();
    const check = () => (card.querySelector("pre") || /stop list|Check before sending/.test(card.innerText) ? requestAnimationFrame(() => res(performance.now() - t0)) : requestAnimationFrame(check));
    check();
  }));
  draftOpen.push(ms);
}
await ctx.close();
await browser.close();
const ui = { "Triage open (T to overlay painted)": { samples: triage }, "Draft panel open (click to draft painted, cached)": { samples: draftOpen } };
for (const v of Object.values(ui)) { v.p50 = pct(v.samples, 50); v.p95 = pct(v.samples, 95); }
console.log("UI", JSON.stringify(Object.fromEntries(Object.entries(ui).map(([k, v]) => [k, { p50: v.p50, p95: v.p95 }]))));

// Report
const f = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : "n/a");
const rows = [];
const budget = (measure, value, limit, unit, fmt) => rows.push([measure, fmt(value) + unit, "under " + fmt(limit) + unit, value < limit ? "PASS" : "FAIL"]);
for (const [label, v] of Object.entries(vitals)) {
  budget(`${label} LCP`, v.lcp / 1000, 2.5, " s", (x) => f(x, 2));
  budget(`${label} CLS`, v.cls, 0.1, "", (x) => f(x, 3));
}
budget("/api/state p95", apiRes["/api/state"].p95, 500, " ms", f);
budget("Cached draft p95", apiRes["/api/draft (cached)"].p95, 300, " ms", f);
budget("Triage open p95", ui["Triage open (T to overlay painted)"].p95, 300, " ms", f);
const allPass = rows.every((r) => r[3] === "PASS");

const md = [
  "# Follow-up Desk: performance",
  "",
  `Run ${new Date().toISOString().replace("T", " ").slice(0, 16)} UTC against \`${BASE_URL}\` (desk at \`${DESK_PATH}\`). Headless Google Chrome, 1440x900, no throttling, cold browser context per load. Page vitals are the median of ${RUNS} loads. API and UI figures are p50/p95 by nearest rank (with 10 samples, p95 is the slowest call).`,
  "",
  "## Budgets",
  "",
  "| Measure | Result | Budget | Pass/fail |",
  "|---|---|---|---|",
  ...rows.map((r) => `| ${r.join(" | ")} |`),
  "",
  `Overall: **${allPass ? "PASS" : "FAIL"}** (${rows.filter((r) => r[3] === "PASS").length} of ${rows.length} within budget).`,
  "",
  "## Page loads (median)",
  "",
  "| Page | TTFB | DOMContentLoaded | Load | LCP | CLS | JS transferred |",
  "|---|---|---|---|---|---|---|",
  ...Object.entries(vitals).map(([l, v]) => `| ${l} | ${f(v.ttfb)} ms | ${f(v.dcl)} ms | ${f(v.load)} ms | ${f(v.lcp)} ms | ${f(v.cls, 3)} | ${f(v.jsKB)} KB (${f(v.jsFiles)} files) |`),
  "",
  "## API latency (10 calls each)",
  "",
  "| Route | p50 | p95 | First (warm-up) call |",
  "|---|---|---|---|",
  ...Object.entries(apiRes).map(([k, v]) => `| \`${k}\` | ${f(v.p50)} ms | ${f(v.p95)} ms | ${v.warm !== undefined ? f(v.warm) + " ms" : "n/a"} |`),
  "",
  `Draft key \`${draftItem.key}\`, prep key \`${prepItem.key}\`. \`/api/tts\` and \`/api/analyse\` are not timed: TTS can spend ElevenLabs credits and analyse re-runs the Claude pipeline.`,
  "",
  "## Interactions (5 runs each)",
  "",
  "| Interaction | p50 | p95 |",
  "|---|---|---|",
  ...Object.entries(ui).map(([k, v]) => `| ${k} | ${f(v.p50)} ms | ${f(v.p95)} ms |`),
  "",
  "## Notes",
  "",
  "- If the target is `next dev`, JS size and first-load timings include dev-mode bundles and on-demand compilation. Run against `next start` or the Vercel URL for production numbers.",
  "- Re-run: `npm run test:perf` (set `BASE_URL` for Vercel, `RUNS` for more page loads).",
  "",
].join("\n");
writeFileSync(path.join(DIR, "PERF.md"), md);
writeFileSync(path.join(DIR, "perf-results.json"), JSON.stringify({ at: new Date().toISOString(), base: BASE_URL, desk: DESK_PATH, vitals, api: apiRes, ui, rows }, null, 2));
console.log("\n" + rows.map((r) => r.join("  |  ")).join("\n"));
console.log(`\nWrote tests/uat/PERF.md (${allPass ? "all within budget" : "some over budget"})`);
process.exit(allPass ? 0 : 1);
