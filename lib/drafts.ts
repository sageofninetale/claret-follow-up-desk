import { newText } from "./analyse";
import { TODAY, fmt } from "./dates";
import { llmJson } from "./llm";
import { DATA_RULE, asData, checkDraft, stopReason, type DraftContext } from "./guards";
import { DEFAULT_SETTINGS, type Analysis, type ThreadAnalysis } from "./types";

const SCHEMA = { type: "object", additionalProperties: false, required: ["subject", "body"], properties: { subject: { type: "string" }, body: { type: "string" } } };

function styleExamples(a: Analysis, t: ThreadAnalysis, owner: string) {
  return a.threads.filter((x) => x.key !== t.key).flatMap((x) => x.messages.filter((m) => m.outbound && m.from === owner)).slice(-3).map((m) => newText(m.body).slice(0, 700));
}

export async function draft(a: Analysis, t: ThreadAnalysis, kind: string, owner: string, ownerName: string) {
  const first = ownerName.split(" ")[0];
  const ref = t.extracted?.referral;
  const transcript = t.messages.slice(-4).map((m) => `[${m.date.slice(0, 10)}] ${m.outbound ? "US " + m.fromName : m.fromName}:\n${asData(newText(m.body).slice(0, 700))}`).join("\n---\n");
  const co = a.companies.find((c) => c.company_id === t.companyId);
  const inv = co?.investors?.[0];
  const recipientName = kind === "intro" ? ref?.name ?? "" : kind === "warmintro" ? inv?.partner ?? "" : t.contactName;
  const ctx: DraftContext = {
    status: t.status, touches: t.touchesSinceReply, maxTouches: DEFAULT_SETTINGS.maxTouches, kind,
    isBounce: t.status === "Bounced/OOO" && t.messages.some((m) => m.auto === "bounce"),
    optedOut: t.messages.some((m) => !m.outbound && /(remove (us|me)|unsubscribe|do not contact|don't contact|stop emailing)/i.test(newText(m.body))),
    recipientName, recipientEmail: kind === "intro" ? ref?.email : kind === "warmintro" ? inv?.email : t.contactEmail, companyName: t.companyName,
    // L4 provenance: the only sources a draft may draw facts from
    sourceText: [t.messages.map((m) => `${m.subject} ${m.date.slice(0, 10)} ${fmt(m.date)} ${m.body}`).join(" "), JSON.stringify(co?.raw ?? co ?? {}), a.signals.filter((x) => x.id === t.signal?.id || (co && x.domain === co.domain)).map((x) => `${x.headline} ${x.amount ?? ""} ${x.date} ${fmt(x.date)}`).join(" "), ownerName, t.companyName, TODAY, fmt(TODAY)].join(" "),
    otherCompanyNames: a.companies.filter((c) => c.company_id !== t.companyId).map((c) => c.name),
  };
  const stop = stopReason(ctx);
  if (stop) return { blocked: true, reason: stop, subject: "", body: "", source: "stop-list", styleExamples: 0, checks: [] };
  const goal: Record<string, string> = {
    followup: "A short, polite follow-up nudge that references our earlier email (mention its topic and date). Offer a 20 minute call.",
    reply: "Reply to their latest message and answer or move forward what they asked. Offer two concrete call slots next week if a call fits.",
    reconnect: `Reconnect after they parked the conversation. ${t.signal ? `Reference this news warmly and specifically: "${t.signal.headline}" (${fmt(t.signal.date)}). Venture debt is typically raised alongside or just after an equity round, so frame it as good timing to extend runway without more dilution.` : "Reference their timing note."}`,
    intro: `A first email to ${ref?.name ?? "the referred person"}${ref?.role ? " (" + ref.role + ")" : ""}, saying ${t.contactName} pointed us to them, and what we do. Keep it short.`,
    retry: "A short retry after their out-of-office, referencing the earlier email.",
    warmintro: `Not to the company: a short, friendly intro request to ${a.companies.find((c) => c.company_id === t.companyId)?.investors?.[0]?.partner ?? "the VC partner"} at ${a.companies.find((c) => c.company_id === t.companyId)?.investors?.[0]?.firm ?? "their investor"}, who backs ${t.companyName}. Ask if they would introduce us to ${t.contactName}; say in one line why venture debt could help a portfolio company now. Under 90 words.`,
    meeting: "A short confirmation of the agreed meeting time, with a one-line agenda.",
  };
  const examples = styleExamples(a, t, owner);
  const systemBase = `You write outreach emails for ${ownerName}, a banker at a venture debt lender (Ashbrook Growth Capital). Write in their tone, matching the style examples (greeting, length, sign-off "${first}"). Under 110 words. Polite, specific, no hype, no em dashes, no placeholders like [Name]. Today is ${TODAY}. A human reviews every email before it is sent. Only use facts (numbers, dates, names, amounts) that appear in the thread or the news given; never quote loan terms, rates or amounts, and never promise or guarantee anything. ${DATA_RULE}`;
  const system = systemBase;
  const user = `STYLE EXAMPLES (their previous sent emails):\n${examples.map((e, i) => `Example ${i + 1}:\n${e}`).join("\n\n") || "(none)"}\n\nTHREAD with ${t.contactName} at ${t.companyName}:\n${transcript}\n\nTASK: ${goal[kind] ?? goal.followup}\nReturn subject and body.`;
  try {
    const model = process.env.KIT_DRAFT_MODEL || process.env.KIT_CLI_MODEL || "opus";
    let out = await llmJson<{ subject: string; body: string }>({ system, user, schema: SCHEMA, model });
    let checks = checkDraft(out, ctx);
    let regenerated = false;
    // L5 verifier: one regeneration with the failure reasons attached
    if (checks.some((c) => !c.ok)) {
      const why = checks.filter((c) => !c.ok).map((c) => `${c.label}: ${c.detail}`).join("; ");
      out = await llmJson<{ subject: string; body: string }>({ system, user: `${user}\n\nYOUR PREVIOUS DRAFT FAILED THESE CHECKS, FIX THEM: ${why}\nPrevious draft:\n${out.body}`, schema: SCHEMA, model });
      checks = checkDraft(out, ctx); regenerated = true;
    }
    return { ...out, body: withSignature(out.body, a, owner), source: "llm", styleExamples: examples.length, checks, regenerated, to: ctx.recipientEmail };
  } catch {
    const to = kind === "intro" ? (ref?.name ?? "there").split(" ")[0] : t.contactName.split(" ")[0];
    const lastOut = t.lastOutbound ? fmt(t.lastOutbound) : "recently";
    const body = kind === "reconnect" && t.signal
      ? `Hi ${to},\n\nCongratulations on the news: ${t.signal.headline}. When we spoke you mentioned timing was not right; a fresh round is often the best moment to add a debt facility and extend runway without more dilution.\n\nWould a 20 minute call in the next two weeks be useful?\n\nBest,\n${first}`
      : kind === "intro" ? `Hi ${to},\n\n${t.contactName} kindly suggested I get in touch. I look after venture debt at Ashbrook Growth Capital, and we work with VC-backed companies like ${t.companyName} to extend runway between rounds.\n\nWould you be open to a short call?\n\nBest,\n${first}`
      : `Hi ${to},\n\nI wanted to follow up on my note from ${lastOut} about growth capital for ${t.companyName}. Happy to work around your diary for a 20 minute call.\n\nBest,\n${first}`;
    const out = { subject: `RE: ${t.subject}`, body };
    return { ...out, body: withSignature(out.body, a, owner), source: "template", styleExamples: examples.length, checks: checkDraft(out, ctx), regenerated: false, to: ctx.recipientEmail };
  }
}

/** Appends the sender's signature from team.json (title, phone, address) after the sign-off, once. */
function withSignature(raw: string, a: Analysis, owner: string) {
  // Paragraph tidy: style examples come from HTML, so the model sometimes writes "\n " between paragraphs
  const body = raw.replace(/\r/g, "").replace(/\n[ \t]+/g, "\n\n").replace(/\n{3,}/g, "\n\n").replace(/(Best|Regards|Kind regards|With best regards|Warm regards|Best regards|Cheers|Thanks|BR),\n\n/g, "$1,\n");
  const sig = a.team.find((m) => m.email === owner)?.signature;
  if (!sig) return body;
  const lines = sig.split("\n");
  const rest = lines.slice(1).join("\n");
  if (!rest || body.includes(lines[1] ?? "~~")) return body;
  return `${body.trimEnd()}\n\n${lines[0]}\n${rest}`;
}
