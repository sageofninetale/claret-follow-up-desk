// THE data adapter. Every loader lives here. Switching from the fixture to the real files = DATA_DIR.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { STATUSES, type Company, type Label, type Msg, type Signal, type Status, type TeamMember } from "./types";

const ROOT = process.cwd();
export const REAL_DIR = path.join(ROOT, "..", "briefs", "data");
export const FIXTURE_DIR = path.join(ROOT, "fixtures");
export const DATA_POINTER = path.join(ROOT, "cache", "data-dir.txt");
export function dataDir(): string {
  if (process.env.CLARET_DATA_DIR) return process.env.CLARET_DATA_DIR;
  if (existsSync(DATA_POINTER)) { const p = readFileSync(DATA_POINTER, "utf8").trim(); if (p && existsSync(path.join(p, "mailbox.json"))) return p; }
  return existsSync(path.join(REAL_DIR, "mailbox.json")) && existsSync(path.join(REAL_DIR, "crm_export.json")) ? REAL_DIR : FIXTURE_DIR;
}
const read = (f: string) => { const p = path.join(dataDir(), f); return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null; };
const arr = (x: unknown, ...keys: string[]): Record<string, any>[] => {
  if (Array.isArray(x)) return x;
  if (x && typeof x === "object") for (const k of [...keys, "value", "items", "data", "records"]) if (Array.isArray((x as any)[k])) return (x as any)[k];
  return [];
};
const s = (v: unknown) => (v == null ? "" : String(v));
const lower = (v: unknown) => s(v).trim().toLowerCase();

export function normStatus(v: unknown): Status | null {
  const t = lower(v).replace(/[_-]/g, " ").replace(/\s*\/\s*/g, "/").replace(/\s+/g, " ");
  if (!t) return null;
  for (const st of STATUSES) if (lower(st) === t) return st;
  if (t.includes("await") || t.includes("no reply") || t.includes("waiting")) return "Awaiting reply";
  if (t.includes("meeting")) return "Meeting booked";
  if (t.includes("not now") || t.includes("defer") || t.includes("later")) return "Not now";
  if (t.includes("refer")) return "Referred";
  if (t.includes("declin") || t === "no") return "Declined";
  if (t === "bounced/ooo" || t.includes("bounce") || t.includes("ooo") || t.includes("out of office") || t.includes("auto")) return "Bounced/OOO";
  if (t.includes("live") || t.includes("replied") || t.includes("engaged")) return "Live";
  return null;
}

export function loadTeam(): TeamMember[] {
  return arr(read("team.json"), "users", "team", "members", "people").map((r, i) => ({
    id: s(r.id ?? r.user_id ?? r.member_id ?? `u${i + 1}`), name: s(r.name ?? r.full_name ?? r.displayName),
    email: lower(r.email ?? r.mail ?? r.address ?? r.userPrincipalName), role: s(r.role ?? r.title ?? r.jobTitle),
    signature: s(r.signature ?? ""), knowsVcPartners: arr(r.knows_vc_partners ?? []).map((k) => ({ vcId: s(k.vc_id), partner: s(k.partner_name), strength: s(k.strength) })),
  }));
}
export function loadVcFirms(): { id: string; name: string; domain: string; partners: { name: string; email: string; title: string }[] }[] {
  return arr(read("team.json"), "vc_firms").map((v) => ({ id: s(v.vc_id ?? v.id), name: s(v.name), domain: lower(v.domain), partners: arr(v.partners ?? []).map((p) => ({ name: s(p.name), email: lower(p.email), title: s(p.title) })) }));
}

