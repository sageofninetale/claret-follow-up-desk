// Local, file-backed state: settings, corrections, triage log, audit trail. In production this is a table in their tenant.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CACHE_DIR } from "./llm";
import { DEFAULT_SETTINGS, type Settings, type Status } from "./types";

export interface TriageEntry { kind: "sent" | "snoozed" | "reassigned"; until?: string; to?: string; note?: string; at: string; by?: string }
export interface AppState {
  settings: Settings;
  corrections: Record<string, { status: Status; at: string; by?: string; was: Status }>;
  triage: Record<string, TriageEntry>;
  audit: { at: string; what: string; key?: string; by?: string }[];
}
const FILE = path.join(CACHE_DIR, "state.json");
export function loadState(): AppState {
  const s = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
  return { settings: { ...DEFAULT_SETTINGS, ...(s.settings ?? {}) }, corrections: s.corrections ?? {}, triage: s.triage ?? {}, audit: s.audit ?? [] };
}
export function saveState(s: AppState) { writeFileSync(FILE, JSON.stringify(s, null, 1)); }
