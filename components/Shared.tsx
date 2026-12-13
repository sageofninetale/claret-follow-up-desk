"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type D = any;
export const STATUS_TONE: Record<string, string> = {
  "Awaiting reply": "bg-st-awaiting-tint text-st-awaiting-ink ring-st-awaiting-line",
  Live: "bg-st-live-tint text-st-live-ink ring-st-live-line",
  "Meeting booked": "bg-st-meeting-tint text-st-meeting-ink ring-st-meeting-line",
  "Not now": "bg-st-notnow-tint text-st-notnow-ink ring-st-notnow-line",
  Referred: "bg-st-referred-tint text-st-referred-ink ring-st-referred-line",
  Declined: "bg-st-declined-tint text-st-declined-ink ring-st-declined-line",
  "Bounced/OOO": "bg-st-bounced-tint text-st-bounced-ink ring-st-bounced-line",
};
/* Solid status colour (bars, rules, left borders). Literal class names so Tailwind picks them up. */
export const STATUS_BG: Record<string, string> = {
  "Awaiting reply": "bg-st-awaiting", Live: "bg-st-live", "Meeting booked": "bg-st-meeting", "Not now": "bg-st-notnow", Referred: "bg-st-referred", Declined: "bg-st-declined", "Bounced/OOO": "bg-st-bounced",
};
export const STATUS_BORDER_L: Record<string, string> = {
  "Awaiting reply": "border-l-st-awaiting", Live: "border-l-st-live", "Meeting booked": "border-l-st-meeting", "Not now": "border-l-st-notnow", Referred: "border-l-st-referred", Declined: "border-l-st-declined", "Bounced/OOO": "border-l-st-bounced",
};
export const STATUS_CARD: Record<string, string> = {
  "Awaiting reply": "bg-st-awaiting-tint border-st-awaiting-line border-l-st-awaiting",
  Live: "bg-st-live-tint border-st-live-line border-l-st-live",
  "Meeting booked": "bg-st-meeting-tint border-st-meeting-line border-l-st-meeting",
  "Not now": "bg-st-notnow-tint border-st-notnow-line border-l-st-notnow",
  Referred: "bg-st-referred-tint border-st-referred-line border-l-st-referred",
  Declined: "bg-st-declined-tint border-st-declined-line border-l-st-declined",
  "Bounced/OOO": "bg-st-bounced-tint border-st-bounced-line border-l-st-bounced",
};
export const STATUS_BORDER_T: Record<string, string> = {
  "Awaiting reply": "border-t-st-awaiting", Live: "border-t-st-live", "Meeting booked": "border-t-st-meeting", "Not now": "border-t-st-notnow", Referred: "border-t-st-referred", Declined: "border-t-st-declined", "Bounced/OOO": "border-t-st-bounced",
};
/* Status keeps its small shape too, so meaning never depends on colour alone */
const STATUS_SHAPE: Record<string, string> = {
  "Awaiting reply": "h-2 w-2 rounded-full border-[1.5px] border-st-awaiting-ink",
  Live: "h-2 w-2 bg-st-live-ink",
  "Meeting booked": "h-2 w-2 rounded-full bg-st-meeting-ink",
  "Not now": "relative h-2 w-2 overflow-hidden rounded-full border-[1.5px] border-st-notnow-ink",
  Referred: "h-0 w-0 border-y-[4px] border-l-[7px] border-y-transparent border-l-st-referred-ink",
  Declined: "h-[1.5px] w-2 bg-st-declined-ink",
  "Bounced/OOO": "h-2 w-2 border border-dashed border-st-bounced-ink",
};
export const STATUSES = ["Awaiting reply", "Live", "Meeting booked", "Not now", "Referred", "Declined", "Bounced/OOO"];
export function StatusBadge({ s }: { s: string }) {
  return <span className={`inline-flex h-[22px] items-center gap-1.5 whitespace-nowrap rounded-[2px] px-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] ring-1 ring-inset ${STATUS_TONE[s] ?? ""}`}><span aria-hidden className={`inline-block shrink-0 ${STATUS_SHAPE[s] ?? "h-2 w-2 bg-slate-400"}`}>{s === "Not now" ? <span className="absolute inset-y-0 left-0 w-1/2 bg-st-notnow-ink" /> : null}</span>{s}</span>;
}
export function Pill({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "green" | "red" | "amber" | "claret" | "blue" }) {
  const t = { slate: "bg-paper-2 text-slate-700", green: "bg-ink text-white border-l-[3px] border-l-claret", red: "bg-claret-tint text-claret ring-1 ring-inset ring-claret-line", amber: "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-300", claret: "bg-claret text-white", blue: "bg-white text-ink ring-1 ring-inset ring-ink" }[tone];
  return <span className={`inline-flex h-[22px] items-center whitespace-nowrap rounded-[2px] px-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] ${t}`}>{children}</span>;
}
export function Btn({ children, onClick, kind = "secondary", disabled, className = "", title }: { children: ReactNode; onClick?: () => void; kind?: "primary" | "secondary" | "ghost"; disabled?: boolean; className?: string; title?: string }) {
  const k = { primary: "bg-ink text-white hover:bg-ink-2 disabled:bg-paper-2 disabled:text-[#6F7277]", secondary: "bg-white border border-grey-2 text-ink hover:border-ink hover:bg-paper disabled:text-slate-400 disabled:hover:border-grey-2", ghost: "text-slate-600 hover:bg-paper-2 hover:text-ink" }[kind];
  return <button type="button" title={title} disabled={disabled} onClick={onClick} className={`inline-flex min-h-8 items-center justify-center gap-1.5 rounded-[3px] px-3 py-1 text-[13px] font-semibold transition-colors duration-100 disabled:cursor-not-allowed ${k} ${className}`}>{children}</button>;
}
export const fmt = (s?: string | null) => (s ? new Date(s.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
export function whenLabel(i: { status: string; due: string | null; extracted?: { meetingDate?: string | null } }, today: string): { text: string; sub?: string; late: boolean } {
  const md = i.extracted?.meetingDate;
  if (i.status === "Meeting booked" && md) {
    const w = new Date(md.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
    return { text: `${md.slice(0, 10) < today ? "Met" : "Meeting"} ${w}`, sub: i.due && i.due <= today ? "CRM update due" : undefined, late: false };
  }
  return { text: dueLabel(i.due, today), late: !!i.due && i.due < today };
}
export function dueLabel(due: string | null, today: string) {
  if (!due) return "";
  if (due < today) { const d = Math.round((Date.parse(today) - Date.parse(due)) / 864e5); return `Overdue ${d}d`; }
  if (due === today) return "Due today";
  return `Due ${fmt(due)}`;
}

export function Evidence({ text, onOpen }: { text: string; onOpen?: () => void }) {
  if (!text) return null;
  return (
    <div className="flex items-start gap-2 text-sm">
      <span className="label-mono mt-[3px] shrink-0 text-claret">Evidence</span>
      <span className="min-w-0 text-slate-700"><mark className="ev">&ldquo;{text}&rdquo;</mark>{onOpen && <button onClick={onOpen} className="ml-2 whitespace-nowrap text-xs font-semibold text-ink underline decoration-grey-2 underline-offset-[3px] hover:decoration-ink">open thread</button>}</span>
    </div>
  );
}

const threadCache = new Map<string, D>();
/** Loads one thread from /api/thread on demand, with a small client cache. */
export function useThread(key: string | null): D | null {
  const [t, setT] = useState<D | null>(key ? threadCache.get(key) ?? null : null);
  useEffect(() => {
    if (!key) { setT(null); return; }
    const hit = threadCache.get(key);
    if (hit) { setT(hit); return; }
    let live = true; setT(null);
    fetch(`/api/thread?key=${encodeURIComponent(key)}`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (!j) return; if (threadCache.size > 40) threadCache.delete(threadCache.keys().next().value!); threadCache.set(key, j); if (live) setT(j); });
    return () => { live = false; };
  }, [key]);
  return t;
}

export function ThreadDrawer({ threadKey, item, onClose }: { threadKey: string; item: D; onClose: () => void }) {
  const thread = useThread(threadKey);
  useEffect(() => { const k = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  if (!thread) return null;
  const ev = (item?.evidence ?? "").trim();
  const hl = (body: string) => {
    const flat = body;
    if (!ev) return flat;
    const idx = flat.replace(/\s+/g, " ").indexOf(ev);
    if (idx < 0) return flat;
    const norm = flat.replace(/\s+/g, " ");
    return <>{norm.slice(0, idx)}<mark className="ev">{norm.slice(idx, idx + ev.length)}</mark>{norm.slice(idx + ev.length)}</>;
  };
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/20" onClick={onClose}>
      <aside className="h-full w-full max-w-xl overflow-y-auto border-l border-line bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0"><h3 className="text-base font-semibold">{thread.subject}</h3>
            <p className="text-xs text-slate-500">{item?.company} · matched by {thread.matchMethod}{thread.matchScore ? ` (${thread.matchScore})` : ""} · {item && <StatusBadge s={item.status} />} {item && `confidence ${Math.round(item.confidence * 100)}%`}</p>
            {thread.reasoning && <p className="mt-1 text-xs text-slate-500">Why: {thread.reasoning}</p>}
          </div>
          <Btn kind="ghost" onClick={onClose}>Close</Btn>
        </div>
        <ol className="space-y-3">
          {thread.messages.map((m: D) => (
            <li key={m.id} className={`rounded-[3px] border p-3 text-sm ${m.id === (thread.evidenceMsgId ?? item?.evidenceMsgId) ? "border-claret-line border-l-[3px] !border-l-claret bg-white" : m.outbound ? "border-line-soft bg-paper" : "border-line"}`}>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-800">{m.outbound ? "Us: " : ""}{m.fromName} {m.auto && <Pill tone="amber">{m.auto === "bounce" ? "bounce" : "auto-reply"}</Pill>}</span>
                <span className="num text-[11px]">{new Date(m.date).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })}</span>
              </div>
              <div className="whitespace-pre-wrap text-slate-700">{m.id === (thread.evidenceMsgId ?? item?.evidenceMsgId) ? hl(m.body) : m.body}</div>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

export function useDraft() {
  const [drafts, setDrafts] = useState<Record<string, D>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});
  async function get(key: string, kind: string, slot = key) {
    if (drafts[slot] || loading[slot]) return;
    setLoading((l) => ({ ...l, [slot]: true }));
    try {
      const r = await fetch("/api/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key, kind }) });
      const j = await r.json(); setDrafts((d) => ({ ...d, [slot]: j }));
    } finally { setLoading((l) => ({ ...l, [slot]: false })); }
  }
  const set = (key: string, body: string) => setDrafts((d) => ({ ...d, [key]: { ...d[key], body } }));
  return { drafts, loading, get, set };
}

export function DraftBox({ draft, loading, editing, onEdit, onChange, autoFocusEdit }: { draft: D; loading: boolean; editing?: boolean; onEdit?: (v: boolean) => void; onChange?: (b: string) => void; autoFocusEdit?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [pick, setPick] = useState("A");
  const ta = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (editing && autoFocusEdit) ta.current?.focus(); }, [editing, autoFocusEdit]);
  const opts: D[] = draft?.subjectOptions ?? [];
  const subject = opts.find((o) => o.id === pick)?.subject ?? draft?.subject;
  const choose = (o: D) => { setPick(o.id); fetch("/api/state", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "subject-pick", key: draft.key, option: o.id, style: o.style, subject: o.subject, by: typeof localStorage !== "undefined" ? localStorage.getItem("me") : null }) }).catch(() => {}); };
  if (loading) return <div className="rounded-[3px] border border-dashed border-grey-2 bg-white p-4 text-sm text-slate-500">Writing a draft in your tone from your previous sent emails...</div>;
  if (!draft) return null;
  if (draft.blocked) return <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"><b>No draft: stop list.</b> {draft.reason}.</div>;
  const failed = (draft.checks ?? []).filter((c: D) => !c.ok);
  return (
    <div className={`rounded-xl border bg-white ${failed.length ? "border-amber-300" : "border-slate-200"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
        <span className="min-w-0 truncate text-sm font-medium text-slate-800">{subject}</span>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-slate-400">{draft.source === "llm" ? `Claude, styled on ${draft.styleExamples} of your emails` : "template"}</span>
          {onEdit && <Btn kind="ghost" onClick={() => onEdit(!editing)}>{editing ? "Done" : "Edit"}</Btn>}
          <Btn onClick={() => { navigator.clipboard?.writeText(`${subject}\n\n${draft.body}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</Btn>
        </div>
      </div>
      {opts.length > 1 && <div className="space-y-1 border-b border-slate-100 px-3 py-2 text-[12px]" role="radiogroup" aria-label="Subject line">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500"><span>New thread: pick a subject. Rates are historical on this mailbox, not a prediction.</span>{opts.find((o) => o.hook)?.hook ? <span className="whitespace-nowrap rounded-[2px] bg-paper-2 px-1.5 py-px font-mono text-[10px] text-slate-600 ring-1 ring-inset ring-line" title="The fact both subjects use, from the signal or the thread">Hook: {opts.find((o) => o.hook).hook}</span> : null}</div>
        {opts.map((o) => <label key={o.id} className="flex cursor-pointer flex-wrap items-baseline gap-x-2"><input type="radio" name={`subj-${draft.key}`} checked={pick === o.id} onChange={() => choose(o)} /><span className="font-semibold text-slate-800">{o.id}: {o.subject}</span><span className="text-[11px] text-slate-500">{o.tag}</span></label>)}
      </div>}
      {draft.subjectNote && <div className="border-b border-slate-100 px-3 py-1 text-[11px] text-slate-500">{draft.subjectNote}</div>}
      {draft.checks && <div className={`flex flex-wrap items-center gap-1.5 border-b px-3 py-1.5 text-[11px] ${failed.length ? "border-amber-200 bg-amber-50 text-amber-900" : "border-slate-100 text-emerald-800"}`}>
        {failed.length ? <><b>Check before sending:</b>{failed.map((c: D) => <span key={c.id} className="rounded bg-amber-100 px-1.5 py-0.5">{c.label}: {c.detail}</span>)}</> : <><span className="inline-flex items-center gap-1 rounded-[2px] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink ring-1 ring-ink"><span aria-hidden>&#10003;</span>Checks passed</span><span className="text-slate-500">facts in thread, no commitments, right recipient, contact allowed, under 120 words{draft.regenerated ? " (fixed on second pass)" : ""}</span></>}
        {draft.to && <span className="ml-auto text-slate-500">To: {draft.to}</span>}
      </div>}
      {editing ? <textarea ref={ta} value={draft.body} onChange={(e) => onChange?.(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onEdit?.(false); } e.stopPropagation(); }} className="h-48 w-full resize-y rounded-b-xl p-3 text-sm outline-none" />
        : <pre className="whitespace-pre-wrap p-3 font-sans text-sm text-slate-700">{draft.body}</pre>}
    </div>
  );
}

export function ApproveBanner() {
  return <div className="flex items-center gap-2 rounded-[3px] border border-line bg-white px-3 py-1.5 text-xs font-medium text-slate-700"><span aria-hidden className="text-ink">&#10003;</span> A human approves every send. Nothing leaves this app: drafts are copied into Outlook by the banker.</div>;
}
