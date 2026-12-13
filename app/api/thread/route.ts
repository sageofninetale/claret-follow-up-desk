import { NextResponse } from "next/server";
import { getAnalysis } from "@/lib/server";
export const dynamic = "force-dynamic";

/** One thread's messages, fetched when the drawer opens (kept out of /api/state). */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get("key") ?? "";
  const t = (await getAnalysis()).threads.find((x) => x.key === key);
  if (!t) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ evidenceMsgId: t.evidenceMsgId, subject: t.subject, messages: t.messages.map((m) => ({ id: m.id, from: m.from, fromName: m.fromName, to: m.to, date: m.date, subject: m.subject, body: m.body, outbound: m.outbound, auto: m.auto })), reasoning: t.reasoning, matchMethod: t.matchMethod, matchScore: t.matchScore, signal: t.signal });
}
