// Pure: analysis + settings + corrections + triage log -> everything the dashboard shows.
import { TODAY, addDays, addMonths, addWorkingDays, daysBetween, fmt, nextWorkingDayOnOrAfter } from "./dates";
import type { AppState } from "./state";
import { STATUSES, type Analysis, type Settings, type Status, type ThreadAnalysis } from "./types";

export interface ActionItem {
  key: string; actionKey: ActionKey; company: string; companyId: string | null; contact: string; contactEmail: string; owner: string; ownerName: string;
  status: Status; modelStatus: Status; corrected: boolean; confidence: number; method: string;
  action: string; due: string | null; reason: string; evidence: string; evidenceMsgId: string | null;
  draftKind: "followup" | "reply" | "reconnect" | "intro" | "retry" | "none" | "meeting"; priority: number;
  debtWindow: { date: string; headline: string; amount?: string } | null; wakeUp: boolean; needsReview: boolean;
  extracted: ThreadAnalysis["extracted"]; touches: number; suspicious?: string | null; conflictHold?: string | null; warmRoute?: { firm: string; partner?: string; email?: string; backsLive: number } | null; lastActivity: string; triage?: AppState["triage"][string]; meetingAt?: { start: string; tz: string };
}
const WARMTH: Record<Status, number> = { "Meeting booked": 6, Live: 5, Referred: 4, "Not now": 3, "Awaiting reply": 2, "Bounced/OOO": 1, Declined: 0 };

/** Funding round or finance hire: the triggers that re-open a parked conversation. */
export function isFunding(s?: { type?: string; headline?: string } | null) {
  if (!s) return false;
  if (s.type) return /fund|round|rais|hire|cfo/i.test(s.type);
  return /rais|round|series|seed|appoints .*(cfo|finance)/i.test(s.headline ?? "");
}

export type ActionKey = "follow_up" | "close_or_try_other_contact" | "reply" | "update_crm_stage" | "park_until" | "re_engage" | "add_contact_and_start_thread" | "close_and_suppress" | "fix_address" | "retry_after_return";
const plus = (today: string, n: number) => (n > 0 ? addWorkingDays(today, n) : today);
export function computeAction(t: ThreadAnalysis, status: Status, cfg: Settings, today = TODAY): Pick<ActionItem, "action" | "due" | "reason" | "draftKind" | "priority"> & { key: ActionKey } {
  const lastOut = t.lastOutbound?.slice(0, 10) ?? TODAY;
  const lastIn = (t.lastHumanInbound ?? t.lastInbound ?? t.lastOutbound ?? TODAY).slice(0, 10);
  const ex = t.extracted ?? {};
  // L3: the brief's default table, in code. The model never computes dates or counts.
  switch (status) {
    case "Awaiting reply":
      if (t.touchesSinceReply >= cfg.maxTouches) return { key: "close_or_try_other_contact", action: "Stop chasing: close or try another contact", due: today, reason: `${t.touchesSinceReply} unanswered touches (max ${cfg.maxTouches})`, draftKind: "none", priority: 2 };
      return { key: "follow_up", action: `Send follow-up ${t.touchesSinceReply + 1} of ${cfg.maxTouches}`, due: addWorkingDays(lastOut, cfg.followUpWorkingDays), reason: `No reply since ${fmt(lastOut)} (${t.touchesSinceReply} touch${t.touchesSinceReply === 1 ? "" : "es"} so far)`, draftKind: "followup", priority: 5 };
    case "Live":
      return { key: "reply", action: `Reply to ${t.contactName.split(" ")[0] || "them"}`, due: addWorkingDays(lastIn, cfg.liveReplyWorkingDays), reason: `They replied on ${fmt(lastIn)}; reply within ${cfg.liveReplyWorkingDays} working days`, draftKind: "reply", priority: 9 };
    case "Meeting booked":
      return { key: "update_crm_stage", action: "Prep pack, confirm, update CRM stage", due: plus(today, cfg.meetingCrmUpdateWorkingDays), reason: ex.meetingDate ? `Meeting agreed for ${fmt(ex.meetingDate)}` : "Time agreed or invite sent", draftKind: "meeting", priority: 7 };
    case "Not now": {
      const rev = ex.revisitDate && ex.revisitDate > lastIn ? ex.revisitDate : addDays(lastIn, cfg.notNowDefaultDays);
      return { key: "park_until", action: "Parked: revisit then, or on a funding signal", due: rev, reason: ex.revisitDate ? `They asked us to come back ${fmt(ex.revisitDate)}` : `Deferred on ${fmt(lastIn)}; default revisit after ${cfg.notNowDefaultDays} days`, draftKind: "reconnect", priority: 3 };
    }
    case "Referred":
      return { key: "add_contact_and_start_thread", action: `Add ${ex.referral?.name || "the new contact"} and start a thread`, due: plus(today, cfg.referredStartWorkingDays), reason: `Referred${ex.referral?.role ? " to the " + ex.referral.role : ""}${ex.referral?.email ? " (" + ex.referral.email + ")" : ""}`, draftKind: "intro", priority: 8 };
    case "Declined":
      return { key: "close_and_suppress", action: `Close in CRM; suppress until ${fmt(addMonths(lastIn, cfg.declineSuppressMonths))}`, due: addMonths(lastIn, cfg.declineSuppressMonths), reason: "Clear no", draftKind: "none", priority: 1 };
    case "Bounced/OOO": {
      const bounce = t.messages.some((m) => m.auto === "bounce") && !t.messages.some((m) => m.auto === "ooo" && m.date > (t.messages.filter((x) => x.auto === "bounce").at(-1)?.date ?? ""));
      if (bounce) return { key: "fix_address", action: "Fix the email address", due: plus(today, cfg.bounceFixWorkingDays), reason: "Delivery failed", draftKind: "none", priority: 6 };
      const ret = ex.returnDate ? addWorkingDays(ex.returnDate, cfg.oooRetryWorkingDaysAfterReturn) : today;
      return { key: "retry_after_return", action: "Retry after their return", due: ret < today ? today : ret, reason: ex.returnDate ? `Out of office until ${fmt(ex.returnDate)}` : "Auto-reply, no return date given", draftKind: "retry", priority: 4 };
    }
  }
}

