// UAT: walks the Follow-up Desk demo flow, asserts each step and screenshots it into tests/uat/shots/.
// Run: npm run test:uat   (HEADED=1 to watch in a visible Chrome with slowMo 400 ms)
// Env: BASE_URL (default http://localhost:3001), DESK_PATH (auto: /desk if 200, else /), CHROME_PATH.
// Never presses "Play briefing" (it spends ElevenLabs credits). Undoes its own triage and settings changes.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BASE_URL, HEADED, api, detectDeskPath, launch } from "./common.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(DIR, "shots");
mkdirSync(SHOTS, { recursive: true });

const results = [];
let page, n = 0;
function ok(cond, msg) { if (!cond) throw new Error(msg); }

async function step(name, fn) {
  n += 1;
  const id = String(n).padStart(2, "0");
  const t0 = Date.now();
  let status = "PASS", detail = "";
  try { detail = (await fn()) || ""; }
  catch (e) { status = "FAIL"; detail = String(e?.message || e).split("\n")[0]; }
  const shot = `${id}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;
  try { await page.screenshot({ path: path.join(SHOTS, shot) }); } catch {}
  results.push({ step: id, name, status, detail, ms: Date.now() - t0, shot: `shots/${shot}` });
  console.log(`${status === "PASS" ? "PASS" : "FAIL"}  ${id} ${name}${detail ? "  (" + detail + ")" : ""}`);
}

const tab = (name) => page.locator("nav button").filter({ hasText: new RegExp("^" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
async function goTab(name) { await tab(name).first().click(); await page.waitForTimeout(150); }
async function blur() { await page.evaluate(() => (document.activeElement)?.blur?.()); }

const DESK_PATH = await detectDeskPath();
const DESK = BASE_URL + DESK_PATH;
console.log(`UAT against ${DESK}${HEADED ? " (headed)" : ""}`);

// Snapshot server truth so assertions use live numbers and we can undo our changes.
const state0 = await api("/api/state");
const me = state0.team[0]?.email;
const myQueue = state0.todayItems.filter((i) => i.owner === me);
const origSettings = state0.settings;
const triaged = [];

const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
page = await ctx.newPage();
page.setDefaultTimeout(15000);
const consoleErrors = [];
page.on("pageerror", (e) => consoleErrors.push(String(e.message)));

try {
  await step("Load desk", async () => {
    const r = await page.goto(DESK, { waitUntil: "domcontentloaded" });
    ok(r && r.status() === 200, `HTTP ${r?.status()}`);
    await page.getByText("Follow-up Desk", { exact: true }).first().waitFor();
    await page.getByText("Pipeline mix", { exact: false }).first().waitFor(); // Dashboard is the default tab
    await goTab("My actions");
    await page.getByRole("heading", { name: /My actions today/ }).waitFor();
    return `path ${DESK_PATH}, ${myQueue.length} actions for ${me}`;
  });

  await step("Missed-money banner and list", async () => {
    const banner = page.locator("main button").filter({ hasText: "raised after nobody followed up" });
    await banner.waitFor();
    const txt = await banner.innerText();
    ok(txt.includes(`${state0.missed.length} compan`), `banner text: ${txt.slice(0, 80)}`);
    await banner.click();
    const rows = page.locator("main table tbody tr");
    await rows.first().waitFor();
    const c = await rows.count();
    ok(c === state0.missed.length, `rows ${c} vs missed ${state0.missed.length}`);
    await goTab("My actions");
    return `${c} companies listed`;
  });

  await step("My actions cards with evidence quotes", async () => {
    const cards = page.locator("main ul.brand-mark-first > li");
    await cards.first().waitFor();
    const c = await cards.count();
    ok(c === myQueue.length, `cards ${c} vs ${myQueue.length}`);
    const marks = await page.locator("main ul.brand-mark-first > li mark.ev").count();
    ok(marks >= 1, "no evidence quotes");
    const btn = page.getByRole("button", { name: "Play briefing" });
    ok(await btn.isVisible(), "Play briefing button missing");
    const dur = await btn.locator("xpath=following-sibling::span[1]").innerText();
    ok(/^\d+:\d{2}$/.test(dur.trim()), `duration label "${dur}"`);
    return `${c} cards, ${marks} evidence quotes, briefing ${dur.trim()} (not played)`;
  });

  await step("Open thread drawer", async () => {
    await page.locator("main ul.brand-mark-first > li").first().getByRole("button", { name: "open thread" }).click();
    const drawer = page.locator("aside");
    await drawer.waitFor();
    const msgs = await drawer.locator("ol > li").count();
    ok(msgs >= 1, "no messages in drawer");
    const hl = await drawer.locator("mark.ev").count();
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "detached" });
    return `${msgs} messages, ${hl} highlighted evidence`;
  });

  await step("Open draft: checks passed chip and approve banner", async () => {
    const cards = page.locator("main ul.brand-mark-first > li");
    const total = await cards.count();
    let found = -1, notes = [];
    for (let k = 0; k < total && found < 0; k++) {
      const card = cards.nth(k);
      const b = card.getByRole("button", { name: "Draft", exact: true });
      if (!(await b.count())) continue;
      await b.click();
      await card.locator("pre, :text('No draft: stop list'), :text('Check before sending')").first().waitFor({ timeout: 60000 });
      if (await card.getByText("Checks passed").count()) found = k; else notes.push(`card ${k + 1} has no Checks passed chip`);
    }
    ok(found >= 0, "no draft showed Checks passed");
    const card = cards.nth(found);
    ok(await card.getByText("A human approves every send").isVisible(), "approve banner missing in draft");
    await card.scrollIntoViewIfNeeded();
    return `card ${found + 1}${notes.length ? "; " + notes.join("; ") : ""}`;
  });

  await step("Triage mode: T, Enter, S, Down, Esc", async () => {
    await page.evaluate(() => window.scrollTo(0, 0)); await blur();
    await page.keyboard.press("t");
    const counter = page.getByText(/cleared \d+ of \d+ in/);
    await counter.waitFor();
    const read = async () => (await counter.innerText()).match(/cleared (\d+) of (\d+)/).slice(1).map(Number);
    const pos = async () => Number((await page.getByText(/^\d+ \/ \d+$/).first().innerText()).split("/")[0]);
    const [c0, of] = await read();
    ok(c0 === 0 && of === myQueue.length, `start counter ${c0} of ${of}`);
    await page.keyboard.press("Enter"); triaged.push(myQueue[0]?.key);
    await page.waitForFunction(() => /cleared 1 of/.test(document.body.innerText));
    await page.keyboard.press("s");
    await page.getByText("Snooze until:").waitFor();
    await page.keyboard.press("1"); triaged.push(myQueue[1]?.key);
    await page.waitForFunction(() => /cleared 2 of/.test(document.body.innerText));
    const before = await pos();
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(200);
    const after = await pos();
    ok(after === before + 1, `Down did not skip (${before} to ${after})`);
    const [c1] = await read();
    ok(c1 === 2, `counter after actions ${c1}`);
    await page.screenshot({ path: path.join(SHOTS, `${String(n).padStart(2, "0")}-triage-open.png`) });
    await page.keyboard.press("Escape");
    await page.getByText("Morning triage").waitFor({ state: "detached" });
    return `counter 0 to 2 of ${of}; Down moved ${before} to ${after}; Esc closed (S was followed by 1 to complete the snooze)`;
  });

  // Undo our triage so the demo queue is untouched.
  for (const k of triaged.filter(Boolean)) await api("/api/state", { op: "triage", key: k, kind: null, by: "uat" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Pipeline mix", { exact: false }).first().waitFor();
  await goTab("My actions");
  await page.getByRole("heading", { name: /My actions today/ }).waitFor();

  await step("Needs a human look (5 items)", async () => {
    await goTab("Needs a human look");
    const items = page.locator("main li").filter({ hasText: "model guess:" });
    await items.first().waitFor();
    const c = await items.count();
    const badge = (await tab("Needs a human look").innerText()).replace(/\D/g, "");
    ok(c === 5, `items ${c}, expected 5`);
    ok(badge === "5", `tab badge ${badge}`);
    return `${c} items, badge ${badge}`;
  });

  await step("Debt-window badge", async () => {
    await goTab("My actions");
    let who = me;
    if (!(await page.getByText("Debt window open").count())) {
      const m = state0.team.find((t) => state0.todayItems.some((i) => i.owner === t.email && i.debtWindow));
      ok(m, "no banker has a debt-window item");
      who = m.email;
      await page.locator("header select").selectOption(who);
    }
    const pill = page.getByText("Debt window open").first();
    await pill.waitFor();
    await pill.scrollIntoViewIfNeeded();
    const c = await page.getByText("Debt window open").count();
    return `${c} badge(s) for ${who}${who !== me ? " (first banker has none; switched 'I am')" : ""}`;
  });

  await step("Prep pack opens and .ics downloads", async () => {
    await page.locator("header select").selectOption(me);
    await page.evaluate(() => window.scrollTo(0, 0));
    const btns = page.getByRole("button", { name: "Prep pack" });
    const total = await btns.count();
    ok(total > 0, "no Prep pack button");
    for (let k = 0; k < total; k++) {
      await btns.nth(k).click();
      await page.getByText("Meeting prep pack").waitFor({ timeout: 60000 });
      const dl = page.getByRole("button", { name: "Download .ics with prep pack" });
      if (await dl.isEnabled()) {
        const [d] = await Promise.all([page.waitForEvent("download"), dl.click()]);
        const file = path.join(SHOTS, d.suggestedFilename());
        await d.saveAs(file);
        const ics = readFileSync(file, "utf8");
        ok(ics.startsWith("BEGIN:VCALENDAR") && ics.includes("BEGIN:VEVENT") && ics.includes("DTSTART"), "bad .ics content");
        await page.screenshot({ path: path.join(SHOTS, `${String(n).padStart(2, "0")}-prep-pack.png`) });
        await page.keyboard.press("Escape");
        return `${d.suggestedFilename()} (${ics.length} bytes), pack ${k + 1} of ${total}`;
      }
      await page.keyboard.press("Escape");
    }
    throw new Error("every prep pack had no fixed time, .ics disabled");
  });

  await step("Conflicts (19) with handover note", async () => {
    await goTab("Conflicts");
    const items = page.locator("main > ul > li");
    await items.first().waitFor();
    const c = await items.count();
    ok(c === 19, `conflicts ${c}, expected 19`);
    await items.first().getByRole("button", { name: /Draft handover note to/ }).first().click();
    const note = items.first().locator("div.bg-slate-50 span.flex-1");
    await note.waitFor();
    const t = await note.innerText();
    ok(t.length > 20, "handover note empty");
    return `${c} conflicts; note: "${t.slice(0, 60)}..."`;
  });

  await step("Team pipeline", async () => {
    await goTab("Team pipeline");
    const cols = page.locator("main div.grid-cols-7 > div");
    await cols.first().waitFor();
    const nc = await cols.count();
    const cards = await page.locator("main div.grid-cols-7 li").count();
    ok(nc === 7, `${nc} columns`);
    ok(cards === state0.items.length, `cards ${cards} vs items ${state0.items.length}`);
    return `${nc} status columns, ${cards} threads`;
  });

  await step("This week", async () => {
    await goTab("This week");
    await page.getByText("Follow-ups done / due").first().waitFor();
    await page.getByText("Weekly email digest for the team lead").waitFor();
    const rows = await page.locator("main table").last().locator("tbody tr").count();
    ok(rows >= 1, "no per-person rows");
    return `${rows} bankers in the by-person table`;
  });

  await step("Evaluation 100% and baseline", async () => {
    await goTab("Evaluation");
    const ours = page.getByText("This agent").locator("xpath=following-sibling::div[1]");
    const base = page.getByText("Last-sender baseline").locator("xpath=following-sibling::div[1]");
    const o = (await ours.innerText()).trim(), b = (await base.innerText()).trim();
    ok(o === "100%", `agent score ${o}`);
    ok(/^\d+(\.\d)?%$/.test(b), `baseline ${b}`);
    return `agent ${o}, baseline ${b}`;
  });

  await step("Settings: change a rule, recompute, reset", async () => {
    await goTab("Settings");
    const input = page.locator("label").filter({ hasText: "Awaiting reply: follow up after" }).locator("input");
    const v0 = Number(await input.inputValue());
    const fp = (s) => JSON.stringify(s.items.map((i) => [i.key, i.due, i.action]));
    const before = fp(await page.evaluate(() => fetch("/api/state", { cache: "no-store" }).then((r) => r.json())));
    await input.fill(String(v0 + 3));
    const resp = page.waitForResponse((r) => r.url().includes("/api/state") && r.request().method() === "GET");
    await page.getByRole("button", { name: "Save and recompute" }).click();
    await resp;
    await page.getByText("Saved. Actions recomputed.").waitFor();
    const mid = await page.evaluate(() => fetch("/api/state", { cache: "no-store" }).then((r) => r.json()));
    ok(mid.settings.followUpWorkingDays === v0 + 3, "setting not saved");
    const changed = fp(mid) !== before;
    ok(changed, "items did not change after the rule change");
    await page.getByRole("button", { name: "Reset to brief defaults" }).click();
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => fetch("/api/state", { cache: "no-store" }).then((r) => r.json()));
    ok(after.settings.followUpWorkingDays === after.defaults.followUpWorkingDays, "reset did not restore default");
    ok(fp(after) === before || JSON.stringify(origSettings) !== JSON.stringify(after.defaults), "items not back to original after reset");
    return `follow-up days ${v0} to ${v0 + 3}: due dates/actions recomputed; reset to ${after.settings.followUpWorkingDays}`;
  });

  await step("How this runs at Claret: trust stack L1 to L6", async () => {
    await goTab("How this runs at Claret");
    await page.getByText(/Trust stack/).waitFor();
    const missing = [];
    for (const l of ["L1", "L2", "L3", "L4", "L5", "L6"]) if (!(await page.locator("span.font-mono", { hasText: new RegExp("^" + l + "$") }).first().isVisible().catch(() => false))) missing.push(l);
    ok(!missing.length, `missing ${missing.join(", ")}`);
    return "L1 to L6 visible";
  });
} finally {
  // Restore settings if the run changed them and did not reset.
  try { const s = await page.evaluate(() => fetch("/api/state", { cache: "no-store" }).then((r) => r.json())); if (JSON.stringify(s.settings) !== JSON.stringify(origSettings)) await api("/api/state", { op: "settings", settings: origSettings, by: "uat" }); } catch {}
  await browser.close();
}

const pass = results.filter((r) => r.status === "PASS").length;
const out = { at: new Date().toISOString(), url: DESK, pass, fail: results.length - pass, pageErrors: consoleErrors.slice(0, 10), results };
writeFileSync(path.join(DIR, "uat-results.json"), JSON.stringify(out, null, 2));
console.log(`\n${pass}/${results.length} steps passed. Screenshots in tests/uat/shots/. Results in tests/uat/uat-results.json`);
if (consoleErrors.length) console.log("Page errors:", consoleErrors.slice(0, 5));
process.exit(pass === results.length ? 0 : 1);
