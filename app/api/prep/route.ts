import { NextResponse } from "next/server";
import { prepPack } from "@/lib/prep";
import { getAnalysis } from "@/lib/server";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export async function POST(req: Request) {
  const { key } = await req.json();
  const r = await prepPack(await getAnalysis(), key);
  return NextResponse.json(r, { status: "error" in r ? 404 : 200 });
}
