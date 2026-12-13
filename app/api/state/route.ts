import { NextResponse } from "next/server";
import { TODAY } from "@/lib/dates";
import { getAnalysis } from "@/lib/server";
import { loadState, saveState } from "@/lib/state";
import { briefing, buildView } from "@/lib/view";
import { DEFAULT_SETTINGS, type Status } from "@/lib/types";
import { DEMO_MODE, READ_ONLY, demoLoadState, demoStateCookie } from "@/lib/demo";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const a = await getAnalysis();
  const st = READ_ONLY ? demoLoadState(req) : loadState();
  const v = buildView(a, st);
  const briefings = Object.fromEntries(a.team.map((m) => [m.email, briefing(m.name, v.todayItems.filter((i) => i.owner === m.email), v.missed.length)]));
  const threads = Object.fromEntries(a.threads.map((t) => [t.key, { subject: t.subject, messages: t.messages.map((m) => ({ id: m.id, from: m.from, fromName: m.fromName, to: m.to, date: m.date, subject: m.subject, body: m.body, outbound: m.outbound, auto: m.auto })), reasoning: t.reasoning, matchMethod: t.matchMethod, matchScore: t.matchScore, signal: t.signal }]));
  return NextResponse.json({ today: TODAY, team: a.team, companies: a.companies, dataSource: a.dataSource, backend: a.backend, generatedAt: a.generatedAt, stats: a.stats, settings: st.settings, defaults: DEFAULT_SETTINGS, audit: st.audit.slice(-50).reverse(), ...v, briefings, threads, demo: DEMO_MODE });
}

export async function POST(req: Request) {
  const b = await req.json();
  const st = READ_ONLY ? demoLoadState(req) : loadState();
  const a = await getAnalysis();
  const at = new Date().toISOString();
  if (b.op === "correct") {
    const t = a.threads.find((x) => x.key === b.key);
    if (b.status === null) delete st.corrections[b.key];
    else st.corrections[b.key] = { status: b.status as Status, at, by: b.by, was: t?.status ?? b.status };
    st.audit.push({ at, by: b.by, key: b.key, what: b.status === null ? "Correction removed" : `Status set to ${b.status} (model said ${t?.status})` });
  } else if (b.op === "triage") {
    if (b.kind === null) delete st.triage[b.key];
    else st.triage[b.key] = { kind: b.kind, until: b.until, to: b.to, note: b.note, at, by: b.by };
    st.audit.push({ at, by: b.by, key: b.key, what: b.kind === "sent" ? "Marked sent (approved by banker)" : b.kind === "snoozed" ? `Snoozed until ${b.until}` : b.kind === "reassigned" ? `Reassigned to ${b.to}` : "Triage undone" });
  } else if (b.op === "settings") {
    st.settings = { ...DEFAULT_SETTINGS, ...(b.settings ?? {}) };
    st.audit.push({ at, by: b.by, what: "Timing rules changed" });
  } else if (b.op === "reset-demo") {
    st.triage = {}; st.corrections = {};
    st.audit.push({ at, what: "Demo reset" });
  }
  // Demo / Vercel: state lives in a per-visitor cookie, not cache/state.json.
  if (READ_ONLY) return NextResponse.json({ ok: true, demo: true }, { headers: { "set-cookie": demoStateCookie(st) } });
  saveState(st);
  return NextResponse.json({ ok: true });
}
