"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApproveBanner, Btn, DraftBox, Evidence, Pill, StatusBadge, fmt, useDraft, whenLabel, type D } from "./Shared";

export async function post(body: D) { await fetch("/api/state", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); }

function addWorking(today: string, n: number) { const d = new Date(today + "T12:00:00Z"); let k = n; while (k > 0) { d.setUTCDate(d.getUTCDate() + 1); const w = d.getUTCDay(); if (w && w !== 6) k--; } return d.toISOString().slice(0, 10); }

export function ItemBadges({ i }: { i: D }) {
  return (<>
    <StatusBadge s={i.status} />
    {i.wakeUp && <Pill tone="claret">Wake-up</Pill>}
    {i.debtWindow && <Pill tone="green">Debt window open</Pill>}
    {i.corrected && <Pill tone="blue">Corrected</Pill>}
  </>);
}

export function ActionCard({ i, today, d, onOpen, onPrep }: { i: D; today: string; d: ReturnType<typeof useDraft>; onOpen: () => void; onPrep: () => void }) {
  const [show, setShow] = useState(false);
  const [edit, setEdit] = useState(false);
  const [warm, setWarm] = useState(false);
  const wk = i.key + ":warm";
  const w = whenLabel(i, today);
  return (
    <li className="rounded-[4px] border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><span className="text-[16px] font-semibold tracking-[-0.006em] text-ink">{i.company}</span><span className="text-[13px] text-slate-500">{i.contact}</span><ItemBadges i={i} /></div>
          <p className="mt-2 text-sm font-semibold text-ink">{i.action}</p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500">{i.reason}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className={`text-right font-mono text-[10.5px] font-medium uppercase tracking-[0.08em] ${w.late ? "text-claret" : "text-slate-600"}`}>{w.late && <span aria-hidden className="mr-1.5 inline-block h-1.5 w-1.5 -translate-y-px bg-claret" />}{w.text}{w.sub && <span className="mt-0.5 block text-amber-800">{w.sub}</span>}</span>
          <div className="flex gap-2">
            {i.status === "Meeting booked" && <Btn onClick={onPrep}>Prep pack</Btn>}
            {i.draftKind !== "none" && <Btn kind="primary" onClick={() => { setShow(!show); d.get(i.key, i.draftKind); }}>{show ? "Hide draft" : "Draft"}</Btn>}
          </div>
        </div>
      </div>
      <div className="mt-3 border-t border-line-soft pt-3"><Evidence text={i.evidence} onOpen={onOpen} /></div>
      {i.status === "Referred" && i.extracted?.referral && (
        <div className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-[3px] border border-line bg-paper px-3 py-1.5 text-sm text-ink">New contact: <b>{i.extracted.referral.name}</b>{i.extracted.referral.role && <span>· {i.extracted.referral.role}</span>}{i.extracted.referral.email && <span className="font-mono text-xs">{i.extracted.referral.email}</span>}</div>
      )}
      {i.suspicious && <div className="mt-2 rounded-[3px] border border-dashed border-claret bg-claret-tint px-3 py-1.5 text-sm text-claret">Suspicious instruction in email, ignored by the classifier: &ldquo;{i.suspicious}&rdquo;</div>}
      {i.warmRoute && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm"><span className="rounded-[3px] border border-line bg-paper px-3 py-1 text-ink">Warm route: ask <b>{i.warmRoute.partner ?? "the partner"}</b> at {i.warmRoute.firm}{i.warmRoute.backsLive ? ` (backs ${i.warmRoute.backsLive} of our live compan${i.warmRoute.backsLive === 1 ? "y" : "ies"})` : ""}</span>
          <Btn onClick={() => { setWarm(!warm); d.get(i.key, "warmintro", wk); }}>{warm ? "Hide" : "Draft intro request"}</Btn></div>
      )}
      {warm && <div className="mt-2"><DraftBox draft={d.drafts[wk]} loading={!!d.loading[wk]} /></div>}
      {show && <div className="mt-3 space-y-2"><ApproveBanner /><DraftBox draft={d.drafts[i.key]} loading={!!d.loading[i.key]} editing={edit} onEdit={setEdit} onChange={(b) => d.set(i.key, b)} /></div>}
    </li>
  );
}

