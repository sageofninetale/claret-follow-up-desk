#!/usr/bin/env python3
"""Deterministic, rules-only thread classifier for the Claret outreach track (no LLM).

    python3 -I rules_classifier.py            # writes predictions_rules.json and scores on dev

Every rule is documented in RULES.md next to this file. Importable: classify_thread(msgs, ctx).
"""
import html
import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data", "claret-outreach")
OUR_DOMAIN = "ashbrookgc.com"
TODAY = date(2026, 12, 13)
HOLIDAYS = {date(2026, 12, 25), date(2026, 12, 28), date(2027, 1, 1)}
FOLLOW_UP_WD = 7
LIVE_WD = 2
NOT_NOW_DAYS = 90
MAX_TOUCHES = 3

MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july", "august",
     "september", "october", "november", "december"], 1)}
MON_RE = "(january|february|march|april|may|june|july|august|september|october|november|december)"
DAY_RE = r"(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)"


# ---------------------------------------------------------------- dates
def is_wd(d):
    return d.weekday() < 5 and d not in HOLIDAYS


def add_wd(d, n):
    while n > 0:
        d += timedelta(days=1)
        if is_wd(d):
            n -= 1
    return d


def add_months(d, n):
    y, m = d.year + (d.month - 1 + n) // 12, (d.month - 1 + n) % 12 + 1
    day = min(d.day, [31, 29 if y % 4 == 0 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1])
    return date(y, m, day)


def next_month_start(month, ref):
    """First day of `month` on or after the reference message date."""
    y = ref.year if month > ref.month else ref.year + 1
    return date(y, month, 1)


def day_month_date(day, month, ref):
    """'30 November' -> nearest date on or after ref minus a small slack."""
    d = date(ref.year, month, day)
    if d < ref - timedelta(days=60):
        d = date(ref.year + 1, month, day)
    return d


# ---------------------------------------------------------------- body parsing
QUOTE_RE = re.compile(
    r"(?:\n\s*_{5,}|\n\s*-{3,}\s*Original Message|\n\s*From:\s.*\n\s*(?:Sent|Date):|\nOn .{5,80} wrote:|\n>)",
    re.I)


def html_to_text(h):
    h = re.sub(r"(?is)<(script|style|head).*?</\1>", "", h)
    h = re.sub(r"(?i)<br\s*/?>|</p>|</div>|</li>|</tr>", "\n", h)
    h = re.sub(r"<[^>]+>", "", h)
    t = html.unescape(h).replace("\r", "")
    return re.sub(r"\n{2,}", "\n", t).strip()


def strip_quote(t):
    m = QUOTE_RE.search("\n" + t)
    return t[: max(0, m.start() - 1)].strip() if m else t.strip()


def evidence_of(text, match):
    """Verbatim sentence (or line) around a regex match, from the stripped body."""
    if match is None:
        return text[:160]
    s, e = match.start(), match.end()
    a = max(text.rfind("\n", 0, s), text.rfind(". ", 0, s) + 1 if text.rfind(". ", 0, s) >= 0 else -1)
    b_candidates = [x for x in (text.find("\n", e), text.find(". ", e)) if x >= 0]
    b = min(b_candidates) + 1 if b_candidates else len(text)
    return text[a + 1 if a >= 0 else 0: b].strip()


# ---------------------------------------------------------------- inbound rules
BOUNCE = re.compile(r"couldn't be delivered|could not be delivered|undeliverable|delivery (?:has )?failed|"
                    r"delivery status notification|mailer-daemon|postmaster|address couldn't be found|"
                    r"wasn't found at|recipient address rejected|550 5\.1\.1", re.I)
OOO = re.compile(r"out of (?:the )?office|annual leave|away travelling|on leave|automatic reply|auto-?reply|"
                 r"will return on|back on|limited access to email|on holiday|parental leave", re.I)
RETURN_PATTERNS = [
    re.compile(r"(?:return|back)(?: on)? (\d{1,2})/(\d{1,2})/(\d{4})", re.I),
    re.compile(r"(?:until|back(?: on)?|return(?:ing)?(?: on)?)\s+(?:" + DAY_RE + r"\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+" + MON_RE, re.I),
]
DECLINE = re.compile(r"we'll pass|we will pass|not interested|remove me from|isn't something we'll consider|"
                     r"decided against|don't need external financing|stay equity-only|equity-only|"
                     r"signed a debt facility with another lender|so we're covered|no thanks|not for us", re.I)
REFER = re.compile(r"not the right person|now covers this|best to talk to|handles all debt|"
                   r"financing sits with|please speak to|moved roles|reach them at|copying them", re.I)
