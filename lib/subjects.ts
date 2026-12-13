// Subject-line styles: deterministic rules, historical reply rates on this mailbox, and an A/B pick for new-thread drafts.
import type { Analysis, ThreadAnalysis } from "./types";

export type StyleId = "company" | "product" | "signal" | "question" | "number" | "warm" | "generic" | "short" | "long";
export const STYLE_LABEL: Record<StyleId, string> = {
  company: "Names the company", product: "Says venture debt or financing", signal: "Mentions their raise", question: "Asks a question",
  number: "Has a number or amount", warm: "Warm intro or mutual contact", generic: "Generic (Introduction, Quick intro)", short: "Short (under 6 words)", long: "Long (6+ words)",
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

export function classify(subject: string, company: string): StyleId[] {
  const s = subject.replace(/^(re|fw|fwd):\s*/i, "").trim(); const n = norm(s);
  const co = norm(company).replace(/\b(gmbh|ltd|ab|bv|sas|sa|ag|limited|plc)\b/g, "").trim();
  const out: StyleId[] = [];
  const hasCo = !!co && n.includes(co);
  if (hasCo) out.push("company");
  if (/venture debt|financing|debt|growth capital facility|credit/.test(n.replace(/ashbrook growth capital/g, ""))) out.push("product");
  if (/series [a-e]|seed|raise|round|congrat|funding/.test(n)) out.push("signal");
  if (s.includes("?")) out.push("question");
  if (/\d|€|£|\$/.test(s)) out.push("number");
  if (/intro via|via |mutual|referred|recommended|suggested|introduc(ed|tion) from|friend/.test(n)) out.push("warm");
  if (!hasCo && /^(introduction|quick intro|quick question|hello|intro|catching up)\b/.test(n)) out.push("generic");
  out.push(s.split(/\s+/).filter(Boolean).length < 6 ? "short" : "long");
  return out;
}

export type Group = { style: StyleId; label: string; n: number; replied: number; meetings: number; replyRate: number; meetingRate: number; lowSample: boolean };
export type SubjectStats = { unused: string[]; threads: number; overallReplyRate: number; groups: Group[]; ab: { a: StyleId; b: StyleId; nA: number; nB: number; rateA: number; rateB: number; z: number; p: number; significant: boolean; note: string } | null; basis: string };

const firstOut = (t: ThreadAnalysis) => t.messages.find((m) => m.outbound && !m.auto);
const replied = (t: ThreadAnalysis) => t.messages.some((m) => !m.outbound && !m.auto);
// Normal CDF (Abramowitz and Stegun 7.1.26), for the two-proportion z-test.
function phi(z: number) { const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2); const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(z * z) / 2); return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; }
export function twoProp(x1: number, n1: number, x2: number, n2: number) {
  const p = (x1 + x2) / (n1 + n2); const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  const z = se ? (x1 / n1 - x2 / n2) / se : 0; return { z, p: 2 * (1 - phi(Math.abs(z))) };
}