export function buildView(a: Analysis, st: AppState, today = TODAY) {
  const cfg = st.settings;
  const teamName = new Map(a.team.map((t) => [t.email, t.name]));
  const items: ActionItem[] = a.threads.map((t) => {
    const corr = st.corrections[t.key];
    const status = corr?.status ?? t.status;
    const base = computeAction(t, status, cfg);
    const sig = t.signal;
    const fresh = isFunding(sig) && sig && daysBetween(sig.date, today) <= 90 && daysBetween(sig.date, today) >= 0;
    const debtWindow = fresh && status !== "Declined" ? { date: sig!.date, headline: sig!.headline, amount: sig!.amount } : null;
    const stalled = status === "Awaiting reply" && daysBetween((t.lastOutbound ?? today).slice(0, 10), today) >= cfg.stalledDays;
    const afterPark = !!sig && sig.date <= today && sig.date >= (t.lastHumanInbound ?? t.lastOutbound ?? "").slice(0, 10);
    const wakeUp = isFunding(sig) && afterPark && (status === "Not now" || (stalled && daysBetween(sig!.date, today) <= cfg.signalWindowDays));
    let { action, due, reason, draftKind, priority } = base;
    let actionKey: ActionKey = base.key;
    if (wakeUp) { action = "Re-engage now: news since they parked"; due = today; reason = `${sig!.headline} (${fmt(sig!.date)}): good moment to reconnect`; draftKind = "reconnect"; priority = 10; if (status === "Not now") actionKey = "re_engage"; }
    if (debtWindow && !wakeUp) priority += 3;
    const tri = st.triage[t.key];
    if (tri?.kind === "snoozed" && tri.until) due = tri.until;
    const owner = tri?.kind === "reassigned" && tri.to ? tri.to : t.ownerEmail;
    return {
      key: t.key, company: t.companyName, companyId: t.companyId, contact: t.contactName, contactEmail: t.contactEmail, owner, ownerName: teamName.get(owner) ?? owner,
      actionKey, status, modelStatus: t.status, corrected: !!corr, confidence: t.confidence, method: t.method, action, due, reason, evidence: t.evidence, evidenceMsgId: t.evidenceMsgId,
      draftKind, priority, debtWindow, wakeUp, needsReview: !corr && (t.confidence < cfg.reviewConfidenceThreshold || !!t.suspicious), suspicious: t.suspicious ?? null, extracted: t.extracted, touches: t.touchesSinceReply,
      lastActivity: t.messages.at(-1)!.date, triage: tri, meetingAt: status === "Meeting booked" ? meetingAt(t) : undefined,
    };
  });

  // Warm-intro routing: cold or stalled companies, via the VC that backs them
  const coById = new Map(a.companies.map((c) => [c.company_id, c]));
  const liveByFirm = new Map<string, Set<string>>();
  for (const i of items) if ((i.status === "Live" || i.status === "Meeting booked") && i.companyId) for (const inv of coById.get(i.companyId)?.investors ?? []) (liveByFirm.get(inv.firm) ?? liveByFirm.set(inv.firm, new Set()).get(inv.firm)!).add(i.companyId);
  for (const i of items) {
    const cold = (i.status === "Awaiting reply" && (i.touches >= 2 || daysBetween(i.lastActivity.slice(0, 10), today) >= cfg.stalledDays)) || i.status === "Not now" || i.status === "Bounced/OOO";
    const invs = i.companyId ? coById.get(i.companyId)?.investors ?? [] : [];
    if (!cold || !invs.length) continue;
    const best = [...invs].sort((x, y) => (liveByFirm.get(y.firm)?.size ?? 0) - (liveByFirm.get(x.firm)?.size ?? 0))[0];
    i.warmRoute = { ...best, backsLive: liveByFirm.get(best.firm)?.size ?? 0 };
  }

  // L3 conflict rule: if a colleague has a live thread or a booked meeting with this company, do not chase it too
  for (const i of items) {
    if (!i.companyId || (i.status !== "Awaiting reply" && i.status !== "Not now" && i.status !== "Bounced/OOO")) continue;
    const hot = items.find((x) => x.companyId === i.companyId && x.owner !== i.owner && (x.status === "Live" || x.status === "Meeting booked" || x.status === "Referred"));
    if (hot) { i.conflictHold = `${hot.ownerName} has ${hot.status === "Meeting booked" ? "a meeting booked" : hot.status === "Live" ? "a live conversation" : "a referral in progress"} with ${i.company}`; i.action = `Hold: ${hot.ownerName.split(" ")[0]} owns this relationship`; i.reason = i.conflictHold; i.draftKind = "none"; i.priority = 0; i.wakeUp = false; }
  }

  const todayItems = items.filter((i) => i.due && i.due <= today && i.triage?.kind !== "sent" && !i.needsReview && i.status !== "Declined" && !i.conflictHold)
    .sort((x, y) => y.priority - x.priority || (x.due ?? "").localeCompare(y.due ?? ""));

  // Conflicts: one company, more than one person
  const byCo = new Map<string, ActionItem[]>();
  for (const i of items) if (i.companyId) (byCo.get(i.companyId) ?? byCo.set(i.companyId, []).get(i.companyId)!).push(i);
  const conflicts = [...byCo.entries()].filter(([, l]) => new Set(l.map((x) => x.owner)).size > 1).map(([id, l]) => {
    const co = a.companies.find((c) => c.company_id === id);
    const ranked = [...l].sort((x, y) => WARMTH[y.status] - WARMTH[x.status] || (y.lastActivity).localeCompare(x.lastActivity));
    const top = ranked[0];
    const tie = ranked[1] && WARMTH[ranked[1].status] === WARMTH[top.status] && ranked[1].owner !== top.owner;
    const recOwner = tie && co?.owner && l.some((x) => x.owner === co.owner) ? co.owner : top.owner;
    const why = tie && recOwner === co?.owner ? "Both threads equally warm, so the CRM owner keeps it" : `${teamName.get(top.owner) ?? top.owner} has the most advanced thread (${top.status}, last activity ${fmt(top.lastActivity)})`;
    return { companyId: id, company: co?.name ?? top.company, crmOwner: co?.owner ?? "", threads: l.map((x) => ({ key: x.key, owner: x.owner, ownerName: x.ownerName, status: x.status, last: x.lastActivity })), recommendedOwner: recOwner, recommendedOwnerName: teamName.get(recOwner) ?? recOwner, why,
      handover: l.filter((x, i) => x.owner !== recOwner && l.findIndex((y) => y.owner === x.owner) === i).map((x) => ({ to: x.owner, toName: x.ownerName, note: handoverNote(x.ownerName, teamName.get(recOwner) ?? recOwner, co?.name ?? x.company, ranked.find((y) => y.owner === recOwner) ?? top) })) };
  });

  // Missed money: said Not now, nobody followed up, then they raised
  const missed = a.threads.filter((t) => {
    const s = st.corrections[t.key]?.status ?? t.status;
    if (s !== "Not now" || !t.lastHumanInbound || !isFunding(t.signal)) return false;
    // L3: nobody at the firm emailed this company after their "not now", and the raise came after it
    const after = a.threads.some((x) => x.companyId === t.companyId && x.messages.some((m) => m.outbound && m.date > t.lastHumanInbound!));
    return !after && t.signal!.date >= t.lastHumanInbound.slice(0, 10);
  }).map((t) => ({ key: t.key, company: t.companyName, owner: teamName.get(t.ownerEmail) ?? t.ownerEmail, parkedOn: t.lastHumanInbound!.slice(0, 10), raisedOn: t.signal!.date, headline: t.signal!.headline, amount: t.signal!.amount, evidence: t.evidence }));

  // Evaluation on labelled threads
  const pred = new Map(a.threads.map((t) => [t.key, t]));
  const evalRows = a.labels.map((l) => {
    const t = pred.get(l.key) ?? a.threads.find((x) => x.messages.some((m) => m.id === l.key || m.conversationId === l.key));
    const baseline: Status | null = t ? (t.messages.at(-1)!.outbound ? "Awaiting reply" : "Live") : null;
    return { key: l.key, expected: l.status, ours: t?.status ?? null, corrected: t ? st.corrections[t.key]?.status ?? null : null, baseline, company: t?.companyName ?? "?", evidence: t?.evidence ?? "", confidence: t?.confidence ?? 0 };
  });
  const n = evalRows.length || 1;
  const confusion: Record<string, Record<string, number>> = {};
  for (const s of STATUSES) { confusion[s] = {}; for (const p of [...STATUSES, "missing"]) confusion[s][p] = 0; }
  for (const r of evalRows) confusion[r.expected][r.ours ?? "missing"]++;
  const evaluation = {
    n: evalRows.length, ours: evalRows.filter((r) => r.ours === r.expected).length / n, baseline: evalRows.filter((r) => r.baseline === r.expected).length / n,
    withCorrections: evalRows.filter((r) => (r.corrected ?? r.ours) === r.expected).length / n,
    confusion, misses: evalRows.filter((r) => r.ours !== r.expected), rows: evalRows,
  };

  // Weekly digest and metrics
  const wk0 = addDays(today, -7), wk1 = addDays(today, -14);
  const inWeek = (d: string | null | undefined, from: string, to: string) => !!d && d.slice(0, 10) > from && d.slice(0, 10) <= to;
  const byStatusWeek = STATUSES.map((s) => ({ status: s, thisWeek: items.filter((i) => i.status === s && inWeek(i.lastActivity, wk0, today)).length, lastWeek: items.filter((i) => i.status === s && inWeek(i.lastActivity, wk1, wk0)).length }));
  const perPerson = a.team.map((m) => {
    const mine = a.threads.filter((t) => t.ownerEmail === m.email);
    const replied = mine.filter((t) => t.lastHumanInbound).length;
    const fuSent = mine.reduce((n, t) => n + t.messages.filter((x, k) => x.outbound && x.from === m.email && k > 0 && inWeek(x.date, wk0, today)).length, 0);
    const fuDue = items.filter((i) => i.owner === m.email && i.draftKind === "followup" && i.due && i.due <= today).length;
    const marked = Object.values(st.triage).filter((x) => x.kind === "sent" && x.by === m.email).length;
    return { name: m.name, email: m.email, threads: mine.length, replyRate: mine.length ? replied / mine.length : 0, followUpsDone: fuSent + marked, followUpsDue: fuDue, meetings: items.filter((i) => i.owner === m.email && i.status === "Meeting booked").length };
  });
  const meetingsThisWeek = items.filter((i) => i.status === "Meeting booked" && inWeek(i.lastActivity, wk0, today));
  const revived = items.filter((i) => i.wakeUp || (i.debtWindow && (i.status === "Not now" || i.status === "Awaiting reply")));
  const tot = perPerson.reduce((x, p) => ({ done: x.done + p.followUpsDone, due: x.due + p.followUpsDue }), { done: 0, due: 0 });
  const digest = [`Subject: Outreach weekly digest, week to ${fmt(today)}`, "", "Hi team,", "",
    `This week: ${meetingsThisWeek.length} meeting${meetingsThisWeek.length === 1 ? "" : "s"} booked${meetingsThisWeek.length ? " (" + meetingsThisWeek.map((x) => x.company).join(", ") + ")" : ""}, ${items.filter((i) => i.status === "Live").length} live conversations, ${tot.done} follow-ups sent against ${tot.due} due.`,
    revived.length ? `Funding signals woke up ${revived.length} compan${revived.length === 1 ? "y" : "ies"}: ${revived.slice(0, 4).map((x) => x.company).join(", ")}.` : "",
    missed.length ? `${missed.length} parked compan${missed.length === 1 ? "y" : "ies"} raised after nobody followed up: ${missed.map((x) => x.company).join(", ")}.` : "",
    conflicts.length ? `${conflicts.length} compan${conflicts.length === 1 ? "y is" : "ies are"} being contacted by more than one of us; suggested owners are in the Conflicts view.` : "",
    "", "Reply rate by person: " + perPerson.map((p) => `${p.name.split(" ")[0]} ${Math.round(p.replyRate * 100)}%`).join(", ") + ".", "", "Thanks"].filter((x, n, arr) => x !== "" || arr[n - 1] !== "").join("\n");
  const weekly = { byStatusWeek, perPerson, meetingsThisWeek: meetingsThisWeek.map((x) => ({ key: x.key, company: x.company, owner: x.ownerName })), revived: revived.map((x) => ({ key: x.key, company: x.company, reason: x.reason })), followUps: tot, digest };

  const counts: Record<string, number> = {}; for (const s of STATUSES) counts[s] = items.filter((i) => i.status === s).length;
  const review = items.filter((i) => i.needsReview).sort((x, y) => Number(!!y.suspicious) - Number(!!x.suspicious) || x.confidence - y.confidence);
  return { items, todayItems, conflicts, missed, evaluation, counts, weekly, review };
}

