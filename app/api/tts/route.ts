// Optional ElevenLabs voice. Used only if ELEVENLABS_API_KEY is set in .env.local; otherwise the browser speaks.
// Spend cap: 3,000 characters total, logged in cache/elevenlabs-usage.json. Audio cached per script hash.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEMO_MODE, READ_ONLY } from "@/lib/demo";
export const dynamic = "force-dynamic";
const DIR = path.join(process.cwd(), "cache", "tts");
const USAGE = path.join(process.cwd(), "cache", "elevenlabs-usage.json");
const CAP = 3000;
const usage = () => (existsSync(USAGE) ? JSON.parse(readFileSync(USAGE, "utf8")) : { chars: 0, calls: [] as unknown[] });
function seconds(file: string): number {
  try { return Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).trim()) || 0; }
  catch { return readFileSync(file).length / 16000; } // 128 kbps estimate
}
function shorten(text: string) { const s = text.split(/(?<=\.)\s+/); while (s.join(" ").length > text.length * 0.7 && s.length > 3) s.splice(s.length - 2, 1); return s.join(" "); }
async function eleven(text: string, key: string, file: string) {
  const voice = process.env.ELEVENLABS_VOICE_ID || "JBFqnCBsd6RMkjVDRZzb";
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}`, { method: "POST", headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" }, body: JSON.stringify({ text, model_id: "eleven_turbo_v2_5" }) });
  if (!r.ok) return false;
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  const u = usage(); u.chars += text.length; u.calls.push({ at: new Date().toISOString(), chars: text.length }); writeFileSync(USAGE, JSON.stringify(u, null, 1));
  return true;
}
export async function GET() { const u = usage(); return Response.json({ eleven: !DEMO_MODE && !!process.env.ELEVENLABS_API_KEY, charsUsed: u.chars, cap: CAP, demo: DEMO_MODE }); }
export async function POST(req: Request) {
  const { text, person } = await req.json();
  const file = path.join(DIR, `${String(person || "x").replace(/[^a-z0-9]/gi, "_")}-${createHash("sha256").update(String(text)).digest("hex").slice(0, 16)}.mp3`);
  if (existsSync(file)) return new Response(readFileSync(file), { headers: { "content-type": "audio/mpeg", "x-tts": "cache" } });
  // Demo / Vercel: cached mp3s only. Never call ElevenLabs (no credit spend by visitors); 204 = browser speech.
  if (DEMO_MODE || READ_ONLY) return new Response(null, { status: 204, headers: { "x-tts": "demo-browser-speech" } });
  mkdirSync(DIR, { recursive: true });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return new Response(null, { status: 204 });
  if (usage().chars + text.length > CAP) return new Response(null, { status: 204, headers: { "x-tts": "cap-reached" } });
  if (!(await eleven(text, key, file))) return new Response(null, { status: 204, headers: { "x-tts": "error" } });
  let dur = seconds(file);
  if (dur > 45) {
    const t2 = shorten(text);
    if (usage().chars + t2.length <= CAP && (await eleven(t2, key, file))) dur = seconds(file);
  }
  return new Response(readFileSync(file), { headers: { "content-type": "audio/mpeg", "x-tts": "elevenlabs", "x-duration": String(dur) } });
}