let memo: { key: string; v: SubjectStats } | null = null;
export function subjectStats(a: Analysis): SubjectStats {
  if (memo?.key === a.generatedAt) return memo.v;
  const rows = a.threads.map((t) => { const o = firstOut(t); return o ? { t, styles: classify(o.subject, t.companyName), r: replied(t), m: t.status === "Meeting booked" } : null; }).filter(Boolean) as { t: ThreadAnalysis; styles: StyleId[]; r: boolean; m: boolean }[];
  const groups: Group[] = (Object.keys(STYLE_LABEL) as StyleId[]).map((style) => {
    const g = rows.filter((x) => x.styles.includes(style)); const n = g.length; const rr = g.filter((x) => x.r).length; const mm = g.filter((x) => x.m).length;
    return { style, label: STYLE_LABEL[style], n, replied: rr, meetings: mm, replyRate: n ? rr / n : 0, meetingRate: n ? mm / n : 0, lowSample: n < 10 };
  }).filter((g) => g.n > 0).sort((x, y) => y.replyRate - x.replyRate);
  // A/B: the two best content styles with n >= 10, compared on threads in exactly one of the two groups.
  const cand = groups.filter((g) => !g.lowSample && g.style !== "short" && g.style !== "long");
  let ab: SubjectStats["ab"] = null;
  // The real choice a banker makes: name the company, or send a generic "Introduction". These two never overlap.
  const pair = ["company", "generic"].map((st) => cand.find((g) => g.style === st));
  const top = pair[0] && pair[1] ? pair[0] : cand[0];
  const other = pair[0] && pair[1] ? pair[1] : cand.find((g) => g.style !== top?.style);
  if (top && other && other.style !== top.style) {
    const A = rows.filter((x) => x.styles.includes(top.style) && !x.styles.includes(other.style)); const B = rows.filter((x) => x.styles.includes(other.style) && !x.styles.includes(top.style));
    if (A.length && B.length) {
      const xa = A.filter((x) => x.r).length, xb = B.filter((x) => x.r).length; const { z, p } = twoProp(xa, A.length, xb, B.length);
      const significant = p < 0.05;
      ab = { a: top.style, b: other.style, nA: A.length, nB: B.length, rateA: xa / A.length, rateB: xb / B.length, z, p, significant,
        note: significant ? `The difference is statistically significant (p = ${p.toFixed(3)}), on historical data only; subjects were not randomly assigned, so other factors (banker, sector, timing) may explain part of it.` : `Not statistically significant (p = ${p.toFixed(2)}): this mailbox is too small to say one style is better. Treat it as a hypothesis for a live A/B test.` };
    }
  }
  const unused = (Object.keys(STYLE_LABEL) as StyleId[]).filter((st) => !groups.some((g) => g.style === st)).map((st) => STYLE_LABEL[st]);
  const v: SubjectStats = { unused, threads: rows.length, overallReplyRate: rows.filter((x) => x.r).length / (rows.length || 1), groups, ab, basis: "Historical reply rate on this mailbox: a thread counts as replied if any human (not an auto-reply or bounce) wrote back. Styles overlap, so one subject can sit in several groups." };
  memo = { key: a.generatedAt, v };
  return v;
}

/** Deterministic hook templates: each subject is built around one true fact (round and amount, new finance hire, or the referrer). */
export function hookSubjects(co: string, h: string, date: string, referrer?: string | null): { venture: string; company: string; hook: string } {
  const pos = co.endsWith("s") ? `${co}'` : `${co}'s`;
  const round = h.match(/\b(Series [A-E]|seed)\b/i)?.[0]?.replace(/^seed$/i, "seed round");
  const amt = h.match(/[€£$]\s?\d+(?:\.\d+)?\s?(m|bn)\b/i)?.[0]?.replace(/(\d+)\.\d+/, "$1").replace(/\s/g, "");
  const hire = h.replace(/Chief Financial Officer/i, "CFO").match(/appoints (.+?) as (.+)$/i);
  const firstName = referrer?.split(" ")[0];
  if (referrer) return { venture: `${firstName} suggested we speak: venture debt for ${co}`, company: `${co} + Ashbrook, via ${firstName}`, hook: `Referred by ${referrer}` };
  if (hire) return { venture: `Welcome, ${hire[1].split(" ")[0]}: debt options for ${co}`, company: `${pos} new ${hire[2].replace(/^(a|the)\s/i, "")}: venture debt intro`, hook: `${hire[1]} hired as ${hire[2]}, ${shortDate(date)}` };
  if (round) return { venture: `Venture debt after ${pos} ${amt ? amt + " " : ""}${round}`, company: `${pos} ${round}: extending runway, no dilution`, hook: `${round}${amt ? " " + amt : ""}, ${shortDate(date)}` };
  return { venture: `Venture debt for ${co}`, company: `${co} + Ashbrook Growth Capital`, hook: "" };
}

/** Two subject options for a NEW thread, built from the two best-performing applicable styles,
 * each written around one true fact from the thread (deterministic templates, no LLM). */
export type HookCtx = { signal?: { headline: string; date: string; type?: string } | null; referrer?: string | null; referral?: string | null };
const shortDate = (d: string) => new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export function subjectOptions(a: Analysis, t: ThreadAnalysis, ctx: HookCtx) {
  const stats = subjectStats(a);
  const o = hookSubjects(t.companyName, ctx.signal?.headline ?? "", ctx.signal?.date ?? "", ctx.referrer);
  const make: Partial<Record<StyleId, string>> = { product: o.venture, company: o.company, generic: "Introduction: Ashbrook Growth Capital" };
  const pick = stats.groups.filter((g) => make[g.style]).slice(0, 2);
  return pick.map((g, i) => ({ id: i === 0 ? "A" : "B", style: g.style, subject: make[g.style]!, hook: g.style === "generic" ? "" : o.hook, tag: `${g.label}: historical reply rate ${Math.round(g.replyRate * 100)}% (n=${g.n})${g.lowSample ? ", low sample" : ""}` }));
}
