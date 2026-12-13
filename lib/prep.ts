import { newText } from "./analyse";
import { TODAY } from "./dates";
import { llmJson } from "./llm";
import type { Analysis } from "./types";
const SCHEMA = { type: "object", additionalProperties: false, required: ["startLocal", "durationMinutes", "timezone", "timezoneClear", "attendees", "callLink", "location", "storySoFar", "questions", "needsTimeConfirmation"],
  properties: { startLocal: { type: ["string", "null"], description: "YYYY-MM-DDTHH:MM local time of the agreed meeting" }, durationMinutes: { type: "number" }, timezone: { type: "string", description: "IANA tz, default Europe/London" }, timezoneClear: { type: "boolean" }, needsTimeConfirmation: { type: "boolean", description: "true if no exact time is agreed yet" },
    attendees: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "email"], properties: { name: { type: "string" }, email: { type: ["string", "null"] } } } },
    callLink: { type: ["string", "null"] }, location: { type: ["string", "null"] }, storySoFar: { type: "string", description: "3 short sentences" }, questions: { type: "array", items: { type: "string" } } } };

export async function prepPack(a: Analysis, key: string) {
  const t = a.threads.find((x) => x.key === key);
  if (!t) return { error: "not found" };
  const co = a.companies.find((c) => c.company_id === t.companyId);
  const sigs = a.signals.filter((s) => (co && (s.domain === co.domain || s.company.toLowerCase().includes(co.name.toLowerCase()))) || s.id === t.signal?.id);
  const transcript = t.messages.map((m) => `[${m.date.slice(0, 16)}] ${m.outbound ? "US" : "THEM"} ${m.fromName} <${m.from}> to ${m.to.join(", ")}: ${newText(m.body).slice(0, 800)}`).join("\n---\n");
  const crm = co ? JSON.stringify(co.raw ?? co).slice(0, 1500) : "unknown";
  let x: any;
  try {
    x = await llmJson({ system: `You prepare a banker at a venture debt lender for a first meeting with a VC-backed company. Today is ${TODAY}; the lender is in London. Extract the agreed meeting from the thread and write a short prep pack. If the time zone is not stated and the company may be outside the UK, set timezoneClear=false. If no exact time is agreed ("let's find time next week"), set needsTimeConfirmation=true and startLocal=null. Questions: 3 to 5 sharp venture debt diligence questions specific to this company (runway, revenue, round, use of funds, covenants). No em dashes.`,
      user: `CRM RECORD:\n${crm}\n\nSIGNALS:\n${sigs.map((s) => `${s.date} ${s.headline}`).join("\n") || "none"}\n\nTHREAD:\n${transcript}`, schema: SCHEMA, model: process.env.KIT_DRAFT_MODEL || process.env.KIT_CLI_MODEL || "opus" });
  } catch (e) {
    x = { startLocal: t.extracted?.meetingDate ? t.extracted.meetingDate + "T10:00" : null, durationMinutes: 30, timezone: "Europe/London", timezoneClear: false, needsTimeConfirmation: !t.extracted?.meetingDate, attendees: [{ name: t.contactName, email: t.contactEmail }], callLink: null, location: null, storySoFar: t.evidence, questions: ["What is your current runway and monthly burn?", "What is ARR today and growth over the last 12 months?", "When is the next equity round planned, and with whom?", "What would a debt facility fund?"] };
  }
  return ({ ...x, company: co ? { name: co.name, stage: co.stage, sector: co.sector, owner: co.owner, raw: co.raw } : { name: t.companyName }, signals: sigs, emails: t.messages.map((m) => ({ id: m.id, date: m.date, fromName: m.fromName, outbound: m.outbound, preview: newText(m.body).slice(0, 160) })), owner: t.ownerName, ownerEmail: t.ownerEmail, contact: t.contactName });
}
