import { NextResponse } from "next/server";
import { draft } from "@/lib/drafts";
import { getAnalysis } from "@/lib/server";
import { loadState } from "@/lib/state";
import { READ_ONLY, demoLoadState } from "@/lib/demo";
import { subjectOptions } from "@/lib/subjects";
const NEW_THREAD = new Set(["intro", "reconnect"]);
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export async function POST(req: Request) {
  const b = await req.json();
  const a = await getAnalysis();
  const t = a.threads.find((x) => x.key === b.key);
  if (!t) return NextResponse.json({ error: "thread not found" }, { status: 404 });
  const st = READ_ONLY ? demoLoadState(req) : loadState();
  const owner = st.triage[t.key]?.kind === "reassigned" ? st.triage[t.key].to! : t.ownerEmail;
  const name = a.team.find((m) => m.email === owner)?.name ?? t.ownerName;
  const out: Record<string, unknown> = { ...(await draft(a, t, b.kind || "followup", owner, name)) };
  if (out.blocked) return NextResponse.json(out);
  const kind = b.kind || "followup";
  out.key = t.key;
  if (NEW_THREAD.has(kind)) {
    // New thread: two subject options from the best historical styles on this mailbox; the banker picks one.
    const sig = a.signals.find((x) => x.id === t.signal?.id) ?? t.signal;
    const opts = subjectOptions(a, t, kind === "intro" ? { referrer: t.contactName, referral: t.extracted.referral?.name } : { signal: sig ? { headline: sig.headline, date: sig.date, type: sig.type } : null });
    if (opts.length) { out.subjectOptions = opts; out.subject = opts[0].subject; }
  } else if (kind !== "warmintro") {
    // Inside an existing thread: keep "Re: original subject" so Outlook threads it.
    out.subject = `Re: ${t.subject.replace(/^((re|fw|fwd):\s*)+/i, "")}`;
    out.subjectNote = "Kept as Re: the original subject, so Outlook keeps it in the same thread.";
  }
  return NextResponse.json(out);
}
