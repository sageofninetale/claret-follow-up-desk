"use client";
import { useEffect, useRef, useState } from "react";
import { post } from "./Actions";
import { Btn, Evidence, Pill, STATUSES, STATUS_BG, STATUS_BORDER_L, STATUS_BORDER_T, StatusBadge, fmt, type D, STATUS_CARD } from "./Shared";

export function Pipeline({ items, team, onOpen }: { items: D[]; team: D[]; onOpen: (k: string) => void }) {
  const [owner, setOwner] = useState("all");
  const list = items.filter((i: D) => owner === "all" || i.owner === owner);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm"><span className="text-slate-500">Owner</span>
        {[{ email: "all", name: "Everyone" }, ...team].map((m: D) => <button key={m.email} onClick={() => setOwner(m.email)} className={`min-h-8 rounded-[3px] px-3 py-1 text-[13px] font-medium ${owner === m.email ? "bg-ink text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-grey-2 hover:ring-ink"}`}>{m.name}</button>)}
      </div>
      {(() => { const total = list.length || 1; return (
        <div className="mb-8 rounded-[4px] bg-white p-5">
          <div className="mb-3 flex items-baseline justify-between gap-3"><span className="text-[14px] font-semibold text-ink">Pipeline mix</span><span className="num font-mono text-[12px] text-slate-500">{list.length} threads</span></div>
          <div className="flex h-4 w-full overflow-hidden rounded-[3px] bg-paper-2" role="img" aria-label={STATUSES.map((s) => `${s} ${list.filter((i: D) => i.status === s).length}`).join(", ")}>
            {STATUSES.map((s) => { const n = list.filter((i: D) => i.status === s).length; return n ? <div key={s} className={`${STATUS_BG[s]} h-full border-r-2 border-white last:border-r-0`} style={{ width: `${(n / total) * 100}%` }} title={`${s}: ${n}`} /> : null; })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
            {STATUSES.map((s) => <span key={s} className="inline-flex items-center gap-1.5 font-mono text-[12px] text-slate-500"><span aria-hidden className={`h-2.5 w-2.5 rounded-[2px] ${STATUS_BG[s]}`} />{s} <span className="num text-ink">{list.filter((i: D) => i.status === s).length}</span></span>)}
          </div>
        </div>); })()}
      <div className="overflow-x-auto pb-1">
      <div className="grid min-w-[1050px] grid-cols-7 gap-3">
        {STATUSES.map((s) => { const col = list.filter((i: D) => i.status === s); const more = col.length - 8; const open = !!expanded[s]; return (
          <div key={s} className="min-w-0">
            <div className={`mb-3 flex items-center justify-between gap-1 border-t-4 pt-2 ${STATUS_BORDER_T[s]}`}><span className="truncate text-[12px] font-semibold text-ink">{s}</span><span className="num rounded-[2px] bg-white px-1.5 font-mono text-[11px] text-slate-500">{col.length}</span></div>
            <ul className="space-y-2">
              {col.map((i: D, n: number) => <li key={i.key} className={n >= 8 && !open ? "hidden" : undefined}><button onClick={() => onOpen(i.key)} title={`${i.ownerName} · last ${fmt(i.lastActivity)}${i.conflictHold ? " · On hold: colleague owns it" : ""}`} className={`w-full rounded-[3px] border border-l-[6px] px-3 py-2.5 text-left shadow-[0_1px_0_rgba(17,18,20,0.04)] transition-shadow hover:shadow-[0_2px_8px_rgba(17,18,20,0.08)] ${STATUS_CARD[s]}`}>
                <div className="truncate text-[14px] font-medium leading-snug text-ink">{i.company}</div>
                {i.contact && <div className="mt-0.5 truncate text-[12px] text-slate-500">{i.contact}</div>}
                <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[12px] text-slate-500"><span aria-label={`Owner ${i.ownerName}`}>{String(i.ownerName).split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase()}</span>{i.due && !i.conflictHold ? <span className="truncate">{fmt(i.due)}</span> : null}</div>
              </button></li>)}
            </ul>
            {more > 0 && <button onClick={() => setExpanded((e) => ({ ...e, [s]: !open }))} className="mt-2 w-full rounded-[3px] px-2 py-1.5 text-left font-mono text-[12px] text-slate-500 hover:text-ink">{open ? "Show less" : `+${more} more`}</button>}
          </div>); })}
      </div>
      </div>
    </div>
  );
}