const PHRASE: Record<string, string> = { "Meeting booked": "we have a meeting booked", Live: "they are actively replying to me", Referred: "they have referred me to a colleague", "Not now": "they asked me to come back later", "Awaiting reply": "I am waiting on their reply", "Bounced/OOO": "my last email bounced or hit an out-of-office", Declined: "they declined" };
/** Local meeting start for the calendar: the Graph invite's start if present, else the agreed date plus a time found in the evidence. */
function meetingAt(t: ThreadAnalysis): { start: string; tz: string } | undefined {
  const inv = [...t.messages].reverse().find((m) => m.meeting?.start);
  if (inv?.meeting) return { start: inv.meeting.start.slice(0, 16), tz: inv.meeting.tz || "Europe/London" };
  const d = t.extracted.meetingDate;
  if (!d) return undefined;
  const tm = (t.evidence || "").match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  return { start: tm ? `${d}T${tm[1].padStart(2, "0")}:${tm[2]}` : d, tz: "Europe/London" };
}

export function handoverNote(fromName: string, toName: string, company: string, mine: { status: string; contact: string; lastActivity: string }) {
  return `Hi ${fromName.split(" ")[0]}, quick one on ${company}: we have both been in touch. With ${mine.contact || "their team"}, ${PHRASE[mine.status] ?? mine.status.toLowerCase()} (last activity ${fmt(mine.lastActivity)}), so I suggest I stay the single point of contact and you pause your sequence. I will keep you posted. Thanks, ${toName.split(" ")[0]}`;
}