NOT_NOW = re.compile(r"not looking at debt until|after our (?:next round|series [a-e])|not a priority|"
                     r"reconnect once|not for now|fully funded until|parked all financing|"
                     r"don't need anything at the moment|check back in|well funded for now|maybe next year|"
                     r"mid-raise|revisit this|a while away|ping me then|happy to talk then", re.I)
TIME_RE = re.compile(r"(?:" + DAY_RE + r"\s+)?(\d{1,2})\s+" + MON_RE + r"\s+at\s+(\d{1,2}):(\d{2})", re.I)
MEET_CONFIRM_IN = re.compile(r"grabbed a slot|booked in via|booking link|^confirmed for|confirmed for|"
                             r"works\. speak then|see you\s|is good for me|speak then|talk then", re.I)
MEET_CONFIRM_OUT = re.compile(r"invite sent|sent (?:the |an |over an )?invit|sending an invite|invitation is sent|"
                              r"invitation in your calendar|it is\.|is confirmed|confirmed\. invite", re.I)
LIVE = re.compile(r"\?|happy to (?:learn|have a call|chat)|let's talk|open to it|meaning to look|"
                  r"come back to you|sounds interesting|good timing|timing is actually decent", re.I)
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
NAME_RE = re.compile(r"([A-Z][a-z]+(?:[ -][A-Z][a-z]+)+)")


def parse_return_date(t, ref):
    m = RETURN_PATTERNS[0].search(t)
    if m:
        return date(int(m.group(3)), int(m.group(2)), int(m.group(1))), m
    m = RETURN_PATTERNS[1].search(t)
    if m:
        return day_month_date(int(m.group(1)), MONTHS[m.group(2).lower()], ref), m
    return None, None


def parse_revisit(t, ref):
    """Explicit revisit month/quarter, else None (-> deferral + 90 days)."""
    m = re.search(r"\bQ([1-4])\b", t)
    if m:
        return next_month_start(3 * (int(m.group(1)) - 1) + 1, ref), m
    m = re.search(r"\b(?:in|around|until|probably|close around|revisit this in)\s+" + MON_RE, t, re.I) or \
        re.search(r"\b" + MON_RE + r" at the earliest", t, re.I)
    if m:
        return next_month_start(MONTHS[m.group(1).lower()], ref), m
    return None, None


def parse_referral(t, own_addr):
    emails = [e.rstrip(".") for e in EMAIL_RE.findall(t) if e.lower() != own_addr.lower()]
    email = emails[0] if emails else None
    name = None
    for pat in (r"speak to ([A-Z][\w-]+ [A-Z][\w-]+)", r"talk to ([A-Z][\w-]+ [A-Z][\w-]+)",
                r"([A-Z][\w-]+ [A-Z][\w-]+) \([^)]*\) now covers", r"([A-Z][\w-]+ [A-Z][\w-]+), our [^,]+, handles",
                r"COO, ([A-Z][\w-]+ [A-Z][\w-]+)", r"with our [A-Za-z ]+, ([A-Z][\w-]+ [A-Z][\w-]+)"):
        m = re.search(pat, t)
        if m:
            name = m.group(1)
            break
    title = None
    m = re.search(r"\(([^)]+)\)", t) or re.search(r"our ([A-Z][A-Za-z ]+?)(?:,| handles)", t) or \
        re.search(r"joined recently as ([A-Z][A-Za-z ]+?)\.", t)
    if m:
        title = m.group(1).strip()
    return {"name": name, "title": title, "email": email}


def classify_inbound(t):
    """Return (label, confidence, match) for one stripped inbound body."""
    for lab, rx, conf in (("bounce", BOUNCE, 0.97), ("ooo", OOO, 0.93), ("referred", REFER, 0.9),
                          ("declined", DECLINE, 0.9), ("not_now", NOT_NOW, 0.85)):
        m = rx.search(t)
        if m:
            return lab, conf, m
    m = MEET_CONFIRM_IN.search(t)
    if m and TIME_RE.search(t):
        return "meeting_confirm", 0.85, m
    m = LIVE.search(t)
    if m:
        return "live", 0.8, m
    return "live", 0.55, None


