// Local sentence embeddings (transformers.js + Xenova/all-MiniLM-L6-v2, quantised, about 23 MB).
// Runs on the server in Node. No API key, no cost, works offline once `npm run models:download` has run.
// Use it for matching, duplicate finding and "find similar" over hundreds or thousands of rows.
// Hybrid tip: shortlist with embeddings, then ask Claude only about the uncertain pairs (score 0.7 to 0.9).

import { existsSync } from "node:fs";
import path from "node:path";

export const MODEL_ID = "Xenova/all-MiniLM-L6-v2";
export const MODELS_DIR = process.env.KIT_MODELS_DIR ?? path.join(process.cwd(), "models");
export const MODEL_FILE = path.join(MODELS_DIR, MODEL_ID, "onnx", "model_quantized.onnx");

export type Vector = Float32Array;
/** Which text to embed for a row: a column name, or a function. Strings embed as themselves. */
export interface TextOptions<T> {
  field?: string;
  textFn?: (row: T) => string;
  /** Company names: lowercase, "&" to "and", drop Ltd / Limited / PLC / LLP / Inc / Co. Default false. */
  names?: boolean;
}

type Extractor = (texts: string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ data: Float32Array; dims: number[] }>;

let extractorPromise: Promise<Extractor> | null = null;
let loadMs: number | null = null;
const vecCache = new Map<string, Vector>();
const CACHE_MAX = 10_000; // about 15 MB of vectors

export function modelIsLocal(): boolean {
  return existsSync(MODEL_FILE);
}

export function modelStatus() {
  return { model: MODEL_ID, local: modelIsLocal(), loaded: loadMs !== null, loadMs, cached: vecCache.size };
}

/** Load the model once per server process. Offline if the local copy exists. */
export async function loadModel(opts: { allowDownload?: boolean } = {}): Promise<Extractor> {
  if (!extractorPromise) {
    extractorPromise = (async () => {
      const t0 = Date.now();
      const { pipeline, env } = await import("@huggingface/transformers");
      env.cacheDir = MODELS_DIR;
      env.localModelPath = MODELS_DIR;
      env.allowLocalModels = true;
      const local = modelIsLocal();
      env.allowRemoteModels = !local || !!opts.allowDownload;
      if (!local && !opts.allowDownload) {
        console.warn(`[similarity] model not found in ${MODELS_DIR}; trying to download. Run "npm run models:download" to make it offline.`);
      }
      const extractor = (await pipeline("feature-extraction", MODEL_ID, { dtype: "q8", device: "cpu" })) as unknown as Extractor;
      loadMs = Date.now() - t0;
      return extractor;
    })().catch((e) => {
      extractorPromise = null;
      throw new Error(`Could not load the similarity model (${(e as Error).message}). Run "npm run models:download" with internet once.`);
    });
  }
  return extractorPromise;
}

const clean = (s: string) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, 2000);

/**
 * L2-normalised 384-dim vectors, one per text. Same text twice is embedded once (in-memory cache).
 * Texts go through the model one at a time on purpose: the int8 model quantises activations per
 * call, so padding a batch changes scores by up to 0.03. One at a time keeps every score stable
 * (about 1.7 s per 1,000 short rows on an M-series Mac).
 */
export async function embed(texts: string[]): Promise<Vector[]> {
  const extractor = await loadModel();
  const keys = texts.map(clean);
  for (const k of new Set(keys)) {
    if (vecCache.has(k)) continue;
    const out = await extractor([k], { pooling: "mean", normalize: true });
    if (vecCache.size >= CACHE_MAX) vecCache.delete(vecCache.keys().next().value as string);
    vecCache.set(k, out.data.slice(0, out.dims[out.dims.length - 1]));
  }
  return keys.map((k) => vecCache.get(k)!);
}

/** Cosine similarity. For normalised vectors this is the dot product (-1 to 1, 1 = same meaning). */
export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

const dot = (a: Vector, b: Vector) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
};
const round = (n: number) => Math.round(n * 1000) / 1000;

const LEGAL = /\b(ltd|limited|plc|llp|llc|inc|incorporated|corp|corporation|co|company|gmbh|uk)\b\.?/g;

