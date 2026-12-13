// LLM runner: claude-cli (default, Claude Code login) with every result cached to disk.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEMO_MODE } from "./demo";

export const CACHE_DIR = path.join(process.cwd(), "cache");
const LLM_CACHE = path.join(CACHE_DIR, "llm");
// Demo mode (Vercel): read-only filesystem, so never create or write cache files there.
try { if (!DEMO_MODE) mkdirSync(LLM_CACHE, { recursive: true }); } catch { /* read-only fs */ }

export function backendInfo() {
  return { backend: process.env.KIT_BACKEND || "claude-cli", model: process.env.KIT_CLI_MODEL || "opus" };
}

function runCli(system: string, user: string, schema: object, model: string): Promise<unknown> {
  const args = ["-p", "--safe-mode", "--output-format", "json", "--tools", "", "--no-session-persistence", "--system-prompt", system, "--json-schema", JSON.stringify(schema), "--model", model];
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k === "ANTHROPIC_API_KEY" || k === "ANTHROPIC_AUTH_TOKEN" || k.startsWith("CLAUDE_CODE") || k === "CLAUDECODE") delete env[k];
  return new Promise((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ process.env.KIT_CLAUDE_BIN || "claude", args, { env, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    const timer = setTimeout(() => { child.kill("SIGTERM"); reject(new Error("claude -p timed out")); }, 150_000);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => { clearTimeout(timer); reject(e); });
    child.on("close", () => {
      clearTimeout(timer);
      try {
        const j = JSON.parse(out);
        if (j.is_error) return reject(new Error(String(j.result).slice(0, 300)));
        if (j.structured_output) return resolve(j.structured_output);
        const m = String(j.result ?? "").match(/\{[\s\S]*\}/);
        return m ? resolve(JSON.parse(m[0])) : reject(new Error("no JSON in reply"));
      } catch (e) { reject(new Error(`bad CLI output: ${(err || out).slice(0, 300)}`)); }
    });
    child.stdin.end(user);
  });
}

/** Live backend for hosted deploys: KIT_BACKEND=anthropic + ANTHROPIC_API_KEY. Structured output via output_config.format. */
async function runAnthropic(system: string, user: string, schema: object): Promise<unknown> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const msg: any = await client.messages.create({ model: process.env.KIT_ANTHROPIC_MODEL || "claude-opus-5-5", max_tokens: 16000, system, messages: [{ role: "user", content: user }], output_config: { format: { type: "json_schema", schema } } } as any);
  if (msg.stop_reason === "refusal") throw new Error("model declined");
  const text = (msg.content as { type: string; text?: string }[]).find((b) => b.type === "text")?.text ?? "";
  return JSON.parse(text);
}

/** Cached structured call. Same prompt + schema + model = disk hit, no network. */
export async function llmJson<T>(opts: { system: string; user: string; schema: object; model?: string; noCache?: boolean }): Promise<T> {
  const model = opts.model || process.env.KIT_CLI_MODEL || "opus";
  const key = createHash("sha256").update(JSON.stringify([model, opts.system, opts.user, opts.schema])).digest("hex").slice(0, 32);
  const file = path.join(LLM_CACHE, key + ".json");
  if (!opts.noCache && existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  // Demo mode: committed cache only. Callers already fall back to templates/heuristics on error.
  if (DEMO_MODE) throw new Error("demo mode: no cached result for this prompt");
  let res: unknown;
  if ((process.env.KIT_BACKEND || "claude-cli") === "anthropic") {
    res = await runAnthropic(opts.system, opts.user, opts.schema);
    try { writeFileSync(file, JSON.stringify(res)); } catch { /* read-only fs (Vercel): skip disk cache */ }
    return res as T;
  }
  try { res = await runCli(opts.system, opts.user, opts.schema, model); }
  catch (e) {
    if (model === "sonnet") throw e;
    console.warn(`[llm] ${model} failed (${(e as Error).message.slice(0, 120)}); retrying with sonnet`);
    res = await runCli(opts.system, opts.user, opts.schema, "sonnet");
  }
  try { writeFileSync(file, JSON.stringify(res)); } catch { /* read-only fs: skip disk cache */ }
  return res as T;
}

export async function pool<T, R>(items: T[], n: number, fn: (t: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); }
  }));
  return out;
}
