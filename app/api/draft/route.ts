import { NextResponse } from "next/server";
import { draft } from "@/lib/drafts";
import { getAnalysis } from "@/lib/server";
import { loadState } from "@/lib/state";
import { READ_ONLY, demoLoadState } from "@/lib/demo";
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
  return NextResponse.json(await draft(a, t, b.kind || "followup", owner, name));
}
