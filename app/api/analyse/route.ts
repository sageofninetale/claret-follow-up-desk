import { NextResponse } from "next/server";
import { analyse } from "@/lib/analyse";
import { getAnalysis, invalidate } from "@/lib/server";
import { DEMO_MODE, READ_ONLY } from "@/lib/demo";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
export async function POST(req: Request) {
  // Demo / Vercel: serve the committed analysis, never re-run the pipeline or write cache/analysis.json.
  if (READ_ONLY) { const a = await getAnalysis(); return NextResponse.json({ ok: true, demo: DEMO_MODE, stats: a.stats, backend: a.backend, logs: ["Demo mode: showing the precomputed analysis."] }); }
  const b = await req.json().catch(() => ({}));
  const logs: string[] = [];
  const a = await analyse({ useLLM: b.useLLM !== false, log: (s) => logs.push(s) });
  invalidate();
  return NextResponse.json({ ok: true, stats: a.stats, backend: a.backend, logs: logs.slice(-5) });
}
