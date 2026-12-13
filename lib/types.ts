export const STATUSES = ["Awaiting reply", "Live", "Meeting booked", "Not now", "Referred", "Declined", "Bounced/OOO"] as const;
export type Status = (typeof STATUSES)[number];

export interface TeamMember { id: string; name: string; email: string; role?: string; signature?: string; knowsVcPartners?: { vcId: string; partner: string; strength: string }[] }
export interface Contact { name: string; email: string; title?: string }
export interface Investor { firm: string; partner?: string; email?: string; vcId?: string }
export interface Company { company_id: string; name: string; domain: string; owner?: string; stage?: string; sector?: string; contacts: Contact[]; investors?: Investor[]; raw?: unknown }
export interface Signal { id: string; company: string; domain?: string; date: string; type?: string; headline: string; amount?: string }
export interface Label { key: string; status: Status }

export interface Msg {
  id: string; conversationId: string; subject: string;
  fromName: string; from: string; to: string[]; cc: string[];
  toNames: string[]; date: string; preview: string; body: string;
  headers: Record<string, string>;
  outbound: boolean; auto: "bounce" | "ooo" | null; meeting?: { type: string; start: string; tz: string } | null; mailbox?: string;
}

export interface Extracted {
  revisitDate?: string | null; revisitReason?: string | null;
  referral?: { name: string; email?: string | null; role?: string | null } | null;
  returnDate?: string | null; meetingDate?: string | null;
}

export interface ThreadAnalysis {
  key: string; subject: string; messages: Msg[];
  ownerEmail: string; ownerName: string; senders: string[];
  companyId: string | null; companyName: string; contactName: string; contactEmail: string;
  matchMethod: "domain" | "email" | "subject" | "name-similarity" | "none"; matchScore?: number;
  status: Status; confidence: number; evidence: string; evidenceMsgId: string | null;
  method: "rule" | "llm" | "heuristic"; reasoning: string; extracted: Extracted;
  lastOutbound: string | null; lastInbound: string | null; lastHumanInbound: string | null;
  touchesSinceReply: number; ruleStatus?: Status; suspicious?: string | null; signal?: (Signal & { matchScore: number; matchMethod: string }) | null;
}

export interface Analysis { generatedAt: string; dataSource: string; today: string; backend: string; threads: ThreadAnalysis[]; team: TeamMember[]; companies: Company[]; signals: Signal[]; labels: Label[]; stats: Record<string, number> }

export interface Settings {
  followUpWorkingDays: number; maxTouches: number; liveReplyWorkingDays: number; meetingCrmUpdateWorkingDays: number;
  notNowDefaultDays: number; referredStartWorkingDays: number; declineSuppressMonths: number;
  oooRetryWorkingDaysAfterReturn: number; bounceFixWorkingDays: number; stalledDays: number;
  signalWindowDays: number; reviewConfidenceThreshold: number;
}
export const DEFAULT_SETTINGS: Settings = {
  followUpWorkingDays: 7, maxTouches: 3, liveReplyWorkingDays: 2, meetingCrmUpdateWorkingDays: 0,
  notNowDefaultDays: 90, referredStartWorkingDays: 0, declineSuppressMonths: 12,
  oooRetryWorkingDaysAfterReturn: 1, bounceFixWorkingDays: 0, stalledDays: 21,
  signalWindowDays: 45, reviewConfidenceThreshold: 0.7,
};
