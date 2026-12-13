"use client";
import { useMemo, useState } from "react";
import { isWorkingDay } from "@/lib/dates";
import { STATUS_BORDER_L, STATUS_TONE, StatusBadge, type D } from "./Shared";

// Calendar tab: every dated action and booked meeting, by day. Uses only /api/state items.
const VERB: Record<string, string> = {
  follow_up: "Follow up", close_or_try_other_contact: "Close or try another contact", reply: "Reply", update_crm_stage: "Meeting",
  park_until: "Revisit", re_engage: "Re-engage", add_contact_and_start_thread: "Contact referral", fix_address: "Fix address", retry_after_return: "Retry after OOO",
};
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
type Entry = { day: string; time?: string; tz?: string; meeting: boolean; i: D };

const day = (s: string) => new Date(s.slice(0, 10) + "T12:00:00Z");
const iso = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (s: string, n: number) => { const d = day(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const longDate = (s: string) => day(s).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

function entriesOf(items: D[]): Entry[] {
  const out: Entry[] = [];
  for (const i of items) {
    if (i.status === "Declined" || i.triage?.kind === "sent") continue;
    if (i.status === "Meeting booked") {
      const start: string | undefined = i.meetingAt?.start ?? i.extracted?.meetingDate ?? undefined;
      if (start) { out.push({ day: start.slice(0, 10), time: start.length > 10 ? start.slice(11, 16) : undefined, tz: i.meetingAt?.tz, meeting: true, i }); continue; }
    }
    if (i.due) out.push({ day: i.due.slice(0, 10), meeting: false, i });
  }
  return out.sort((a, b) => (a.meeting === b.meeting ? (a.time ?? "").localeCompare(b.time ?? "") || b.i.priority - a.i.priority : a.meeting ? -1 : 1));
}

function icsFor(e: Entry) {
  const dt = (s: string) => s.replace(/[-:]/g, "").slice(0, 13) + "00";
  const start = `${e.day}T${e.time ?? "09:00"}`;
  const end = new Date(start + ":00Z"); end.setUTCMinutes(end.getUTCMinutes() + 30);
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const tz = e.tz && e.tz !== "UTC" ? e.tz : "Europe/London";
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//FollowUpDesk//EN", "BEGIN:VEVENT", `UID:${e.i.companyId ?? e.i.company}-${e.day}@followupdesk`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    e.tz === "UTC" ? `DTSTART:${dt(start)}Z` : `DTSTART;TZID=${tz}:${dt(start)}`, e.tz === "UTC" ? `DTEND:${dt(end.toISOString().slice(0, 16))}Z` : `DTEND;TZID=${tz}:${dt(end.toISOString().slice(0, 16))}`,
    `SUMMARY:${esc(`${e.i.company} x Ashbrook: venture debt intro`)}`, e.i.contactEmail ? `ATTENDEE;CN=${esc(e.i.contact)}:mailto:${e.i.contactEmail}` : "", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n");
}
function downloadIcs(e: Entry) {
  const url = URL.createObjectURL(new Blob([icsFor(e)], { type: "text/calendar" }));
  const a = document.createElement("a"); a.href = url; a.download = `${e.i.company.replace(/\W+/g, "-")}-meeting.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Chip({ e, onClick }: { e: Entry; onClick: () => void }) {
  return (
    <button onClick={(ev) => { ev.stopPropagation(); onClick(); }} title={`${e.i.company}: ${e.meeting ? "meeting" : VERB[e.i.actionKey] ?? e.i.action} (${e.i.ownerName})`}
      className={`block w-full truncate rounded-[2px] border-l-2 px-1 py-px text-left text-[10.5px] leading-4 ring-1 ring-inset ${STATUS_TONE[e.i.status] ?? "bg-paper-2 text-slate-600 ring-line"} ${STATUS_BORDER_L[e.i.status] ?? "border-l-grey-2"}`}>
      {e.time ? <span className="num mr-1 font-semibold">{e.time}</span> : null}{e.i.company}
    </button>
  );
}

export default function Calendar({ items, me, today, onOpen }: { items: D[]; me: string; today: string; onOpen: (k: string) => void }) {
  const [who, setWho] = useState<"me" | "team">("me");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [sel, setSelRaw] = useState<string | null>(today);
  const [all, setAll] = useState(false);
  const setSel = (d: string | null) => { setSelRaw(d); setAll(false); };
  const entries = useMemo(() => entriesOf(who === "me" ? items.filter((i) => i.owner === me) : items), [items, me, who]);
  const byDay = useMemo(() => { const m = new Map<string, Entry[]>(); for (const e of entries) m.set(e.day, [...(m.get(e.day) ?? []), e]); return m; }, [entries]);

  const months = [today.slice(0, 7), iso(new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7), 15))).slice(0, 7)];
  const first = day(`${month}-01`);
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [...Array(lead).fill(null)];
  for (let d = new Date(first); d.getUTCMonth() === first.getUTCMonth(); d.setUTCDate(d.getUTCDate() + 1)) cells.push(iso(d));
  while (cells.length % 7) cells.push(null);

  const week: string[] = [];
  for (let d = today; week.length < 5; d = plusDays(d, 1)) if (d > today && isWorkingDay(day(d))) week.push(d);
  // Today's panel also carries anything overdue, as My actions does; the grid keeps each item on its real date.
  const late = entries.filter((e) => e.day < today && !e.meeting);
  const overdue = late.length;
  const selList = sel ? [...(byDay.get(sel) ?? []), ...(sel === today ? late : [])] : [];
  const monthName = (m: string) => day(`${m}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[3px] border border-line bg-white p-0.5 text-[13px]">
          {(["me", "team"] as const).map((w) => <button key={w} onClick={() => setWho(w)} className={`min-h-8 rounded-[2px] px-3 ${who === w ? "bg-ink font-semibold text-white" : "text-slate-600 hover:text-ink"}`}>{w === "me" ? "Me" : "Team"}</button>)}
        </div>
        <div className="inline-flex rounded-[3px] border border-line bg-white p-0.5 text-[13px]">
          {months.map((m) => <button key={m} onClick={() => setMonth(m)} className={`min-h-8 rounded-[2px] px-3 ${month === m ? "bg-ink font-semibold text-white" : "text-slate-600 hover:text-ink"}`}>{monthName(m)}</button>)}
        </div>
      </div>

      <section aria-label="This week" className="rounded-[4px] border border-line bg-white px-5 py-4">
        <div className="mb-3 flex items-baseline justify-between"><span className="label-mono text-slate-600">This week</span>{overdue ? <button onClick={() => { setSel(today); setMonth(today.slice(0, 7)); }} className="text-[12px] text-claret underline decoration-claret-line underline-offset-[3px]">{overdue} overdue, listed under today</button> : null}</div>
        <div className="grid grid-cols-5 divide-x divide-line">
          {week.map((d) => { const l = byDay.get(d) ?? []; const mt = l.filter((e) => e.meeting).length; return (
            <button key={d} onClick={() => { setSel(d); setMonth(d.slice(0, 7)); }} className={`px-2 text-left first:pl-0 sm:px-4 ${sel === d ? "text-ink" : "text-slate-600 hover:text-ink"}`}>
              <div className="text-[11px] uppercase tracking-[0.08em] text-slate-500">{day(d).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" })} {+d.slice(8)}</div>
              <div className="num text-[22px] font-semibold leading-tight">{l.length}</div>
              <div className="text-[11px] text-slate-500">{mt ? `${mt} meeting${mt > 1 ? "s" : ""}` : l.length ? "actions" : "clear"}</div>
            </button>); })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="overflow-hidden rounded-[4px] border border-line bg-white lg:col-span-2">
          <div className="grid grid-cols-7 border-b border-line text-center text-[11px] uppercase tracking-[0.08em] text-slate-500">{DOW.map((d) => <div key={d} className="py-2">{d}</div>)}</div>
          <div className="grid grid-cols-7">
            {cells.map((c, n) => {
              if (!c) return <div key={n} className="min-h-12 border-b border-r border-line-soft bg-paper sm:min-h-[92px]" />;
              const l = byDay.get(c) ?? []; const off = !isWorkingDay(day(c)); const isToday = c === today;
              return (
                <div key={c} role="button" tabIndex={0} aria-label={`${longDate(c)}, ${l.length} item${l.length === 1 ? "" : "s"}`} onClick={() => setSel(c)} onKeyDown={(e) => e.key === "Enter" && setSel(c)}
                  className={`min-h-12 cursor-pointer border-b border-r border-line-soft p-1 align-top sm:min-h-[92px] ${off ? "bg-paper-2" : "bg-white"} ${sel === c ? "outline outline-2 -outline-offset-2 outline-ink" : "hover:bg-paper"}`}>
                  <div className="flex items-center justify-between">
                    <span className={`num inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] ${isToday ? "bg-claret font-semibold text-white" : off ? "text-slate-400" : "text-slate-600"}`}>{+c.slice(8)}</span>
                    {l.length ? <span className="num text-[10px] text-slate-500 sm:hidden">{l.length}</span> : null}
                  </div>
                  <div className="mt-1 hidden space-y-0.5 sm:block">
                    {l.slice(0, 3).map((e) => <Chip key={e.i.key + e.meeting} e={e} onClick={() => onOpen(e.i.key)} />)}
                    {l.length > 3 ? <div className="px-1 text-[10.5px] font-semibold text-slate-500">+{l.length - 3}</div> : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="rounded-[4px] border border-line bg-white p-4">
          <div className="mb-3 border-b-[1.5px] border-ink pb-2"><div className="label-mono text-slate-600">{sel === today ? "Today" : "Day"}</div><div className="text-[15px] font-semibold text-ink">{sel ? longDate(sel) : "Pick a day"}</div></div>
          {!selList.length ? <p className="text-sm text-slate-500">Nothing scheduled{who === "me" ? " for you" : ""}.</p> : (
            <ul className="space-y-2">{(all ? selList : selList.slice(0, 8)).map((e) => (
              <li key={e.i.key + e.meeting} className={`rounded-[3px] border border-line border-l-[3px] p-2.5 ${STATUS_BORDER_L[e.i.status] ?? "border-l-grey-2"}`}>
                <button onClick={() => onOpen(e.i.key)} className="block w-full text-left">
                  <div className="flex items-center justify-between gap-2"><span className="truncate text-[13.5px] font-semibold text-ink">{e.i.company}</span><StatusBadge s={e.i.status} /></div>
                  {e.day < today && !e.meeting ? <div className="text-[11.5px] font-semibold text-claret">Overdue since {day(e.day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}</div> : null}
                  <div className="mt-0.5 text-[12.5px] text-slate-600">{e.meeting ? `Meeting${e.time ? ` at ${e.time}` : ""}${e.tz && e.tz !== "Europe/London" && e.tz !== "GMT Standard Time" ? ` (${e.tz})` : ""} with ${e.i.contact}` : `${VERB[e.i.actionKey] ?? e.i.action}: ${e.i.contact}`}</div>
                  {who === "team" ? <div className="text-[11.5px] text-slate-500">{e.i.ownerName}</div> : null}
                </button>
                {e.meeting ? <button onClick={() => downloadIcs(e)} className="mt-1.5 text-[12px] font-semibold text-ink underline decoration-grey-2 underline-offset-[3px] hover:decoration-ink">Add to calendar (.ics)</button> : null}
              </li>))}
            </ul>)}
          {selList.length > 8 && !all ? <button onClick={() => setAll(true)} className="mt-3 text-[12.5px] font-semibold text-ink underline decoration-grey-2 underline-offset-[3px] hover:decoration-ink">Show all {selList.length}</button> : null}
        </aside>
      </div>
    </div>
  );
}