/** Spoken briefing: under 45 s. Max about 95 words / 600 characters, a summary not a list. */
export function briefing(name: string, mine: ActionItem[], missedCount: number) {
  const first = name.split(" ")[0];
  const short = (i: ActionItem) => {
    if (i.wakeUp || i.debtWindow) return `${i.company}, they just raised, so the debt window is open`;
    if (i.status === "Live") return `${i.company}, they replied and are waiting on you`;
    if (i.status === "Meeting booked") return `${i.company}, meeting to prep, the pack is ready`;
    if (i.status === "Referred") return `${i.company}, intro to ${i.extracted.referral?.name ?? "a new contact"}`;
    if (i.status === "Bounced/OOO") return `${i.company}, fix or retry the address`;
    return `${i.company}, follow-up ${Math.min(i.touches + 1, 3)} is due`;
  };
  const top = mine.slice(0, 3).map(short);
  const parts = [`Good morning ${first}.`, mine.length ? `You have ${mine.length} action${mine.length === 1 ? "" : "s"} today.` : "Nothing is due today."];
  if (top.length) parts.push(`Start with ${top[0]}.`);
  if (top[1]) parts.push(`Then ${top.slice(1).join("; and ")}.`);
  if (missedCount) parts.push(`Team-wide, ${missedCount} parked compan${missedCount === 1 ? "y has" : "ies have"} raised since we last spoke.`);
  parts.push("Drafts are ready for your approval.");
  const fits = (p: string[]) => { const t = p.join(" "); return t.length <= 600 && t.split(/\s+/).length <= 95; };
  while (!fits(parts) && parts.length > 4) parts.splice(parts.length - 2, 1);
  let text = parts.join(" ");
  while (!fits([text])) text = text.split(/\s+/).slice(0, 90).join(" ").replace(/[,;.]?$/, ".");
  return text;
}