/** For company names: "BRIGHTWELL STATIONERY LIMITED" and "Brightwell Stationery Ltd." both become "brightwell stationery". */
export function normaliseName(s: string): string {
  const out = s.toLowerCase().replace(/&/g, " and ").replace(/[.,'"()]/g, " ").replace(LEGAL, " ").replace(/\s+/g, " ").trim();
  return out || s.toLowerCase().trim();
}

export function textOf<T>(row: T, opts: TextOptions<T> = {}): string {
  let t: string;
  if (opts.textFn) t = clean(opts.textFn(row));
  else if (typeof row === "string") t = clean(row);
  else if (opts.field && row && typeof row === "object") t = clean(String((row as Record<string, unknown>)[opts.field] ?? ""));
  else t = clean(typeof row === "object" && row ? Object.values(row as object).join(" ") : String(row ?? ""));
  return opts.names && t ? normaliseName(t) : t;
}

// ---------- Duplicates ----------

export interface DuplicateGroup<T> {
  /** Row indices in the input, in input order. */
  indices: number[];
  rows: T[];
  texts: string[];
  /** Highest and lowest linking score inside the group. */
  maxScore: number;
  minScore: number;
  pairs: { a: number; b: number; score: number }[];
}

/** Groups of near-duplicates (pairs at or above threshold, joined transitively). Empty texts are skipped. */
export async function findDuplicates<T>(rows: T[], opts: TextOptions<T> & { threshold?: number } = {}): Promise<DuplicateGroup<T>[]> {
  const threshold = opts.threshold ?? 0.85;
  const texts = rows.map((r) => textOf(r, opts));
  const live = texts.map((t, i) => (t ? i : -1)).filter((i) => i >= 0);
  const vecs = await embed(live.map((i) => texts[i]));
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const pairs: { a: number; b: number; score: number }[] = [];
  for (let x = 0; x < live.length; x++) {
    for (let y = x + 1; y < live.length; y++) {
      const s = dot(vecs[x], vecs[y]);
      if (s >= threshold) {
        const a = live[x];
        const b = live[y];
        pairs.push({ a, b, score: round(s) });
        parent[find(a)] = find(b);
      }
    }
  }
  const groups = new Map<number, DuplicateGroup<T>>();
  for (const p of pairs) {
    const root = find(p.a);
    if (!groups.has(root)) groups.set(root, { indices: [], rows: [], texts: [], maxScore: 0, minScore: 1, pairs: [] });
    const g = groups.get(root)!;
    g.pairs.push(p);
    g.maxScore = Math.max(g.maxScore, p.score);
    g.minScore = Math.min(g.minScore, p.score);
  }
  for (const g of groups.values()) {
    g.indices = [...new Set(g.pairs.flatMap((p) => [p.a, p.b]))].sort((a, b) => a - b);
    g.rows = g.indices.map((i) => rows[i]);
    g.texts = g.indices.map((i) => texts[i]);
  }
  return [...groups.values()].sort((a, b) => b.maxScore - a.maxScore);
}

// ---------- Match two tables ----------

export type MatchStatus = "match" | "review" | "none";

export interface MatchResult<L, R> {
  leftIndex: number;
  left: L;
  leftText: string;
  /** Best candidates on the right, best first (topK). */
  candidates: { rightIndex: number; right: R; rightText: string; score: number }[];
  /** match: best >= threshold. review: best in [reviewFloor, threshold), ask a human or Claude. none: below. */
  status: MatchStatus;
}

export interface MatchOptions<L, R> {
  leftText?: string | ((row: L) => string);
  rightText?: string | ((row: R) => string);
  threshold?: number;
  reviewFloor?: number;
  topK?: number;
  /** Company names: ignore case and legal suffixes. See normaliseName(). */
  names?: boolean;
}

const asOpts = <T>(t: string | ((row: T) => string) | undefined, names?: boolean): TextOptions<T> =>
  typeof t === "function" ? { textFn: t, names } : { field: t, names };

/** Best matches from left to right, with scores, plus the rows on each side that found no match. */
export async function matchTables<L, R>(left: L[], right: R[], opts: MatchOptions<L, R> = {}) {
  const threshold = opts.threshold ?? 0.85;
  const reviewFloor = Math.min(opts.reviewFloor ?? 0.7, threshold);
  const topK = Math.max(1, opts.topK ?? 3);
  const lt = left.map((r) => textOf(r, asOpts(opts.leftText, opts.names)));
  const rt = right.map((r) => textOf(r, asOpts(opts.rightText, opts.names)));
  const [lv, rv] = [await embed(lt), await embed(rt)];
  const matchedRight = new Set<number>();
  const results: MatchResult<L, R>[] = left.map((row, i) => {
    const scored: { j: number; s: number }[] = [];
    if (lt[i]) for (let j = 0; j < right.length; j++) if (rt[j]) scored.push({ j, s: dot(lv[i], rv[j]) });
    scored.sort((a, b) => b.s - a.s);
    const candidates = scored.slice(0, topK).map(({ j, s }) => ({ rightIndex: j, right: right[j], rightText: rt[j], score: round(s) }));
    const best = candidates[0]?.score ?? 0;
    const status: MatchStatus = best >= threshold ? "match" : best >= reviewFloor ? "review" : "none";
    if (status === "match") matchedRight.add(candidates[0].rightIndex);
    return { leftIndex: i, left: row, leftText: lt[i], candidates, status };
  });
  return {
    threshold,
    reviewFloor,
    matches: results,
    unmatchedLeft: results.filter((r) => r.status === "none"),
    unmatchedRight: right.map((row, j) => ({ rightIndex: j, right: row, rightText: rt[j] })).filter((r) => !matchedRight.has(r.rightIndex)),
  };
}

// ---------- Search ----------

/** Rows most similar in meaning to the query, best first. */
export async function search<T>(query: string, rows: T[], topK = 5, opts: TextOptions<T> = {}) {
  const texts = rows.map((r) => textOf(r, opts));
  const [qv, ...vecs] = await embed([query, ...texts]);
  return texts
    .map((text, index) => ({ index, row: rows[index], text, score: text ? round(dot(qv, vecs[index])) : -1 }))
    .filter((r) => r.text)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
