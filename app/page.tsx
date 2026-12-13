import Link from "next/link";
import type { CSSProperties } from "react";
import Reveal from "@/components/Reveal";

/* Proof numbers come from the real run (cache/state.json, /api/state, 13 Dec 2026 10:47):
   evaluation.ours = 1 (40/40), evaluation.baseline = 0.475, conflicts = 19, missed = 10,
   stats.threads = 250, stats.messages = 627. */
const PROOF = [
  { n: "100%", unit: "40 of 40", title: "status accuracy on the labelled test set", note: "The simple last-sender rule gets 48% on the same 40 threads." },
  { n: "19", unit: "companies", title: "contacted by two bankers at once", note: "Each one flagged with the threads side by side and a suggested owner." },
  { n: "10", unit: "companies", title: "raised after nobody followed up", note: "Parked threads matched to funding news, with the round and the date." },
];

const STEPS = [
  { t: "Reads the mailbox", d: "Every outreach thread, 627 messages across 250 threads, matched to the CRM record and the company." },
  { t: "Sorts every thread, with evidence", d: "Seven statuses, each backed by a verbatim quote from the email that decided it." },
  { t: "Tells each banker what to do today", d: "One ranked list per person: who replied, who is due a nudge, who to leave alone." },
  { t: "Drafts in their tone, for approval", d: "A short follow-up in the banker's own voice. Nothing leaves until they press send." },
];

const FEATURES = [
  { t: "Missed money", d: "Companies that went quiet, then raised. Surfaced with the round so the debt conversation can restart." },
  { t: "Evidence quotes", d: "Every status shows the exact sentence it came from, highlighted in the email." },
  { t: "Needs a human look", d: "Low-confidence or odd threads go to a short review queue instead of a guess." },
  { t: "Funding and debt-window wake-up", d: "A new round or a runway signal wakes a parked thread at the right moment." },
  { t: "Keyboard triage", d: "Press T to work the day's list one thread at a time: Enter to send, S to snooze, R to reassign." },
  { t: "Meeting prep pack", d: "Thread summary, company signals and open questions, with a calendar invite ready to send." },
  { t: "20-second voice briefing", d: "The morning list, read aloud, for the walk in." },
  { t: "Conflict resolver", d: "Two bankers on one company? See both threads and agree an owner in one click." },
  { t: "Warm intros", d: "Spots when a colleague knows the company's investor and suggests the intro." },
  { t: "Weekly digest", d: "Replies, meetings and stalls by banker, this week against last." },
];

const LAYERS = [
  { k: "L1", t: "Schema gates", d: "Every model output is checked against a schema. A bad row falls back to rules and human review." },
  { k: "L2", t: "Bounded outputs", d: "One of seven statuses, valid dates, and an evidence quote that must appear word for word in the email." },
  { k: "L3", t: "Deterministic rules", d: "Code, not the model, decides bounces, out-of-office, invites, due dates, touch limits and conflicts." },
  { k: "L4", t: "Provenance", d: "Every status links to a message, every wake-up to a signal, every draft fact to its source." },
  { k: "L5", t: "Draft verifier", d: "No invented facts, terms or promises; right recipient; under 120 words. One retry, then shown amber." },
  { k: "L6", t: "Human in the loop", d: "Nothing is sent or written to the CRM automatically. Every correction is logged." },
];

const PROD = [
  "Read-only access through Microsoft Graph.",
  "Runs inside Claret's own Microsoft tenant.",
  "A human approves every email before it is sent.",
  "CRM updates arrive as suggestions, never silent writes.",
];

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function Mark() {
  return <span aria-hidden className="inline-block h-3.5 w-3.5 shrink-0 bg-claret" />;
}

