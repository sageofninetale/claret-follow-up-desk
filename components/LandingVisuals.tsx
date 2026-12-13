"use client";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";

/* Pipeline mix from the real run: 250 threads across the seven statuses. */
export const PIPELINE = [
  { k: "Awaiting reply", n: 105, c: "var(--color-st-awaiting)" },
  { k: "Live", n: 45, c: "var(--color-st-live)" },
  { k: "Meeting booked", n: 22, c: "var(--color-st-meeting)" },
  { k: "Not now", n: 28, c: "var(--color-st-notnow)" },
  { k: "Referred", n: 13, c: "var(--color-st-referred)" },
  { k: "Declined", n: 18, c: "var(--color-st-declined)" },
  { k: "Bounced/OOO", n: 19, c: "var(--color-st-bounced)" },
];
const TOTAL = PIPELINE.reduce((a, p) => a + p.n, 0);

function useInView<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setSeen(true); setInView(true); return; }
    const io = new IntersectionObserver(([e]) => { setInView(e.isIntersecting); if (e.isIntersecting) setSeen(true); }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return { ref, seen, inView };
}

/* Browser chrome frame for real product screenshots */
export function BrowserFrame({ children, url = "follow-up-desk / desk", className = "", style }: { children: ReactNode; url?: string; className?: string; style?: CSSProperties }) {
  return (
    <div style={style} className={`overflow-hidden rounded-[6px] border border-line bg-white shadow-[0_1px_2px_rgb(17_18_20/0.06),0_18px_40px_-12px_rgb(95_15_64/0.22)] ${className}`}>
      <div className="flex items-center gap-2 border-b border-line-soft bg-paper px-3 py-2">
        <span aria-hidden className="flex gap-1.5"><i className="h-2 w-2 rounded-full bg-line" /><i className="h-2 w-2 rounded-full bg-line" /><i className="h-2 w-2 rounded-full bg-line" /></span>
        <span className="ml-2 truncate rounded-[3px] bg-white px-2 py-0.5 font-mono text-[10px] text-slate-500">{url}</span>
      </div>
      {children}
    </div>
  );
}

/* Hero: two real screens stacked with a slight tilt */
export function HeroShots() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
      <BrowserFrame url="desk / team pipeline" className="hero-shot-back absolute inset-x-0 top-0 hidden sm:block">
        <Image src="/shots/pipeline.png" alt="" aria-hidden width={1440} height={900} sizes="(min-width: 1024px) 560px, 90vw" className="h-auto w-full" />
      </BrowserFrame>
      <BrowserFrame url="desk / my actions" className="hero-shot-front relative">
        <Image src="/shots/my-actions.png" alt="The My actions screen: a ranked list of threads, each with an evidence quote" width={1440} height={900} priority sizes="(min-width: 1024px) 560px, 90vw" className="h-auto w-full" />
      </BrowserFrame>
    </div>
  );
}