# ---------------------------------------------------------------- thread classifier
def classify_thread(msgs, ctx):
    """msgs: list of dicts {dt, inbound, addr, type, mtype, start, text}, any order."""
    msgs = sorted(msgs, key=lambda x: x["dt"])
    out_msgs = [m for m in msgs if not m["inbound"]]
    last_out = out_msgs[-1] if out_msgs else None
    events = []  # (msg, label, conf, match)
    meeting = None  # (msg, time, evidence, conf)
    for m in msgs:
        t = m["text"]
        if m["mtype"] in ("meetingRequest", "meetingAccepted") or m["type"].endswith("eventMessage"):
            mt = (m["start"] or "")[:16]
            meeting = (m, mt, t.split("\n")[0], 0.97)
            continue
        if m["inbound"]:
            lab, conf, mm = classify_inbound(t)
            events.append((m, lab, conf, mm))
            if lab == "meeting_confirm":
                tm = TIME_RE.search(t)
                meeting = (m, fmt_time(tm, m["dt"].date()), evidence_of(t, mm), 0.88)
        else:
            mm = MEET_CONFIRM_OUT.search(t)
            tm = TIME_RE.search(t)
            if mm and tm:
                meeting = (m, fmt_time(tm, m["dt"].date()), evidence_of(t, mm), 0.9)

    human = [e for e in events if e[1] not in ("bounce", "ooo")]
    auto = [e for e in events if e[1] in ("bounce", "ooo")]
    last_h = human[-1] if human else None
    res = {"extracted": {}}

    def done(status, conf, ev, action, due, **extra):
        res.update(status=status, confidence=round(conf, 2), evidence=ev, action=action,
                   due_date=due.isoformat() if due else None)
        res["extracted"].update(extra)
        return res

    # 1. meeting booked (calendar or confirmed time) unless a later clear no / deferral
    if meeting and not (last_h and last_h[0]["dt"] > meeting[0]["dt"] and last_h[1] in ("declined", "not_now", "referred")):
        return done("meeting_booked", meeting[3], meeting[2], "update_crm_stage", TODAY, meeting=meeting[1])

    # 2. last human reply decides
    if last_h:
        m, lab, conf, mm = last_h
        t, d = m["text"], m["dt"].date()
        ev = evidence_of(t, mm)
        if lab == "referred":
            rc = parse_referral(t, m["addr"])
            return done("referred", conf, ev, "add_contact_and_start_thread", TODAY, referred_contact=rc)
        if lab == "declined":
            return done("declined", conf, ev, "close_and_suppress", add_months(d, 12))
        if lab == "not_now":
            rv, rm = parse_revisit(t, d)
            sig = ctx.get("signal_after")(d) if ctx.get("signal_after") else None
            if sig:
                return done("not_now", conf, ev, "re_engage", TODAY, revisit_date=rv and rv.isoformat(),
                            reactivation_signal=sig["signal_id"])
            due = rv or d + timedelta(days=NOT_NOW_DAYS)
            return done("not_now", conf, ev, "park_until", due, revisit_date=rv and rv.isoformat())
        # live (incl. meeting proposals not yet confirmed)
        later_out = [o for o in out_msgs if o["dt"] > m["dt"]]
        if not later_out:
            return done("live", conf, ev, "reply", add_wd(d, LIVE_WD))
        # we answered after their reply and they went quiet -> ball is with them again
        lo = later_out[-1]
        # a touch is a chase; our direct answer to each human reply is not a chase
        answers = sum(1 for h in human if any(o["dt"] > h[0]["dt"] for o in out_msgs))
        touches = len(out_msgs) - answers
        evo = lo["text"].split("\n")[0]
        if touches >= MAX_TOUCHES:
            return done("awaiting_reply", 0.7, evo, "close_or_try_other_contact", TODAY, touches=touches)
        return done("awaiting_reply", 0.7, evo, "follow_up", add_wd(lo["dt"].date(), FOLLOW_UP_WD), touches=touches)

    # 3. auto replies with no human reply
    if auto and not (auto[-1][1] == "ooo" and last_out and last_out["dt"] > auto[-1][0]["dt"]):
        m, lab, conf, mm = auto[-1]
        t, d = m["text"], m["dt"].date()
        if lab == "bounce":
            em = EMAIL_RE.search(t)
            return done("bounced_ooo", conf, evidence_of(t, mm), "fix_address", TODAY,
                        bounced_address=em.group(0) if em else None)
        rd, rm = parse_return_date(t, d)
        due = max(add_wd(rd, 1), TODAY) if rd else TODAY
        return done("bounced_ooo", conf, evidence_of(t, rm or mm), "retry_after_return", due,
                    return_date=rd and rd.isoformat())

    # 4. awaiting reply: count our touches (an OOO we already retried after lands here, lower confidence)
    retried_ooo = bool(auto)
    touches = len(out_msgs)
    ev = last_out["text"].split("\n")[0] if last_out else ""
    if touches >= MAX_TOUCHES:
        return done("awaiting_reply", 0.6 if retried_ooo else 0.85, ev, "close_or_try_other_contact", TODAY, touches=touches)
    due = add_wd(last_out["dt"].date(), FOLLOW_UP_WD) if last_out else TODAY
    return done("awaiting_reply", 0.6 if retried_ooo else 0.9, ev, "follow_up", due, touches=touches)