export function loadCompanies(): Company[] {
  const teamById = new Map(loadTeam().map((t) => [t.id, t.email]));
  const vcs = new Map(loadVcFirms().map((v) => [v.id, v]));
  const rows = arr(read("crm_export.json"), "companies", "accounts").map((r, i) => {
    const rawContacts = arr(r.contacts ?? r.people ?? (r.contact ? [r.contact] : []));
    const contacts = rawContacts.map((c) => ({ name: s(c.name ?? c.full_name ?? [c.first_name, c.last_name].filter(Boolean).join(" ")), email: lower(c.email ?? c.address), title: s(c.title ?? c.role ?? c.job_title) }));
    if (!contacts.length && (r.contact_email || r.contact_name)) contacts.push({ name: s(r.contact_name), email: lower(r.contact_email), title: s(r.contact_title) });
    let domain = lower(r.domain ?? r.website ?? r.email_domain).replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    if (!domain && contacts[0]?.email) domain = contacts[0].email.split("@")[1] ?? "";
    const invIds = arr(r.investor_ids ?? []).map((x) => String(x));
    if (invIds.length && vcs.size) {
      const lead = (r.last_round as any)?.lead_investor_id;
      r.investors = [...invIds].sort((x, y) => Number(y === lead) - Number(x === lead)).map((id) => { const v = vcs.get(id); return v ? { firm: v.name, partner: v.partners[0]?.name, email: v.partners[0]?.email, vcId: id } : { firm: id }; });
    }
    const invRaw = r.investors ?? r.vc_investors ?? r.backers ?? r.lead_investors ?? r.lead_investor ?? r.investor ?? r.vc ?? r.vcs ?? [];
    const investors = (Array.isArray(invRaw) ? invRaw : String(invRaw).split(/[;,]/)).map((x: any) => typeof x === "string" ? { firm: x.trim() } : { firm: s(x.firm ?? x.name ?? x.fund ?? x.investor), partner: s(x.partner ?? x.partner_name ?? x.contact ?? "") || undefined, email: lower(x.email ?? x.partner_email ?? "") || undefined }).filter((x: any) => x.firm);
    return { investors, company_id: s(r.company_id ?? r.id ?? r.crm_id ?? `C${i + 1}`), name: s(r.name ?? r.company ?? r.company_name), domain, owner: teamById.get(s(r.owner_id)) ?? lower(r.owner ?? r.owner_email ?? r.relationship_owner), stage: s(r.crm_stage ?? r.stage ?? r.status ?? r.pipeline_stage), sector: s(r.sector ?? r.industry), contacts, raw: r };
  });
  // Duplicate CRM companies with the same domain: keep the first, merge contacts
  const byDomain = new Map<string, Company>();
  const out: Company[] = [];
  for (const c of rows) {
    const prev = c.domain ? byDomain.get(c.domain) : undefined;
    if (prev) { for (const x of c.contacts) if (!prev.contacts.some((y) => y.email === x.email)) prev.contacts.push(x); (prev as any).duplicateIds = [...((prev as any).duplicateIds ?? []), c.company_id]; continue; }
    if (c.domain) byDomain.set(c.domain, c);
    out.push(c);
  }
  return out;
}

export function loadSignals(): Signal[] {
  return arr(read("signals.json"), "signals", "events").map((r, i) => ({
    id: s(r.signal_id ?? r.id ?? `S${i + 1}`), company: s(r.company ?? r.company_name ?? r.name), domain: lower(r.domain ?? r.company_domain) || undefined,
    date: s(r.date ?? r.published ?? r.event_date ?? r.announced_at).slice(0, 10), type: s(r.type ?? r.event_type ?? r.kind),
    headline: s(r.headline ?? r.title ?? r.summary ?? r.description), amount: s(r.amount ?? r.round_size ?? r.details?.amount ?? "") || undefined,
  }));
}

export function loadLabels(): Label[] {
  const raw = read("labels_dev.json");
  let rows = arr(raw, "labels", "threads");
  if (!rows.length && raw && typeof raw === "object") rows = Object.entries(raw).map(([k, v]) => ({ key: k, status: v }));
  return rows.map((r) => ({ key: s(r.thread_id ?? r.conversationId ?? r.conversation_id ?? r.thread_id ?? r.threadId ?? r.key ?? r.id), status: normStatus(r.status ?? r.label ?? r.expected_status)! })).filter((l) => l.key && l.status);
}

const BOUNCE_FROM = /(mailer-daemon|postmaster|mail delivery|microsoftexchange)/i;
const BOUNCE_SUBJ = /(undeliverable|delivery status notification|delivery has failed|failure notice|returned mail|could not be delivered|delivery failure)/i;
const OOO_SUBJ = /(automatic reply|auto(matic)?[- ]?reply|out of (the )?office|^auto:|away from|on leave|ooo\b)/i;
const OOO_BODY = /(out of (the )?office|on annual leave|currently away|limited access to (my )?email|will be back on|returning on|i am away until|back in the office)/i;