/* Count-up number. Renders the final value without JS. */
export function CountUp({ value, suffix = "", className = "" }: { value: number; suffix?: string; className?: string }) {
  const { ref, seen } = useInView<HTMLSpanElement>(0.5);
  const [shown, setShown] = useState(value);
  const armed = useRef(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    armed.current = true; setShown(0);
  }, []);
  useEffect(() => {
    if (!seen || !armed.current) return;
    let raf = 0; const t0 = performance.now(); const dur = 1200;
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / dur); setShown(Math.round(value * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [seen, value]);
  return <span ref={ref} className={className} aria-label={`${value}${suffix}`}><span aria-hidden>{shown}{suffix}</span></span>;
}

/* Inbox to sorted desk: envelopes drift in from the left and settle into seven status lanes */
const LANE_Y0 = 22, LANE_H = 36, LANE_X = 210, LANE_W = 300;
const ENVELOPES = [0, 1, 0, 3, 2, 0, 1, 6, 5, 0, 4, 1];
export function InboxSorter() {
  const { ref, seen, inView } = useInView<HTMLDivElement>(0.2);
  const max = Math.max(...PIPELINE.map((p) => p.n));
  return (
    <div ref={ref} className={`sorter ${inView ? "is-running" : ""} ${seen ? "is-seen" : ""}`}>
      <svg viewBox="0 0 600 290" role="img" aria-labelledby="sorter-t" className="h-auto w-full">
        <title id="sorter-t">{`250 threads sorted into seven statuses: ${PIPELINE.map((p) => `${p.k} ${p.n}`).join(", ")}.`}</title>
        <rect x="8" y="22" width="120" height="246" rx="4" fill="var(--color-claret-tint)" stroke="var(--color-claret-line)" />
        <text x="68" y="48" textAnchor="middle" className="sorter-label" fill="var(--color-claret)">INBOX</text>
        <text x="68" y="64" textAnchor="middle" className="sorter-sub" fill="var(--color-grey)">627 emails</text>
        {PIPELINE.map((p, i) => {
          const y = LANE_Y0 + i * LANE_H;
          return (
            <g key={p.k}>
              <rect x={LANE_X} y={y} width={LANE_W} height={28} rx="3" fill="var(--color-paper)" stroke="var(--color-line-soft)" />
              <rect x={LANE_X} y={y} width={(LANE_W * p.n) / max} height={28} rx="3" fill={p.c} opacity="0.2" className="sorter-fill" style={{ transitionDelay: `${i * 90}ms` }} />
              <rect x={LANE_X} y={y} width="3" height={28} fill={p.c} />
              <text x={LANE_X + 12} y={y + 18} className="sorter-lane" fill="var(--color-ink-2)">{p.k}</text>
              <text x={LANE_X + LANE_W + 14} y={y + 19} className="sorter-count" fill={p.c} style={{ transitionDelay: `${300 + i * 90}ms` }}>{p.n}</text>
            </g>
          );
        })}
        {ENVELOPES.map((lane, i) => {
          const sy = 86 + ((i * 53) % 160);
          const tx = LANE_X + LANE_W - 70 - (i % 3) * 22;
          const ty = LANE_Y0 + lane * LANE_H + 6;
          return (
            <g key={i} className="sorter-env" style={{ "--sx": "40px", "--sy": `${sy}px`, "--tx": `${tx}px`, "--ty": `${ty}px`, animationDelay: `${i * 0.6}s` } as CSSProperties}>
              <rect width="22" height="16" rx="2" fill="#fff" stroke={PIPELINE[lane].c} strokeWidth="1.4" />
              <path d="M1 2 L11 9 L21 2" fill="none" stroke={PIPELINE[lane].c} strokeWidth="1.2" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* Stacked pipeline-mix bar with tooltips */
export function PipelineBar() {
  const [on, setOn] = useState<number | null>(null);
  return (
    <div>
      <div className="relative flex h-9 w-full overflow-visible rounded-[3px]" onMouseLeave={() => setOn(null)}>
        {PIPELINE.map((p, i) => {
          const pct = (p.n / TOTAL) * 100;
          return (
            <button key={p.k} type="button" aria-label={`${p.k}: ${p.n} threads, ${Math.round(pct)}%`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}
              style={{ width: `${pct}%`, background: p.c }} className={`relative h-full border-r-2 border-white transition-[opacity,transform] duration-200 first:rounded-l-[3px] last:rounded-r-[3px] last:border-r-0 ${on !== null && on !== i ? "opacity-45" : ""} ${on === i ? "-translate-y-0.5" : ""}`}>
              {on === i && (
                <span role="tooltip" className={`pointer-events-none absolute bottom-full z-10 mb-2.5 whitespace-nowrap rounded-[3px] bg-ink px-2.5 py-1.5 text-left text-[12px] text-white shadow-lg ${i < 2 ? "left-0" : i > 4 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
                  <span className="font-semibold">{p.k}</span> <span className="num text-white/75">{p.n} · {Math.round(pct)}%</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
        {PIPELINE.map((p) => (
          <li key={p.k} className="flex items-center gap-1.5 text-[12.5px] text-slate-600"><span aria-hidden className="h-2.5 w-2.5 rounded-[2px]" style={{ background: p.c }} />{p.k} <span className="num text-ink">{p.n}</span></li>
        ))}
      </ul>
    </div>
  );
}

/* Clickable product tour with crossfading screenshots */
const TOUR = [
  { k: "My actions", src: "/shots/my-actions.png", url: "desk / my actions", d: "Each banker's ranked list for today, with the sentence from the email that decided every status." },
  { k: "Team pipeline", src: "/shots/pipeline.png", url: "desk / team pipeline", d: "All 250 threads by banker and status, so a manager sees where the book stands at a glance." },
  { k: "Draft, checked", src: "/shots/draft.png", url: "desk / draft", d: "A follow-up in the banker's tone. The verifier checks facts, recipient and length before it can be approved." },
  { k: "Conflicts", src: "/shots/conflicts.png", url: "desk / conflicts", d: "19 companies with two bankers on them, both threads side by side and a suggested owner." },
  { k: "Evaluation", src: "/shots/evaluation.png", url: "desk / evaluation", d: "40 of 40 statuses right on the labelled set, against 48% for the last-sender rule." },
];
export function ProductTour() {
  const [i, setI] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : TOUR.length - 1)) % TOUR.length;
    setI(n); tabs.current[n]?.focus();
  };
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:items-start">
      <div role="tablist" aria-label="Product tour" aria-orientation="vertical" onKeyDown={onKey} className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {TOUR.map((t, n) => (
          <button key={t.k} ref={(el) => { tabs.current[n] = el; }} role="tab" id={`tour-tab-${n}`} aria-controls="tour-panel" aria-selected={i === n} tabIndex={i === n ? 0 : -1} onClick={() => setI(n)}
            className={`shrink-0 rounded-[3px] border px-4 py-3 text-left transition-colors duration-200 ${i === n ? "border-claret bg-white shadow-[inset_3px_0_0_var(--color-claret)]" : "border-line-soft bg-transparent hover:border-line hover:bg-white/60"}`}>
            <span className={`block text-[14px] font-semibold ${i === n ? "text-ink" : "text-slate-600"}`}>{t.k}</span>
            <span className="mt-1 hidden text-[13px] leading-relaxed text-slate-600 lg:block">{t.d}</span>
          </button>
        ))}
      </div>
      <div id="tour-panel" role="tabpanel" aria-labelledby={`tour-tab-${i}`}>
        <BrowserFrame url={TOUR[i].url}>
          <div className="relative aspect-[1440/900] w-full bg-paper">
            {TOUR.map((t, n) => (
              <Image key={t.src} src={t.src} alt={n === i ? `${t.k} screen` : ""} aria-hidden={n !== i} fill sizes="(min-width: 1024px) 760px, 92vw"
                className={`object-cover object-top transition-opacity duration-500 ease-out motion-reduce:transition-none ${n === i ? "opacity-100" : "opacity-0"}`} />
            ))}
          </div>
        </BrowserFrame>
        <p className="mt-4 text-[14px] leading-relaxed text-slate-600 lg:hidden">{TOUR[i].d}</p>
      </div>
    </div>
  );
}
