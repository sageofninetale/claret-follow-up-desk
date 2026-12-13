// Demo mode for hosted deploys (Vercel). Read-only: serves the committed cache, never calls the claude CLI
// or ElevenLabs, never writes to disk. Per-visitor state (triage, corrections, snoozes, settings) lives in a
// browser cookie instead of cache/state.json.
// On:  KIT_DEMO_MODE=1, or running on Vercel (VERCEL is set) unless KIT_DEMO_MODE=0.
// Off: KIT_DEMO_MODE=0 (live calls; on Vercel use KIT_BACKEND=anthropic + ANTHROPIC_API_KEY).
import { DEFAULT_SETTINGS } from "./types";
import type { AppState } from "./state";

export const DEMO_MODE = process.env.KIT_DEMO_MODE === "1" || (!!process.env.VERCEL && process.env.KIT_DEMO_MODE !== "0");
/** No disk writes: demo mode, or any Vercel deploy (its filesystem is read-only even with live calls on). */
export const READ_ONLY = DEMO_MODE || !!process.env.VERCEL;

const COOKIE = "claret_demo_state";
const MAX = 3800; // stay under the 4 KB cookie limit

export function demoLoadState(req: Request): AppState {
  let s: Partial<AppState> = {};
  const raw = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
  if (raw) {
    try { s = JSON.parse(Buffer.from(decodeURIComponent(raw.slice(COOKIE.length + 1)), "base64url").toString("utf8")); } catch { s = {}; }
  }
  return { settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) }, corrections: s.corrections ?? {}, triage: s.triage ?? {}, audit: s.audit ?? [] };
}

/** Set-Cookie header value holding the visitor's demo state. Trims the audit trail to fit. */
export function demoStateCookie(st: AppState): string {
  let audit = st.audit.slice(-12);
  let val = "";
  for (;;) {
    val = Buffer.from(JSON.stringify({ ...st, audit }), "utf8").toString("base64url");
    if (val.length <= MAX || !audit.length) break;
    audit = audit.slice(1);
  }
  return `${COOKIE}=${val}; Path=/; Max-Age=604800; SameSite=Lax; HttpOnly${process.env.VERCEL ? "; Secure" : ""}`;
}