function detectAuto(subject: string, from: string, body: string, headers: Record<string, string>): "bounce" | "ooo" | null {
  const ct = headers["content-type"] ?? "";
  if (BOUNCE_FROM.test(from) || BOUNCE_SUBJ.test(subject) || /delivery-status|report-type=delivery/i.test(ct)) return "bounce";
  const autoHdr = /auto-replied|auto-generated/i.test(headers["auto-submitted"] ?? "") || "x-autoreply" in headers || "x-autorespond" in headers || /all|oof|autoreply/i.test(headers["x-auto-response-suppress"] ?? "");
  if (OOO_SUBJ.test(subject) || (autoHdr && OOO_BODY.test(body))) return "ooo";
  if (autoHdr && /(delivery|recipient|address)/i.test(body)) return "bounce";
  if (autoHdr) return "ooo";
  return null;
}

const stripHtml = (h: string) => h.replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<head[\s\S]*?<\/head>/gi, " ").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h\d)>/gi, "\n").replace(/<(hr|blockquote)[^>]*>/gi, "\n-----Original Message-----\n").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&ndash;|&mdash;/g, "-").replace(/&quot;/g, '"').replace(/[ \t]+/g, " ");

export function loadMessages(teamEmails: Set<string>): Msg[] {
  const top = read("mailbox.json");
  const sentFolders = new Set<string>();
  let raw: Record<string, any>[];
  if (top && Array.isArray(top.mailboxes)) {
    raw = [];
    for (const mb of top.mailboxes) {
      for (const f of arr(mb.mailFolders ?? [])) if (/sent/i.test(`${f.wellKnownName} ${f.displayName}`)) sentFolders.add(s(f.id));
      for (const m of arr(mb.value ?? [])) raw.push({ ...m, _mailbox: lower(mb.userPrincipalName) });
    }
  } else raw = arr(top, "messages", "mailbox");
  // Anyone on the lender's own domain counts as "us", even if not in team.json.
  const ourDomains = new Set([...teamEmails].map((e) => e.split("@")[1]).filter(Boolean));
  const isUs = (a: string) => !BOUNCE_FROM.test(a) && (teamEmails.has(a) || ourDomains.has(a.split("@")[1]));
  const seen = new Set<string>();
  raw = raw.filter((m) => { const k = s(m.id); if (seen.has(k)) return false; seen.add(k); return true; });
  return raw.map((m) => {
    const headers: Record<string, string> = {};
    for (const h of arr(m.internetMessageHeaders ?? [])) headers[lower(h.name)] = s(h.value);
    const from = lower(m.from?.emailAddress?.address ?? m.sender?.emailAddress?.address ?? m.from);
    const fromName = s(m.from?.emailAddress?.name ?? m.sender?.emailAddress?.name ?? from);
    const rec = (x: any) => arr(x ?? []).map((r) => ({ a: lower(r.emailAddress?.address ?? r.address ?? r), n: s(r.emailAddress?.name ?? r.name ?? "") }));
    const to = rec(m.toRecipients), cc = rec(m.ccRecipients);
    let body = s(m.body?.content ?? m.body ?? m.bodyPreview);
    if (lower(m.body?.contentType) === "html" || /<html|<div|<p[ >]/i.test(body)) body = stripHtml(body);
    const subject = s(m.subject);
    const date = s(m.sentDateTime ?? m.receivedDateTime ?? m.createdDateTime);
    return {
      id: s(m.id), conversationId: s(m.conversationId), subject, from, fromName,
      to: to.map((r) => r.a), toNames: to.map((r) => r.n), cc: cc.map((r) => r.a), date,
      preview: s(m.bodyPreview), body: body.trim(), headers, outbound: (sentFolders.size ? sentFolders.has(s(m.parentFolderId)) : false) || isUs(from),
      meeting: m.meetingMessageType ? { type: s(m.meetingMessageType), start: s(m.startDateTime?.dateTime ?? m.startDateTime ?? "").slice(0, 16), tz: s(m.startDateTime?.timeZone ?? "") } : null,
      mailbox: s(m._mailbox ?? ""),
      auto: (sentFolders.has(s(m.parentFolderId)) || isUs(from)) && !BOUNCE_FROM.test(from) ? null : detectAuto(subject, from + " " + fromName, body, headers),
    };
  });
}

export function loadAll() {
  const team = loadTeam();
  const teamEmails = new Set(team.map((t) => t.email));
  return { dir: dataDir(), team, vcFirms: loadVcFirms(), companies: loadCompanies(), messages: loadMessages(teamEmails), signals: loadSignals(), labels: loadLabels() };
}