def fmt_time(tm, ref):
    d = day_month_date(int(tm.group(1)), MONTHS[tm.group(2).lower()], ref - timedelta(days=30))
    return f"{d.isoformat()}T{int(tm.group(3)):02d}:{tm.group(4)}"


# ---------------------------------------------------------------- loading
def norm_name(s):
    s = (s or "").lower()
    s = re.sub(r"\b(ltd|limited|gmbh|ag|sa|sas|bv|ab|plc|inc|oy|as|aps|srl|spa)\b\.?", "", s)
    return re.sub(r"[^a-z0-9]", "", s)


def load():
    mb = json.load(open(os.path.join(DATA, "mailbox.json")))
    crm = json.load(open(os.path.join(DATA, "crm_export.json")))["companies"]
    sigs = json.load(open(os.path.join(DATA, "signals.json")))["signals"]
    threads = defaultdict(list)
    for box in mb["mailboxes"]:
        folders = {f["id"]: f["wellKnownName"] for f in box["mailFolders"]}
        for x in box["value"]:
            addr = x["from"]["emailAddress"]["address"]
            folder = folders.get(x["parentFolderId"])
            # inbox => inbound (includes postmaster@ our own domain for bounces); sentitems => outbound
            inbound = folder == "inbox" if folder in ("inbox", "sentitems") else not addr.lower().endswith("@" + OUR_DOMAIN)
            raw = html_to_text(x["body"]["content"])
            threads[x["conversationId"]].append({
                "dt": datetime.fromisoformat(x["sentDateTime"].replace("Z", "+00:00")),
                "inbound": inbound, "addr": addr, "type": x["@odata.type"],
                "mtype": x.get("meetingMessageType"),
                "start": (x.get("startDateTime") or {}).get("dateTime"),
                "subject": x["subject"], "text": strip_quote(raw),
                "to": [r["emailAddress"]["address"] for r in x["toRecipients"]], "mailbox": box["userPrincipalName"],
            })
    by_domain, by_name = {}, {}
    for c in crm:
        if c.get("domain"):
            by_domain[c["domain"].lower()] = c
        by_name[norm_name(c["name"])] = c
    useful = [s for s in sigs if s["type"] in ("funding_round", "finance_hire")]
    return threads, by_domain, by_name, useful


def company_signals(msgs, by_domain, by_name, sigs):
    domains = set()
    for m in msgs:
        for a in ([m["addr"]] if m["inbound"] else m["to"]):
            dom = a.split("@")[-1].lower()
            if dom != OUR_DOMAIN:
                domains.add(dom)
    names = {norm_name(by_domain[d]["name"]) for d in domains if d in by_domain}
    out = []
    for s in sigs:
        sd = (s.get("company_domain") or "").lower()
        if (sd and sd in domains) or norm_name(s["company_name"]) in names:
            out.append(s)
    return out


def main():
    threads, by_domain, by_name, sigs = load()
    preds = {}
    for cid, msgs in threads.items():
        cs = company_signals(msgs, by_domain, by_name, sigs)

        def signal_after(d, cs=cs):
            later = [s for s in cs if date.fromisoformat(s["date"]) > d]
            return later[-1] if later else None

        r = classify_thread(msgs, {"signal_after": signal_after})
        preds[cid] = r
    out = os.path.join(HERE, "predictions_rules.json")
    json.dump(preds, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"wrote {len(preds)} threads -> {out}")
    print("status mix:", dict(Counter(p["status"] for p in preds.values())))
    print("low confidence (<0.7):", sum(p["confidence"] < 0.7 for p in preds.values()))
    # dev confusion
    labels = json.load(open(os.path.join(DATA, "labels_dev.json")))["labels"]
    conf = Counter()
    for l in labels:
        p = preds.get(l["thread_id"], {})
        conf[(l["status"], p.get("status"))] += 1
        if l["status"] != p.get("status") or l["next_action"]["due_date"] != p.get("due_date"):
            print("  MISS", l["thread_id"][:14], "gold", l["status"], l["next_action"]["due_date"],
                  "| pred", p.get("status"), p.get("due_date"), "|", (p.get("evidence") or "")[:70])
    print("confusion (gold -> pred):")
    for (g, p), n in sorted(conf.items()):
        print(f"  {g:15s} -> {p:15s} {n}{'' if g == p else '  <-- wrong'}")
    subprocess.run([sys.executable, "-I", os.path.join(DATA, "score.py"), out,
                    os.path.join(DATA, "labels_dev.json")], cwd=DATA)


if __name__ == "__main__":
    main()