function SectionHead({ label, title }: { label: string; title: string }) {
  return (
    <div data-reveal className="max-w-[720px]">
      <p className="label-mono text-claret">{label}</p>
      <h2 className="mt-3 text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[36px]">{title}</h2>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="overflow-x-clip bg-paper text-ink">
      <Reveal />
      <header className="border-b border-line bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/70 sticky top-0 z-20">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Follow-up Desk home">
            <Mark />
            <span className="text-[16px] font-semibold tracking-[-0.015em]">Follow-up Desk</span>
            <span className="label-mono hidden text-slate-500 sm:inline">Built for Claret Capital</span>
          </Link>
          <Link href="/desk" className="rounded-[3px] bg-ink px-3.5 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-ink-2">Open the desk</Link>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-[1180px] px-5 pb-20 pt-16 sm:px-8 sm:pb-28 sm:pt-24">
          <p data-reveal className="label-mono text-claret sm:hidden">Built for Claret Capital</p>
          <h1 data-reveal style={d(60)} className="mt-3 max-w-[920px] text-[38px] font-semibold leading-[1.04] tracking-[-0.03em] sm:mt-0 sm:text-[64px] lg:text-[76px]">
            Claret&apos;s bankers lose half a day a week chasing email.
          </h1>
          <p data-reveal style={d(160)} className="mt-6 max-w-[620px] text-[17px] leading-[1.55] text-slate-600 sm:text-[19px]">
            Follow-up Desk reads the outreach mailbox, works out where every conversation stands, and tells each banker who to answer, who to nudge and who to leave alone today. It drafts the follow-up in their tone and waits for their approval.
          </p>
          <div data-reveal style={d(240)} className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
            <Link href="/desk" className="brand-mark inline-flex items-center gap-2 rounded-[3px] bg-ink px-6 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-ink-2">
              Open the desk <span aria-hidden>→</span>
            </Link>
            <span className="font-mono text-[12px] text-slate-500">250 threads · 627 messages · 10 bankers</span>
          </div>
        </section>

        {/* Proof */}
        <section aria-labelledby="proof" className="border-y border-line bg-white">
          <h2 id="proof" className="sr-only">Results on Claret&apos;s data</h2>
          <div className="mx-auto grid max-w-[1180px] grid-cols-1 divide-y divide-line px-5 sm:px-8 md:grid-cols-3 md:divide-x md:divide-y-0">
            {PROOF.map((p, i) => (
              <div key={p.title} data-reveal style={d(i * 90)} className="py-10 md:px-8 md:py-14 md:first:pl-0 md:last:pr-0">
                <div className="flex items-baseline gap-3">
                  <span className="num text-[56px] font-medium leading-none tracking-[-0.04em] text-claret sm:text-[64px]">{p.n}</span>
                  <span className="label-mono text-slate-500">{p.unit}</span>
                </div>
                <p className="mt-4 text-[17px] font-semibold leading-snug">{p.title}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-slate-600">{p.note}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8 sm:py-28">
          <SectionHead label="How it works" title="Four steps, every morning, before the banker opens Outlook." />
          <ol className="mt-12 grid gap-px overflow-hidden border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.t} data-reveal style={d(i * 80)} className="bg-paper p-6 sm:p-7">
                <span className="num text-[13px] text-claret">0{i + 1}</span>
                <h3 className="mt-6 text-[18px] font-semibold leading-snug">{s.t}</h3>
                <p className="mt-2.5 text-[14px] leading-relaxed text-slate-600">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section className="border-t border-line bg-white">
          <div className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8 sm:py-28">
            <SectionHead label="What stands out" title="Built around the calls a banker actually has to make." />
            <ul className="mt-12 grid grid-cols-1 gap-x-12 sm:grid-cols-2">
              {FEATURES.map((f, i) => (
                <li key={f.t} data-reveal style={d((i % 2) * 70)} className="border-t border-line py-6">
                  <h3 className="flex items-center gap-2.5 text-[16px] font-semibold"><span aria-hidden className="h-1.5 w-1.5 shrink-0 bg-claret" />{f.t}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-slate-600">{f.d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Trust stack */}
        <section className="bg-ink text-white">
          <div className="mx-auto grid max-w-[1180px] gap-12 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div data-reveal>
              <p className="label-mono text-[#D9B3C9]">Trust stack</p>
              <h2 className="mt-3 text-[28px] font-semibold leading-[1.12] tracking-[-0.02em] sm:text-[36px]">Six layers between the model and the client.</h2>
              <p className="mt-5 max-w-[420px] text-[15px] leading-relaxed text-white/70">The model reads and suggests. Code checks it, sources back it, and a banker decides.</p>
            </div>
            <ol className="flex flex-col-reverse gap-2">
              {LAYERS.map((l, i) => (
                <li key={l.k} data-reveal style={d((5 - i) * 70)} className="grid grid-cols-[52px_minmax(0,1fr)] items-start gap-4 border border-white/15 bg-white/[0.04] px-5 py-4">
                  <span className={`num pt-0.5 text-[13px] ${i === 5 ? "text-white" : "text-[#D9B3C9]"}`}>{l.k}</span>
                  <div>
                    <h3 className="text-[15px] font-semibold">{l.t}</h3>
                    <p className="mt-1 text-[13.5px] leading-relaxed text-white/70">{l.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Path to production */}
        <section className="mx-auto max-w-[1180px] px-5 py-20 sm:px-8 sm:py-28">
          <SectionHead label="Path to production" title="What changes when this runs on Claret's real mailbox." />
          <ul className="mt-10 max-w-[760px]">
            {PROD.map((p, i) => (
              <li key={p} data-reveal style={d(i * 70)} className="flex items-baseline gap-5 border-t border-line py-5 last:border-b">
                <span className="num text-[13px] text-claret">0{i + 1}</span>
                <span className="text-[17px] leading-snug sm:text-[19px]">{p}</span>
              </li>
            ))}
          </ul>
          <div data-reveal className="mt-12">
            <Link href="/desk" className="inline-flex items-center gap-2 rounded-[3px] bg-ink px-6 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-ink-2">Open the desk <span aria-hidden>→</span></Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <div className="flex items-center gap-2.5"><Mark /><span className="text-[14px] font-semibold">Follow-up Desk</span></div>
          <p className="max-w-[640px] text-[13px] leading-relaxed text-slate-600 sm:text-right">Prototype built by Aryan, Mustafa and Ravi at the Algosoup FDE Hackathon, 13 Dec 2026, on synthetic data. Not an official Claret product.</p>
        </div>
      </footer>
    </div>
  );
}