export function Conflicts({ conflicts, onOpen }: { conflicts: D[]; onOpen: (k: string) => void }) {
  const [shown, setShown] = useState<Record<string, boolean>>({});
  if (!conflicts.length) return <p className="text-sm text-slate-500">No company is being contacted by more than one person.</p>;
  return (
    <ul className="space-y-3">
      {conflicts.map((c: D) => (
        <li key={c.companyId} className="rounded-[4px] border border-line bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="font-semibold">{c.company}</div><div className="text-xs text-slate-500">CRM owner: {c.crmOwner || "none"}</div></div>
            <div className="text-right"><div className="label-mono text-slate-500">Recommended single owner</div><div className="font-semibold text-accent">{c.recommendedOwnerName}</div></div>
          </div>
          <p className="mt-1 text-sm text-slate-600">{c.why}</p>
          <div className="mt-2 flex flex-wrap gap-2">{c.threads.map((t: D) => <button key={t.key} onClick={() => onOpen(t.key)} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-1 text-sm hover:border-accent">{t.ownerName} <StatusBadge s={t.status} /> <span className="text-xs text-slate-500">{fmt(t.last)}</span></button>)}</div>
          {c.handover.map((h: D) => (
            <div key={h.to} className="mt-2">
              <Btn onClick={() => setShown((s) => ({ ...s, [c.companyId + h.to]: !s[c.companyId + h.to] }))}>{shown[c.companyId + h.to] ? "Hide" : "Draft"} handover note to {h.toName}</Btn>
              {shown[c.companyId + h.to] && <div className="mt-2 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><span className="flex-1">{h.note}</span><Btn onClick={() => navigator.clipboard?.writeText(h.note)}>Copy</Btn></div>}
            </div>
          ))}
        </li>
      ))}
    </ul>
  );
}

export function Review({ review: all, me, onOpen, reload }: { review: D[]; me: string; onOpen: (k: string) => void; reload: () => void }) {
  const [more, setMore] = useState(false);
  const review = more ? all : all.slice(0, 10);
  if (!review.length) return <p className="text-sm text-slate-500">Nothing needs a human look. Every thread was classified with confidence above the threshold, or already confirmed.</p>;
  const set = async (key: string, status: string) => { await post({ op: "correct", key, status, by: me }); reload(); };
  return (<div className="space-y-3">
    <p className="text-sm text-slate-600">The classifier was unsure, or an email looked like it was trying to instruct the model. Nothing here is guessed: one click confirms or corrects, and every decision is logged. Most uncertain first{all.length > 10 ? `; showing ${review.length} of ${all.length}` : ""}.</p>
    <ul className="space-y-3">
      {review.map((i: D) => (
        <li key={i.key} className="rounded-[4px] border border-amber-200 border-l-[3px] border-l-amber-700 bg-white p-5">
          <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{i.company}</span><span className="text-sm text-slate-500">{i.contact} · {i.ownerName}</span><span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-amber-800">model guess: {i.modelStatus} at {Math.round(i.confidence * 100)}%</span></div>
          {i.suspicious && <div className="mt-2 rounded-[3px] border border-dashed border-claret bg-claret-tint px-3 py-1.5 text-sm text-claret">Suspicious instruction in email: &ldquo;{i.suspicious}&rdquo;. The classifier ignored it.</div>}
          <div className="mt-2"><Evidence text={i.evidence} onOpen={() => onOpen(i.key)} /></div>
          <div className="mt-3 flex flex-wrap items-center gap-1.5"><Btn kind="primary" onClick={() => set(i.key, i.modelStatus)}>Confirm {i.modelStatus}</Btn><span className="mx-1 text-xs text-slate-400">or correct to</span>
            {STATUSES.filter((s) => s !== i.modelStatus).map((s) => <button key={s} onClick={() => set(i.key, s)} className="min-h-7 rounded-[2px] bg-white px-2 py-1 text-xs font-medium ring-1 ring-inset ring-grey-2 hover:ring-ink">{s}</button>)}</div>
        </li>
      ))}
    </ul>
    {all.length > 10 && <Btn onClick={() => setMore(!more)}>{more ? "Show top 10" : `Show all ${all.length}`}</Btn>}
  </div>);
}

export function Missed({ missed, onOpen }: { missed: D[]; onOpen: (k: string) => void }) {
  if (!missed.length) return <p className="text-sm text-slate-500">No parked company has raised since we last spoke.</p>;
  return (
    <div className="overflow-x-auto rounded-[4px] border border-line bg-white px-5 pb-1"><table className="w-full text-sm"><thead><tr className="label-mono border-b-[1.5px] border-ink text-left text-slate-500"><th className="py-3 pr-3">Company</th><th>Parked (said not now)</th><th>Then raised</th><th>Owner</th><th></th></tr></thead>
      <tbody>{missed.map((m: D) => <tr key={m.key} className="border-t border-line-soft align-top"><td className="py-3 pr-3 font-semibold text-ink">{m.company}</td><td className="py-3 pr-4 text-slate-600">{fmt(m.parkedOn)}: &ldquo;{m.evidence}&rdquo;</td><td className="py-3 pr-4"><span className="num mr-1 text-[12px] font-medium text-claret">{fmt(m.raisedOn)}</span> {m.headline}</td><td className="whitespace-nowrap py-3 pr-4 text-slate-600">{m.owner}</td><td className="py-2 text-right"><Btn onClick={() => onOpen(m.key)}>Thread</Btn></td></tr>)}</tbody>
    </table></div>
  );
}

export function Evaluation({ ev, onOpen, source, subjects }: { ev: D; onOpen: (k: string) => void; source?: string; subjects?: D }) {
  const dataNote = source?.startsWith("fixture") ? "Synthetic fixture with our own answer key: a smoke test, not the real score. The real score comes from Claret's labelled threads." : `Labelled threads from ${source}. Each status is decided by rules or Claude, never edited by hand.`;
  const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;
  const cols = [...STATUSES, "missing"];
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3 [&>*]:mb-2">
        <div className="rounded-[4px] border border-line bg-white p-4"><div className="label-mono text-slate-500">Last-sender baseline</div><div className="text-3xl font-semibold text-slate-500">{pct(ev.baseline)}</div><div className="text-xs text-slate-500">our message last = Awaiting, else Live</div></div>
        <div className="brand-mark mb-2 mr-2 rounded-[4px] bg-white p-4"><div className="label-mono text-claret">This agent</div><div className="text-3xl font-semibold text-accent">{pct(ev.ours)}</div><div className="text-xs text-slate-500">{Math.round(ev.ours * ev.n)} of {ev.n} labelled threads</div></div>
        {ev.withCorrections !== ev.ours ? <div className="rounded-[4px] border border-line bg-white p-4"><div className="label-mono text-slate-500">After human review</div><div className="text-3xl font-semibold text-emerald-700">{pct(ev.withCorrections)}</div><div className="text-xs text-slate-500">with one-click corrections applied</div></div>
        : <div className="rounded-[4px] border border-line bg-white p-4 text-sm text-slate-600"><div className="label-mono text-slate-500">Test set</div>{dataNote}</div>}
      </div>
      <div className="overflow-x-auto rounded-[4px] border border-line bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Confusion table (rows: labelled, columns: ours)</div>
        <table className="text-xs"><thead><tr><th></th>{cols.map((c) => <th key={c} className="px-2 py-1 text-left font-medium text-slate-500">{c}</th>)}</tr></thead>
          <tbody>{STATUSES.map((r) => <tr key={r} className="border-t border-line-soft"><td className="whitespace-nowrap py-1 pr-3 font-medium">{r}</td>{cols.map((c) => { const v = ev.confusion[r]?.[c] ?? 0; return <td key={c} className={`px-2 py-1 text-center ${v ? (c === r ? "bg-emerald-50 font-semibold text-emerald-800" : "bg-rose-50 text-rose-800") : "text-slate-300"}`}>{v}</td>; })}</tr>)}</tbody></table>
      </div>
      <div className="rounded-[4px] border border-line bg-white p-3">
        <div className="mb-2 text-sm font-semibold">Misses ({ev.misses.length})</div>
        <ul className="space-y-2">{ev.misses.map((m: D) => <li key={m.key} className="flex flex-wrap items-center gap-2 text-sm"><span className="font-medium">{m.company}</span> labelled <StatusBadge s={m.expected} /> we said {m.ours ? <StatusBadge s={m.ours} /> : "nothing"} <span className="text-xs text-slate-500">({Math.round(m.confidence * 100)}%)</span><span className="min-w-0 flex-1 truncate text-slate-500">&ldquo;{m.evidence}&rdquo;</span><Btn kind="ghost" onClick={() => onOpen(m.key)}>Open</Btn></li>)}</ul>
      </div>
      {subjects ? <SubjectChart s={subjects} /> : null}
    </div>
  );
}

/** "What subject lines get replies": historical reply rate per subject style on this mailbox. */
export function SubjectChart({ s }: { s: D }) {
  const max = Math.max(...s.groups.map((g: D) => g.replyRate), 0.01);
  const pc = (x: number) => `${Math.round(x * 100)}%`;
  return (
    <div className="rounded-[4px] border border-line bg-white p-4">
      <div className="mb-1 text-sm font-semibold">What subject lines get replies</div>
      <p className="mb-3 text-[12px] text-slate-500">Historical reply rate on this mailbox, by the style of the first email&apos;s subject ({s.threads} threads, overall {pc(s.overallReplyRate)}). Styles overlap.</p>
      <ul className="space-y-2">{s.groups.map((g: D) => (
        <li key={g.style} className="grid grid-cols-[minmax(0,220px)_1fr_150px] items-center gap-3 text-[12.5px]">
          <span className="truncate text-slate-700">{g.label}</span>
          <span className="h-2.5 overflow-hidden rounded-[2px] bg-paper-2"><span className="block h-full rounded-[2px] bg-claret" style={{ width: `${(g.replyRate / max) * 100}%` }} /></span>
          <span className="num text-right font-mono text-[12px] text-ink">{pc(g.replyRate)} <span className="text-slate-500">n={g.n}{g.lowSample ? ", low sample" : ""}</span></span>
        </li>))}
      </ul>
      {s.unused?.length ? <p className="mt-3 text-[12px] text-slate-500">Not used in this mailbox, so no rate: {s.unused.join(", ").toLowerCase()}.</p> : null}
      {s.ab ? <p className="mt-2 text-[12.5px] text-slate-700"><b>A/B check:</b> {s.groups.find((g: D) => g.style === s.ab.a)?.label.toLowerCase()} {pc(s.ab.rateA)} (n={s.ab.nA}) vs {s.groups.find((g: D) => g.style === s.ab.b)?.label.toLowerCase()} {pc(s.ab.rateB)} (n={s.ab.nB}). {s.ab.note}</p> : null}
      <p className="mt-2 text-[12px] text-slate-500">New-thread drafts offer two subjects (A and B) from the top styles; each pick is logged so a live A/B test can learn from real replies.</p>
    </div>
  );
}

const LABELS: Record<string, string> = {
  followUpWorkingDays: "Awaiting reply: follow up after (working days)", maxTouches: "Awaiting reply: maximum touches", liveReplyWorkingDays: "Live: owner replies within (working days)",
  meetingCrmUpdateWorkingDays: "Meeting booked: update CRM within (working days)", notNowDefaultDays: "Not now: default revisit when no date given (days)", referredStartWorkingDays: "Referred: start new thread within (working days)",
  declineSuppressMonths: "Declined: suppress for (months)", oooRetryWorkingDaysAfterReturn: "OOO: retry after return date (working days)", bounceFixWorkingDays: "Bounced: fix address within (working days)",
  stalledDays: "Stalled: no reply for (days) before a signal can wake it", signalWindowDays: "Signal wake-up window (days)", reviewConfidenceThreshold: "Needs a human look below confidence (0 to 1)",
};
export function Settings({ settings, defaults, reload, me }: { settings: D; defaults: D; reload: () => void; me: string }) {
  const [s, setS] = useState(settings);
  const [saved, setSaved] = useState(false);
  useEffect(() => setS(settings), [settings]);
  const save = async (v: D) => { await post({ op: "settings", settings: v, by: me }); setSaved(true); setTimeout(() => setSaved(false), 1500); reload(); };
  return (
    <div className="max-w-3xl space-y-3">
      <p className="text-sm text-slate-600">Every timing rule is editable. Working days skip weekends and UK bank holidays. Saving recomputes every next action and due date instantly.</p>
      <div className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-[4px] border border-line bg-white p-4">
        {Object.keys(LABELS).map((k) => <label key={k} className="flex items-center justify-between gap-3 text-sm"><span className="text-slate-700">{LABELS[k]}</span><input type="number" step={k === "reviewConfidenceThreshold" ? 0.05 : 1} value={s[k]} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} className="w-20 rounded-md border border-slate-300 px-2 py-1 text-right" /></label>)}
      </div>
      <div className="flex gap-2"><Btn kind="primary" onClick={() => save(s)}>Save and recompute</Btn><Btn onClick={() => save(defaults)}>Reset to brief defaults</Btn>{saved && <span className="self-center text-sm text-emerald-700">Saved. Actions recomputed.</span>}</div>
    </div>
  );
}

const STACK = [
  ["L6", "Human in the loop", "Nothing is sent or written to the CRM automatically. Bankers approve every send and every stage suggestion; corrections go to the audit log."],
  ["L5", "Verifier", "Every draft and prep pack is checked; a failure is regenerated once with the reasons, otherwise shown amber, never as ready."],
  ["L4", "Provenance", "Every status, action and draft fact links to a message id, CRM record or signal id. Unsupported facts are flagged."],
  ["L3", "Deterministic rule gates", "Code decides bounces, OOO, calendar invites, our-message-last, working-day dates, 3 touches, 12-month suppression, conflicts, debt window, missed money."],
  ["L2", "Bounded outputs", "Status is one of 7, confidence clamped 0 to 1, dates valid and not in the past, evidence must be a verbatim substring of the email."],
  ["L1", "Schema gates", "Every model output is validated against a JSON schema; an invalid shape falls back to rules and the human-look queue."],
];
const GUARDS = [
  "Read-only mailbox: Graph Mail.Read only, no send permission.",
  "A human approves every send; the app never emails anyone.",
  "Evidence quote: every status shows the exact sentence, verified verbatim.",
  "Low-confidence queue: unsure threads are not guessed; one click confirms or corrects.",
  "Draft checker: no invented facts, no terms or promises, right recipient, under 120 words.",
  "Injection guard: email text is wrapped as data; instructions inside emails are flagged and ignored.",
  "Touch and suppression limits: max 3 touches, declined suppressed 12 months, bounced and opted-out never drafted.",
  "Spend caps: Opus with Sonnet fallback, every result cached; ElevenLabs capped at 3,000 characters.",
  "Audit log: every status change, correction, snooze, reassignment and approval.",
  "Evals: labelled threads scored against the last-sender baseline, plus an offline pack in npm test.",
];
export function TrustStack() {
  return (
    <div className="rounded-[4px] border border-line bg-white p-3">
      <div className="mb-2 text-sm font-semibold">Trust stack (runs on every thread and draft, cheapest at the bottom)</div>
      <div className="space-y-1">{STACK.map(([l, h, t], n) => <div key={l} className="flex items-start gap-3 rounded-lg px-3 py-1.5 text-sm" style={{ background: `rgba(17,18,20,${0.025 + (5 - n) * 0.018})` }}><span className="w-7 shrink-0 font-mono text-xs font-bold text-accent">{l}</span><span className="w-44 shrink-0 font-semibold text-slate-900">{h}</span><span className="text-slate-600">{t}</span></div>)}</div>
      <div className="mt-3 text-sm font-semibold">Guardrails</div>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-slate-600">{GUARDS.map((g) => <li key={g}>{g}</li>)}</ul>
    </div>
  );
}

export function Production({ audit }: { audit: D[] }) {
  const rows = [
    ["Read mail", "Microsoft Graph, read-only Mail.Read (application permission) via an Entra ID app registration scoped to the outreach mailboxes with an application access policy."],
    ["Schedule", "A scheduled job runs at 07:00 each working day: pulls new messages, reclassifies changed threads only, refreshes signals, writes the morning actions."],
    ["CRM write-back", "Stage changes, new contacts and suppressions go to the CRM API as suggested updates. A person approves each one; nothing is written silently."],
    ["Sending", "The agent never sends. Drafts are copied into Outlook (or saved as Outlook drafts via Mail.ReadWrite later, if Claret wants). A human approves every send."],
    ["Data residency", "Runs inside Claret's Azure tenant in UK South / EU West. Model calls go through Claude on a UK/EU region endpoint; no mail is stored outside the tenant."],
    ["Audit log", "Every status change, correction, snooze, reassignment and approval is logged with who and when (see below)."],
    ["Accuracy monitoring", "Banker corrections are the ground truth. Weekly: accuracy per status from the correction log, misses reviewed, rules and prompt adjusted, re-scored on the labelled set before release."],
  ];
  return (
    <div className="grid grid-cols-5 gap-4">
      <div className="col-span-3 space-y-2"><TrustStack />{rows.map(([h, t]) => <div key={h} className="rounded-[4px] border border-line bg-white p-3"><div className="text-sm font-semibold text-slate-900">{h}</div><div className="text-sm text-slate-600">{t}</div></div>)}</div>
      <div className="col-span-2 rounded-[4px] border border-line bg-white p-3"><div className="mb-2 text-sm font-semibold">Audit log (this session)</div>
        {audit.length ? <ul className="max-h-[60vh] space-y-1 overflow-y-auto text-xs">{audit.map((a: D, n: number) => <li key={n} className="border-b border-slate-100 pb-1"><span className="text-slate-400">{new Date(a.at).toLocaleTimeString("en-GB")}</span> {a.by ? <b>{a.by.split("@")[0]}</b> : null} {a.what}</li>)}</ul> : <p className="text-xs text-slate-500">No changes yet.</p>}
      </div>
    </div>
  );
}

function toIcs(p: D) {
  const start = p.startLocal as string;
  const dt = (s: string) => s.replace(/[-:]/g, "").slice(0, 13) + "00";
  const endD = new Date(start + ":00Z"); endD.setUTCMinutes(endD.getUTCMinutes() + (p.durationMinutes || 45));
  const end = endD.toISOString().slice(0, 16);
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const fold = (l: string) => { const out: string[] = []; let r = l; while (r.length > 75) { out.push(r.slice(0, 75)); r = " " + r.slice(75); } out.push(r); return out.join("\r\n"); };
  const desc = `PREP PACK: ${p.company.name}\nStage: ${p.company.stage ?? ""} ${p.company.sector ?? ""}\n\nStory so far: ${p.storySoFar}\n\nWhat's new:\n${(p.signals ?? []).map((s: D) => `- ${s.date} ${s.headline}`).join("\n") || "- none"}\n\nQuestions:\n${p.questions.map((q: string) => "- " + q).join("\n")}`;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FollowUpDesk//EN", "BEGIN:VEVENT", `UID:${Date.now()}@followupdesk`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART;TZID=${p.timezone || "Europe/London"}:${dt(start)}`, `DTEND;TZID=${p.timezone || "Europe/London"}:${dt(end)}`,
    `SUMMARY:${esc(`${p.company.name} x Ashbrook: venture debt intro`)}`, p.callLink ? `LOCATION:${esc(p.callLink)}` : p.location ? `LOCATION:${esc(p.location)}` : "", `DESCRIPTION:${esc(desc)}`,
    ...(p.attendees ?? []).filter((a: D) => a.email).map((a: D) => `ATTENDEE;CN=${esc(a.name)}:mailto:${a.email}`), "END:VEVENT", "END:VCALENDAR"].filter(Boolean).map(fold).join("\r\n");
}