export function FocusMode({ queue, today, team, me, d, onExit, onPrep, paused }: { paused?: boolean; queue: D[]; today: string; team: D[]; me: string; d: ReturnType<typeof useDraft>; onExit: () => void; onPrep: (key: string) => void }) {
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState<Record<string, string>>({});
  const [mode, setMode] = useState<"" | "snooze" | "reassign">("");
  const [edit, setEdit] = useState(false);
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState("");
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const cur = queue[idx];
  useEffect(() => { if (cur && cur.draftKind !== "none") d.get(cur.key, cur.draftKind); const nx = queue[idx + 1]; if (nx && nx.draftKind !== "none") d.get(nx.key, nx.draftKind); }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps
  const others = useMemo(() => team.filter((m: D) => m.email !== (cur?.owner ?? me)), [team, cur, me]);
  const cleared = Object.keys(done).length;
  const flash = (s: string) => { setToast(s); setTimeout(() => setToast(""), 1400); };
  const advance = useCallback(() => { setMode(""); setEdit(false); setIdx((x) => x + 1); }, []);
  const act = useCallback(async (kind: string, extra: D = {}, label = "") => {
    if (!cur) return;
    setDone((x) => ({ ...x, [cur.key]: label || kind }));
    flash(label || kind);
    post({ op: "triage", key: cur.key, kind, by: me, ...extra });
    advance();
  }, [cur, me, advance]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape" && edit) { setEdit(false); return; }
      if (edit || paused) return;
      if (e.key === "Escape") { if (mode) setMode(""); else onExit(); return; }
      if (!cur) return;
      if (mode === "snooze") {
        if (e.key === "1") act("snoozed", { until: addWorking(today, 1) }, "Snoozed to tomorrow");
        if (e.key === "2") act("snoozed", { until: addWorking(today, 5) }, "Snoozed a week");
        return;
      }
      if (mode === "reassign") { const n = Number(e.key); if (n >= 1 && n <= others.length) { const m = others[n - 1]; act("reassigned", { to: m.email, note: handover(cur, m.name) }, `Reassigned to ${m.name.split(" ")[0]}`); } return; }
      if (e.key === "Enter") { e.preventDefault(); act("sent", {}, "Marked sent"); }
      else if (e.key === "s" || e.key === "S") setMode("snooze");
      else if (e.key === "r" || e.key === "R") setMode("reassign");
      else if ((e.key === "e" || e.key === "E") && cur.draftKind !== "none" && d.drafts[cur.key] && !d.drafts[cur.key].blocked) { e.preventDefault(); setEdit(true); }
      else if (e.key === "p" || e.key === "P") { if (cur.status === "Meeting booked") onPrep(cur.key); }
      else if (e.key === "ArrowDown") { e.preventDefault(); flash("Skipped"); advance(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((x) => Math.max(0, x - 1)); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [cur, mode, edit, paused, others, today, act, advance, onExit, onPrep]);

  const secs = Math.floor((now - start) / 1000);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-paper">
      <div className="flex items-center justify-between gap-4 border-b border-line bg-white px-6 py-3">
        <div className="flex items-center gap-3"><span aria-hidden className="h-3 w-3 bg-claret" /><span className="text-[15px] font-semibold text-ink">Morning triage</span><span className="num rounded-[2px] border border-line bg-paper px-2 py-0.5 text-[11px] text-ink">cleared {cleared} of {queue.length} in {clock}</span></div>
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-slate-500"><span><kbd>Enter</kbd> sent</span><span><kbd>S</kbd> snooze</span><span><kbd>R</kbd> reassign</span><span><kbd>E</kbd> edit</span><span><kbd>&darr;</kbd> skip</span><span><kbd>P</kbd> prep</span><Btn kind="ghost" onClick={onExit}>Exit <kbd>Esc</kbd></Btn></div>
      </div>
      <div className="h-1 bg-paper-2"><div className="h-1 bg-claret transition-all" style={{ width: `${(Math.min(idx, queue.length) / Math.max(1, queue.length)) * 100}%` }} /></div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        {cur ? (
          <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-slate-500"><span>{idx + 1} / {queue.length}</span><span>·</span><span className={whenLabel(cur, today).late ? "text-claret" : undefined}>{whenLabel(cur, today).text}{whenLabel(cur, today).sub ? ` · ${whenLabel(cur, today).sub}` : ""}</span><span>·</span><span>Owner {cur.ownerName}</span></div>
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-[28px] font-semibold tracking-[-0.018em] text-ink">{cur.company}</h2><span className="text-slate-500">{cur.contact}</span><ItemBadges i={cur} /></div>
            <div className="brand-mark !mb-6 mr-2 rounded-[4px] bg-white p-5">
              <p className="text-[17px] font-semibold text-ink">{cur.action}</p>
              <p className="mt-1 text-sm text-slate-600">Why it is here: {cur.reason}</p>
              <div className="mt-2"><Evidence text={cur.evidence} /></div>
            </div>
            {mode === "snooze" && <div className="rounded-[3px] border-[1.5px] border-ink bg-white p-3 text-sm">Snooze until: <kbd>1</kbd> tomorrow ({fmt(addWorking(today, 1))}) · <kbd>2</kbd> next week ({fmt(addWorking(today, 5))}) · or pick a date <input type="date" className="ml-1 rounded-[3px] border border-grey-2 px-1 font-mono text-xs" onChange={(e) => e.target.value && act("snoozed", { until: e.target.value }, `Snoozed to ${fmt(e.target.value)}`)} /> · <kbd>Esc</kbd> cancel</div>}
            {mode === "reassign" && <div className="space-y-2 rounded-[3px] border-[1.5px] border-ink bg-white p-3 text-sm"><div>Reassign to: {others.map((m: D, n: number) => <span key={m.email} className="mr-3"><kbd>{n + 1}</kbd> {m.name}</span>)}</div><ul className="space-y-0.5 text-xs text-slate-500">{others.map((m: D, n: number) => <li key={m.email}><kbd>{n + 1}</kbd> note to {m.name.split(" ")[0]}: &ldquo;{handover(cur, m.name)}&rdquo;</li>)}</ul></div>}
            {cur.draftKind !== "none" ? <><ApproveBanner /><DraftBox draft={d.drafts[cur.key]} loading={!!d.loading[cur.key]} editing={edit} onEdit={setEdit} onChange={(b) => d.set(cur.key, b)} autoFocusEdit /></> : <p className="rounded-[3px] border border-dashed border-grey-2 bg-white p-4 text-sm text-slate-500">No email needed: this is a CRM or admin step. Press Enter when done.</p>}
          </div>
        ) : (
          <div className="mx-auto mt-16 max-w-md text-center"><p className="text-4xl font-semibold tracking-[-0.02em] text-ink">Inbox zero for follow-ups</p><p className="mt-2 text-slate-600">Cleared {cleared} of {queue.length} in {clock}. Every action is logged for the audit trail; nothing was sent automatically.</p><Btn kind="primary" className="mt-4" onClick={onExit}>Back to dashboard</Btn></div>
        )}
      </div>
      {toast && <div className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 rounded-[3px] bg-ink px-4 py-2 text-sm font-medium text-white">{toast}</div>}
    </div>
  );
}

export function handover(i: D, toName: string) {
  return `Hi ${toName.split(" ")[0]}, could you take ${i.company}? ${i.contact} is the contact; ${i.reason.charAt(0).toLowerCase() + i.reason.slice(1)}. The thread and a draft are in the shared view.`;
}
