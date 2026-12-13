"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActionCard, FocusMode, post } from "./Actions";
import Calendar from "./Calendar";
import Overview from "./Overview";
import { Briefing, Conflicts, Evaluation, Missed, Pipeline, PrepPack, Production, Review, Settings } from "./Panels";
import { ApproveBanner, Btn, STATUS_BG, ThreadDrawer, useDraft, type D } from "./Shared";

const TABS = ["Dashboard", "My actions", "Team pipeline", "Calendar", "Conflicts", "Needs a human look", "Missed money", "Settings", "How this runs at Claret"] as const;
const HIDDEN = ["Evaluation"] as const;
type Tab = (typeof TABS)[number] | (typeof HIDDEN)[number];

export default function Dashboard() {
  const [data, setData] = useState<D>(null);
  const [me, setMe] = useState("");
  const [tab, setTab] = useState<Tab>("Dashboard");
  const [open, setOpen] = useState<string | null>(null);
  const [prep, setPrep] = useState<string | null>(null);
  const [focus, setFocus] = useState(false);
  const [busy, setBusy] = useState("");
  const d = useDraft();
  const load = useCallback(async () => { const j = await (await fetch("/api/state", { cache: "no-store" })).json(); setData(j); setMe((m) => { const ok = (e: string | null) => !!e && j.team.some((x: D) => x.email === e); return ok(m) ? m : ok(localStorage.getItem("me")) ? localStorage.getItem("me")! : j.team[0]?.email || ""; }); }, []);
  useEffect(() => { load(); const h = decodeURIComponent(location.hash.slice(1)); if ((TABS as readonly string[]).includes(h)) setTab(h as Tab); }, [load]);
  useEffect(() => { if (me) localStorage.setItem("me", me); }, [me]);
  const mine = useMemo(() => (data ? data.todayItems.filter((i: D) => i.owner === me) : []), [data, me]);
  if (!data) return <div className="p-10 font-mono text-xs text-slate-500">Loading the mailbox...</div>;
  const person = data.team.find((m: D) => m.email === me);
  const itemOf = (k: string) => data.items.find((i: D) => i.key === k);
  const count: Record<string, number> = { "My actions": mine.length, Conflicts: data.conflicts.length, "Needs a human look": data.review.length, "Missed money": data.missed.length };
  const rerun = async () => {
    setBusy("Reclassifying with Claude...");
    try { const j = await (await fetch("/api/analyse", { method: "POST", body: "{}" })).json(); if (!j.ok || j.backend === "heuristic") alert("Claude was not reachable, so this run used the deterministic rules only. Statuses may be less accurate; the previous cached Claude results are still used where available."); }
    catch { alert("Re-run failed. The last good analysis is still shown."); }
    await load(); setBusy("");
  };

  return (
    <div className="min-h-screen">
      <div aria-hidden className="desk-band h-1.5" />
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-6 py-3.5">
          <div className="flex items-center gap-3"><span aria-hidden className="mt-[3px] h-3.5 w-3.5 shrink-0 self-start bg-claret" />
            <div><div className="flex flex-wrap items-baseline gap-x-2.5"><span className="text-[17px] font-semibold leading-tight tracking-[-0.015em] text-ink">Follow-up Desk</span><span className="label-mono text-slate-500">Built for Claret Capital</span></div><div className="mt-0.5 font-mono text-[10.5px] tracking-[0.02em] text-slate-500">Outreach follow-up agent · today {new Date(data.today + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</div></div></div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-claret-line bg-claret-tint px-3 py-1 text-[12px] font-medium text-claret lg:inline-flex"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-st-live" />{data.stats.threads} conversations tracked · nothing sent without you</span>
            <label className="flex items-center gap-2 text-[13px] text-slate-600">I am
              <select value={me} onChange={(e) => setMe(e.target.value)} className="min-h-8 rounded-[3px] border border-grey-2 bg-white px-2 py-1 text-[13px] font-semibold text-ink hover:border-ink">{data.team.map((m: D) => <option key={m.email} value={m.email}>{m.name}</option>)}</select></label>
          </div>
        </div>
        <nav role="tablist" aria-label="Desk views" className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-4 pt-0.5">
          {TABS.map((t) => <button key={t} onClick={() => setTab(t)} role="tab" aria-selected={tab === t} className={`desk-tab inline-flex items-center whitespace-nowrap border-b-2 border-transparent px-3 pb-2.5 pt-2 text-[13px] transition-colors ${tab === t ? "font-semibold text-ink" : "font-medium text-slate-500 hover:text-ink"}`}>{t}{count[t] ? <span className={`num ml-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[2px] px-1 text-[10px] ${t === "Missed money" ? "bg-claret text-white" : "bg-paper-2 text-slate-600"}`}>{count[t]}</span> : null}</button>)}
        </nav>
      </header>

      <main className="desk-lift mx-auto max-w-[1400px] px-6 py-6">
        {data.missed.length > 0 && tab === "My actions" && (
          <button onClick={() => setTab("Missed money")} className="mb-6 flex w-full items-center justify-between gap-4 rounded-[3px] border border-claret-line border-l-[3px] border-l-claret bg-white px-5 py-3.5 text-left transition-colors hover:border-claret">
            <span className="text-[14px] leading-relaxed text-slate-700"><b className="font-semibold text-claret">In this mailbox, {data.missed.length} compan{data.missed.length === 1 ? "y" : "ies"} raised after nobody followed up.</b> They said &ldquo;not now&rdquo;, we went quiet, then they closed a round: the best moment for venture debt.</span>
            <span className="shrink-0 text-[13px] font-semibold text-claret underline decoration-claret-line underline-offset-[3px]">See the list &rarr;</span>
          </button>
        )}

        {tab === "My actions" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-ink">My actions today <span className="num text-[15px] font-normal text-slate-500">({mine.length})</span></h2>
                <div className="flex gap-2"><Btn kind="primary" disabled={!mine.length} onClick={() => setFocus(true)}>Start triage <kbd className="ml-1">T</kbd></Btn></div>
              </div>
              <ApproveBanner />
              {mine.length ? <ul className="brand-mark-first space-y-4">{mine.map((i: D) => <ActionCard key={i.key} i={i} today={data.today} d={d} onOpen={() => setOpen(i.key)} onPrep={() => setPrep(i.key)} />)}</ul>
                : <p className="rounded-[3px] border border-dashed border-grey-2 bg-white p-6 text-sm text-slate-500">Nothing due today for {person?.name}. Upcoming items are in the Team pipeline.</p>}
            </div>
            <div className="space-y-6">
              <Briefing text={data.briefings[me] ?? ""} person={me} />
              <div className="rounded-[4px] border border-line bg-white p-5 text-sm">
                <div className="label-mono mb-2 border-b-[1.5px] border-ink pb-2 text-slate-600">Team at a glance</div>
                <ul className="space-y-2.5 pt-1">{(() => { const max = Math.max(1, ...Object.values(data.counts).map((v) => v as number)); return Object.entries(data.counts).map(([s, n]) => <li key={s} className="grid grid-cols-[96px_1fr_24px] items-center gap-3"><span className="truncate text-[12px] text-slate-600">{s}</span><span className="h-2 overflow-hidden rounded-[2px] bg-paper-2"><span className={`block h-full rounded-[2px] ${STATUS_BG[s] ?? "bg-ink"}`} style={{ width: `${((n as number) / max) * 100}%` }} /></span><span className="num text-right font-mono text-[12px] text-ink">{n as number}</span></li>); })()}</ul>
                <div className="mt-3 flex flex-wrap gap-2"><Btn onClick={rerun} disabled={!!busy}>{busy || "Re-run analysis"}</Btn><Btn kind="ghost" onClick={async () => { await post({ op: "reset-demo" }); load(); }}>Reset triage</Btn></div>
                <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">{data.stats.ruleClassified} threads by deterministic rules, {data.stats.llmClassified} by Claude. Results cached.</p>
              </div>
            </div>
          </div>
        )}
        {tab === "Dashboard" && <Overview data={data} me={me} onTab={(t) => setTab(t as Tab)} onOpen={setOpen} />}
        {tab === "Team pipeline" && <Pipeline items={data.items} team={data.team} onOpen={setOpen} />}
        {tab === "Calendar" && <Calendar items={data.items} me={me} today={data.today} onOpen={setOpen} />}
        {tab === "Conflicts" && <Conflicts conflicts={data.conflicts} onOpen={setOpen} />}
        {tab === "Needs a human look" && <Review review={data.review} me={me} onOpen={setOpen} reload={load} />}
        {tab === "Missed money" && <Missed missed={data.missed} onOpen={setOpen} />}
        {tab === "Evaluation" && <Evaluation ev={data.evaluation} onOpen={setOpen} source={data.dataSource} subjects={data.subjects} />}
        {tab === "Settings" && <Settings settings={data.settings} defaults={data.defaults} reload={load} me={me} />}
        {tab === "How this runs at Claret" && <Production audit={data.audit} />}
      </main>

      <KeyT onT={() => tab === "My actions" && mine.length && !focus && setFocus(true)} />
      {focus && <FocusMode queue={mine} today={data.today} team={data.team} me={me} d={d} onExit={() => { setFocus(false); load(); }} onPrep={(k) => setPrep(k)} paused={!!prep || !!open} />}
      {open && <ThreadDrawer threadKey={open} item={itemOf(open)} onClose={() => setOpen(null)} />}
      {prep && <PrepPack k={prep} onClose={() => setPrep(null)} onOpen={() => { setOpen(prep); setPrep(null); }} />}
    </div>
  );
}

function KeyT({ onT }: { onT: () => void }) {
  useEffect(() => { const h = (e: KeyboardEvent) => { if ((e.key === "t" || e.key === "T") && !(e.target as HTMLElement)?.closest?.("input,textarea,select")) onT(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onT]);
  return null;
}