export function PrepPack({ k, onClose, onOpen }: { k: string; onClose: () => void; onOpen: () => void }) {
  const [p, setP] = useState<D>(null);
  const [crm, setCrm] = useState(false);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === "Escape" && onClose(); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onClose]);
  useEffect(() => { fetch("/api/prep", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: k }) }).then((r) => r.json()).then(setP); }, [k]);
  const dl = () => { const b = new Blob([toIcs(p)], { type: "text/calendar" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${p.company.name.replace(/\W+/g, "-")}-meeting.ics`; a.click(); };
  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-ink/20 p-6" onClick={onClose}>
      <div className="w-full max-w-3xl rounded-[4px] border border-line bg-white p-7 shadow-[0_16px_48px_rgb(17_18_20/0.16)]" onClick={(e) => e.stopPropagation()}>
        {!p ? <p className="text-sm text-slate-500">Building the prep pack from the thread, CRM and signals...</p> : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3"><div><div className="label-mono text-slate-500">Meeting prep pack</div><h3 className="text-xl font-semibold">{p.company.name}</h3><p className="text-sm text-slate-500">{[p.company.stage, p.company.sector].filter(Boolean).join(" · ")} · owner {p.owner}</p></div><Btn kind="ghost" onClick={onClose}>Close</Btn></div>
            <div className={`rounded-xl border p-3 ${p.needsTimeConfirmation || !p.timezoneClear ? "border-amber-300 bg-amber-50" : "border-sky-200 bg-sky-50"}`}>
              <div className="text-sm font-semibold">Confirm the meeting</div>
              <div className="mt-1 grid grid-cols-2 gap-1 text-sm"><span>When: <b>{p.startLocal ? new Date(p.startLocal + ":00Z").toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "not fixed yet"}</b> {p.timezone}</span><span>Attendees: {(p.attendees ?? []).map((a: D) => a.name).join(", ")}</span><span>{p.callLink ? <>Link: {p.callLink}</> : <>Where: {p.location ?? "not stated"}</>}</span><span>Duration: {p.durationMinutes} min</span></div>
              {!p.timezoneClear && <p className="mt-1 text-xs font-medium text-amber-900">Time zone not stated in the email: confirm before sending the invite.</p>}
              {p.needsTimeConfirmation && <p className="mt-1 text-xs font-medium text-amber-900">No exact time agreed yet: the reply draft offers two slots instead.</p>}
              <div className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" disabled={!p.startLocal} onClick={dl}>Download .ics with prep pack</Btn><Btn onClick={() => setCrm(true)} disabled={crm}>{crm ? "CRM suggestion queued" : "Queue CRM stage: Meeting booked"}</Btn></div>
              {crm && <p className="mt-1 text-xs text-slate-600">Suggested update: stage {p.company.stage || "Contacted"} &rarr; Meeting booked. Waits for a person to approve in the CRM.</p>}
            </div>
            <div><div className="text-sm font-semibold">Story so far</div><p className="text-sm text-slate-700">{p.storySoFar}</p>
              <ul className="mt-1 space-y-0.5 text-xs">{p.emails.map((e: D) => <li key={e.id}><button onClick={onOpen} className="text-accent underline-offset-2 hover:underline">{fmt(e.date)} {e.outbound ? "us" : e.fromName}</button>: <span className="text-slate-500">{e.preview}</span></li>)}</ul></div>
            <div><div className="text-sm font-semibold">What is new</div>{p.signals.length ? <ul className="text-sm">{p.signals.map((s: D) => <li key={s.id}><Pill tone="green">{fmt(s.date)}</Pill> {s.headline}</li>)}</ul> : <p className="text-sm text-slate-500">No funding or news signals.</p>}</div>
            <div><div className="text-sm font-semibold">Suggested questions</div><ol className="list-decimal pl-5 text-sm text-slate-700">{p.questions.map((q: string) => <li key={q}>{q}</li>)}</ol></div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Voice briefing. One function (speak) so a teammate's voice agent can replace it. ElevenLabs if configured, else browser speech. */
export async function speak(text: string, person: string, onWord: (i: number) => void, onEnd: () => void, onDuration?: (s: number) => void): Promise<() => void> {
  try {
    const r = await fetch("/api/tts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, person }) });
    if (r.status === 200) {
      const audio = new Audio(URL.createObjectURL(await r.blob()));
      const words = text.split(/\s+/).length;
      audio.onloadedmetadata = () => isFinite(audio.duration) && onDuration?.(audio.duration);
      audio.ontimeupdate = () => audio.duration && onWord(Math.floor((audio.currentTime / audio.duration) * words));
      audio.onended = onEnd; audio.play();
      return () => { audio.pause(); onEnd(); };
    }
  } catch { /* fall back */ }
  const u = new SpeechSynthesisUtterance(text); u.lang = "en-GB"; u.rate = 1.02;
  const v = speechSynthesis.getVoices().find((x) => x.lang === "en-GB"); if (v) u.voice = v;
  const starts: number[] = []; text.split(/(\s+)/).reduce((pos, tok) => { if (tok.trim()) starts.push(pos); return pos + tok.length; }, 0);
  u.onboundary = (e) => { const i = starts.findIndex((s, n) => e.charIndex >= s && (n === starts.length - 1 || e.charIndex < starts[n + 1])); if (i >= 0) onWord(i); };
  u.onend = onEnd; speechSynthesis.cancel(); speechSynthesis.speak(u);
  return () => { speechSynthesis.cancel(); onEnd(); };
}

export function Briefing({ text, person }: { text: string; person: string }) {
  const [playing, setPlaying] = useState(false);
  const [dur, setDur] = useState<number | null>(null);
  useEffect(() => setDur(null), [text]);
  const est = dur ?? text.split(/\s+/).length / 2.6;
  const mmss = `${Math.floor(est / 60)}:${String(Math.round(est % 60)).padStart(2, "0")}`;
  const [w, setW] = useState(-1);
  const stop = useRef<null | (() => void)>(null);
  const words = text.split(/\s+/);
  useEffect(() => () => stop.current?.(), []);
  return (
    <div className="overflow-hidden rounded-[4px] border border-claret bg-white">
      <div className="bg-claret px-4 py-4 text-white">
        <div className="label-mono text-white/70">Morning briefing · voice</div>
        <div className="mt-1 text-[17px] font-semibold leading-snug">Your morning in {mmss}</div>
        <div className="mt-3 flex items-center gap-3">
          <button aria-label={playing ? "Stop" : "Play briefing"} onClick={async () => { if (playing) { stop.current?.(); setPlaying(false); return; } setPlaying(true); setW(0); stop.current = await speak(text, person, setW, () => { setPlaying(false); setW(-1); }, setDur); }} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-claret shadow-sm transition hover:bg-white/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
            <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-claret text-[11px] text-white">{playing ? "■" : "▶"}</span>{playing ? "Stop" : "Play briefing"}
          </button>
          <div aria-hidden className="flex h-6 flex-1 items-end gap-[3px]">{Array.from({ length: 28 }, (_, i) => <span key={i} className={`w-[3px] rounded-full bg-white/80 ${playing ? "animate-pulse" : "opacity-50"}`} style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 7) * 90}ms` }} />)}</div>
          <span className="num text-xs text-white/80">{mmss}</span>
        </div>
      </div>
      <p className="p-4 text-[14px] leading-relaxed text-slate-700">{words.map((x, i) => <span key={i} className={i === w ? "rounded bg-claret px-0.5 text-white" : i < w ? "text-slate-900" : ""}>{x} </span>)}</p>
    </div>
  );
}

