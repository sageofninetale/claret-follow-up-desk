// Shared helpers for the UAT and perf scripts. Drives the installed Google Chrome through playwright-core.
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";

export const BASE_URL = (process.env.BASE_URL || "http://localhost:3001").replace(/\/$/, "");
export const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const HEADED = process.env.HEADED === "1";

/** DESK_PATH env wins. Otherwise use /desk if it answers 200, else /. */
export async function detectDeskPath() {
  if (process.env.DESK_PATH) return process.env.DESK_PATH;
  try { const r = await fetch(BASE_URL + "/desk", { redirect: "manual" }); if (r.status === 200) return "/desk"; } catch {}
  return "/";
}

export async function launch(opts = {}) {
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}. Set CHROME_PATH.`);
  return chromium.launch({ executablePath: CHROME, headless: !HEADED, slowMo: HEADED ? Number(process.env.SLOWMO || 400) : 0, ...opts });
}

export async function api(path, body) {
  const r = await fetch(BASE_URL + path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path} returned ${r.status}`);
  return r.json();
}

export function pct(arr, p) { const s = [...arr].sort((a, b) => a - b); if (!s.length) return NaN; return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; }
export const median = (arr) => pct(arr, 50);
