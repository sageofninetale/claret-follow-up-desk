"use client";
import { useMemo } from "react";
import { isWorkingDay } from "@/lib/dates";
import { STATUS_BG, STATUSES, StatusBadge, fmt, type D } from "./Shared";

// Dashboard tab: one calm overview of the whole desk. Uses only /api/state.
const day = (s: string) => new Date(s.slice(0, 10) + "T12:00:00Z");
const plusDays = (s: string, n: number) => { const d = day(s); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

function Tile({ label, value, sub, tone, onClick }: { label: string; value: number | string; sub?: string; tone: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group rounded-[4px] border border-line bg-white p-4 text-left transition-colors hover:border-ink">
      <div className="flex items-center gap-2"><span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${tone}`} /><span className="label-mono truncate text-slate-500">{label}</span></div>
      <div className="num mt-2 font-mono text-[32px] font-semibold leading-none text-ink">{value}</div>
      {sub ? <div className="mt-1.5 text-[11.5px] text-slate-500 group-hover:text-ink">{sub}</div> : null}
    </button>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return <section className={`rounded-[4px] border border-line bg-white p-5 ${className}`}><div className="label-mono mb-3 border-b-[1.5px] border-ink pb-2 text-slate-600">{title}</div>{children}</section>;
}

export default function Overview({ data, me, onTab, onOpen }: { data: D; me?: string; onTab: (t: string) => void; onOpen: (k: string) => void }) {
  const today: string = data.today;
  const v = useMemo(() => {
    const items: D[] = data.items;
    const todayItems: D[] = data.todayItems;
    const overdue = todayItems.filter((i) => i.due && i.due < today);
    const dueToday = todayItems.filter((i) => i.due === today);
    const byOwner = data.team.map((m: D) => {
      const mine = items.filter((i) => i.owner === m.email);
      const counts = Object.fromEntries(STATUSES.map((s) => [s, mine.filter((i) => i.status === s).length]));
      return { email: m.email, name: m.name, total: mine.length, counts, overdue: overdue.filter((i) => i.owner === m.email).length };
    }).sort((a: D, b: D) => b.total - a.total);
    const week: { d: string; n: number; meetings: number }[] = [];
    for (let d = plusDays(today, 1); week.length < 5; d = plusDays(d, 1)) if (isWorkingDay(day(d))) {
      const l = items.filter((i) => i.status !== "Declined" && ((i.status === "Meeting booked" ? (i.meetingAt?.start ?? i.extracted?.meetingDate ?? i.due) : i.due) ?? "").slice(0, 10) === d);
      week.push({ d, n: l.length, meetings: l.filter((i) => i.status === "Meeting booked").length });
    }
    const top = [...todayItems].sort((a, b) => b.priority - a.priority || String(a.due).localeCompare(String(b.due))).slice(0, 5);
    const myToday = todayItems.filter((i) => i.owner === me);
    const myItems = items.filter((i) => i.owner === me);
    const my = {
      due: myToday.filter((i) => i.due === today).length,
      overdue: myToday.filter((i) => i.due && i.due < today).length,
      meetings: myItems.filter((i) => i.status === "Meeting booked").length,
      live: myItems.filter((i) => i.status === "Live").length,
      actions: myToday.length,
      top: [...myToday].sort((a, b) => b.priority - a.priority || String(a.due).localeCompare(String(b.due))).slice(0, 3),
    };
    return { overdue, dueToday, byOwner, week, top, total: items.length, my };
  }, [data, today, me]);
  const meName: string = data.team.find((m: D) => m.email === me)?.name ?? "";
  const first = meName.split(" ")[0];
  const counts: Record<string, number> = data.counts;
  const max = Math.max(1, ...v.byOwner.map((o: D) => o.total));
  const ev = data.evaluation;

  return (
    <div className="space-y-5">
      {me ? (
        <section className="overflow-hidden rounded-[4px] border border-claret bg-white">
          <div className="flex flex-wrap items-end justify-between gap-3 bg-claret px-5 py-4 text-white">
            <div><div className="label-mono text-white/70">Your day</div><div className="mt-1 text-[20px] font-semibold tracking-[-0.015em]">Good morning, {first}. {v.my.actions ? `${v.my.actions} thing${v.my.actions === 1 ? "" : "s"} to do today.` : "Nothing urgent today."}</div></div>
            <button onClick={() => onTab("My actions")} className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-claret transition hover:bg-white/90">Open my actions &rarr;</button>
          </div>
          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
            {[["Due today", v.my.due, "bg-st-awaiting"], ["Overdue", v.my.overdue, "bg-claret"], ["My meetings", v.my.meetings, "bg-st-meeting"], ["My live threads", v.my.live, "bg-st-live"]].map(([l, n, t]) => (
              <button key={l as string} onClick={() => onTab(l === "My meetings" ? "Calendar" : "My actions")} className="bg-white px-5 py-3 text-left transition-colors hover:bg-claret-tint">
                <div className="flex items-center gap-2"><span aria-hidden className={`h-2 w-2 rounded-full ${t}`} /><span className="label-mono text-slate-500">{l as string}</span></div>
                <div className="num mt-1 font-mono text-[26px] font-semibold leading-none text-ink">{n as number}</div>
              </button>))}
          </div>
          {v.my.top.length ? <ul className="divide-y divide-line-soft border-t border-line">{v.my.top.map((i: D) => (
            <li key={i.key}><button onClick={() => onOpen(i.key)} className="flex w-full items-center justify-between gap-3 px-5 py-2.5 text-left text-[13.5px] hover:bg-paper-2">
              <span className="truncate"><b className="font-semibold text-ink">{i.company}</b> <span className="text-slate-600">{i.action ?? ""}</span></span>
              <span className="flex shrink-0 items-center gap-2"><StatusBadge s={i.status} /><span className={`num text-[12px] ${i.due && i.due < today ? "font-semibold text-claret" : "text-slate-500"}`}>{i.due ? fmt(i.due) : ""}</span></span>
            </button></li>))}</ul> : null}
        </section>
      ) : null}
      <div className="label-mono pt-1 text-slate-500">Whole team</div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Due today" value={v.dueToday.length} sub="team actions, open My actions" tone="bg-st-awaiting" onClick={() => onTab("My actions")} />
        <Tile label="Overdue" value={v.overdue.length} sub="past their due date" tone="bg-claret" onClick={() => onTab("Calendar")} />
        <Tile label="Meetings" value={counts["Meeting booked"] ?? 0} sub="booked, see the calendar" tone="bg-st-meeting" onClick={() => onTab("Calendar")} />
        <Tile label="Live" value={counts.Live ?? 0} sub="conversations in play" tone="bg-st-live" onClick={() => onTab("Team pipeline")} />
        <Tile label="Missed money" value={data.missed.length} sub="raised after we went quiet" tone="bg-claret" onClick={() => onTab("Missed money")} />
        <Tile label="Conflicts" value={data.conflicts.length} sub="two bankers, one company" tone="bg-st-referred" onClick={() => onTab("Conflicts")} />
      </div>

      <Card title={`Pipeline mix (${v.total} threads)`}>
        <div className="flex h-4 overflow-hidden rounded-[2px]">{STATUSES.map((s) => counts[s] ? <span key={s} title={`${s}: ${counts[s]}`} className={STATUS_BG[s]} style={{ width: `${(counts[s] / v.total) * 100}%` }} /> : null)}</div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">{STATUSES.map((s) => <span key={s} className="inline-flex items-center gap-1.5 text-[12px] text-slate-600"><span aria-hidden className={`h-2 w-2 rounded-[1px] ${STATUS_BG[s]}`} />{s} <span className="num font-mono text-ink">{counts[s] ?? 0}</span></span>)}</div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Workload by banker" className="lg:col-span-2">
          <ul className="space-y-2">{v.byOwner.map((o: D) => (
            <li key={o.email} className={`grid grid-cols-[minmax(0,130px)_1fr_104px] items-center gap-3 rounded-[3px] px-1.5 py-0.5 text-[12.5px] ${o.email === me ? "bg-claret-tint font-semibold ring-1 ring-claret-line" : ""}`}>
              <span className="truncate text-slate-700">{o.name}</span>
              <span className="flex h-2.5 overflow-hidden rounded-[2px] bg-paper-2" style={{ width: `${(o.total / max) * 100}%` }}>{STATUSES.map((s) => o.counts[s] ? <span key={s} title={`${s}: ${o.counts[s]}`} className={STATUS_BG[s]} style={{ width: `${(o.counts[s] / o.total) * 100}%` }} /> : null)}</span>
              <span className="num text-right font-mono text-[12px] text-ink">{o.total}{o.overdue ? <span className="ml-1.5 text-claret">({o.overdue} late)</span> : null}</span>
            </li>))}
          </ul>
        </Card>
        <Card title="Quality">
          <button onClick={() => onTab("Evaluation")} className="block w-full text-left">
            <div className="flex items-baseline gap-3"><span className="num font-mono text-[28px] font-semibold text-ink">{pct(ev.ours)}</span><span className="text-[12.5px] text-slate-500">vs {pct(ev.baseline)} last-sender baseline</span></div>
            <div className="text-[11.5px] text-slate-500">Status accuracy on {ev.n} labelled test threads</div>
          </button>
          <button onClick={() => onTab("Needs a human look")} className="mt-4 flex w-full items-baseline justify-between border-t border-line-soft pt-3 text-left"><span className="text-[12.5px] text-slate-600">Needs a human look</span><span className="num font-mono text-[18px] font-semibold text-ink">{data.review.length}</span></button>
          <button onClick={() => onTab("How this runs at Claret")} className="mt-3 block w-full border-t border-line-soft pt-3 text-left text-[12.5px] text-slate-600">Every draft is checked before it is shown: facts in thread, no commitments, right recipient, contact allowed, under 120 words. One fix pass, then amber.</button>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="This week ahead">
          <div className="grid grid-cols-5 divide-x divide-line">{v.week.map((w) => (
            <button key={w.d} onClick={() => onTab("Calendar")} className="px-2 text-left first:pl-0">
              <div className="text-[11px] uppercase tracking-[0.08em] text-slate-500">{day(w.d).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })} {+w.d.slice(8)}</div>
              <div className="num font-mono text-[22px] font-semibold leading-tight text-ink">{w.n}</div>
              <div className="text-[11px] text-slate-500">{w.meetings ? `${w.meetings} mtg` : w.n ? "actions" : "clear"}</div>
            </button>))}
          </div>
        </Card>
        <Card title="Top 5 actions across the team" className="lg:col-span-2">
          <ul className="divide-y divide-line-soft">{v.top.map((i: D) => (
            <li key={i.key}><button onClick={() => onOpen(i.key)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-left hover:bg-paper sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto_70px]">
              <span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold text-ink">{i.company}</span><span className="block truncate text-[12px] text-slate-500">{i.action}</span></span>
              <span className="hidden truncate text-[12.5px] text-slate-600 sm:block">{i.ownerName}</span>
              <StatusBadge s={i.status} />
              <span className={`hidden text-right font-mono text-[12px] sm:block ${i.due && i.due < today ? "text-claret" : "text-slate-600"}`}>{i.due === today ? "today" : fmt(i.due)}</span>
            </button></li>))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