export function ThisWeek({ w, onOpen }: { w: D; onOpen: (k: string) => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid grid-cols-5 gap-4">
      <div className="col-span-3 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-[4px] border border-line bg-white p-3"><div className="label-mono text-slate-500">Follow-ups done / due</div><div className="text-2xl font-semibold">{w.followUps.done} / {w.followUps.due}</div></div>
          <div className="rounded-[4px] border border-line bg-white p-3"><div className="label-mono text-slate-500">Meetings booked this week</div><div className="text-2xl font-semibold text-st-meeting-ink">{w.meetingsThisWeek.length}</div></div>
          <div className="rounded-[4px] border border-line bg-white p-3"><div className="label-mono text-slate-500">Revived by funding signals</div><div className="text-2xl font-semibold text-emerald-700">{w.revived.length}</div></div>
        </div>
        <div className="rounded-[4px] border border-line bg-white p-3"><div className="mb-2 text-sm font-semibold">Threads by status: this week vs last (by last activity)</div>
          <table className="w-full text-sm"><thead><tr className="label-mono text-left text-slate-500"><th className="py-1">Status</th><th>This week</th><th>Last week</th><th></th></tr></thead>
            <tbody>{w.byStatusWeek.map((r: D) => <tr key={r.status} className="border-t border-line-soft"><td className="py-1"><StatusBadge s={r.status} /></td><td className="font-medium">{r.thisWeek}</td><td className="text-slate-500">{r.lastWeek}</td><td className="w-1/3"><div className="h-2 rounded bg-slate-100"><div className={`h-2 rounded ${STATUS_BG[r.status] ?? "bg-accent"}`} style={{ width: `${Math.min(100, r.thisWeek * 12)}%` }} /></div></td></tr>)}</tbody></table></div>
        <div className="rounded-[4px] border border-line bg-white p-3"><div className="mb-2 text-sm font-semibold">By person</div>
          <table className="w-full text-sm"><thead><tr className="label-mono text-left text-slate-500"><th className="py-1">Banker</th><th>Threads</th><th>Reply rate</th><th>Follow-ups done / due</th><th>Meetings</th></tr></thead>
            <tbody>{w.perPerson.map((p: D) => <tr key={p.email} className="border-t border-line-soft"><td className="py-1 font-medium">{p.name}</td><td>{p.threads}</td><td>{Math.round(p.replyRate * 100)}%</td><td>{p.followUpsDone} / {p.followUpsDue}</td><td>{p.meetings}</td></tr>)}</tbody></table></div>
        {w.revived.length > 0 && <div className="rounded-[4px] border border-line bg-white p-3"><div className="mb-1 text-sm font-semibold">Revived by funding signals</div><ul className="text-sm">{w.revived.map((r: D) => <li key={r.key}><button className="font-medium text-accent hover:underline" onClick={() => onOpen(r.key)}>{r.company}</button> <span className="text-slate-500">{r.reason}</span></li>)}</ul></div>}
      </div>
      <div className="col-span-2 rounded-[4px] border border-line bg-white p-3">
        <div className="mb-2 flex items-center justify-between"><div className="text-sm font-semibold">Weekly email digest for the team lead</div><Btn onClick={() => { navigator.clipboard?.writeText(w.digest); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</Btn></div>
        <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700">{w.digest}</pre>
      </div>
    </div>
  );
}
