# L3 deterministic rules (rules_classifier.py)

No LLM is used. Run with `python3 -I rules_classifier.py`. It writes `predictions_rules.json` (250 threads) and prints the dev confusion and score. Dev result: status 40/40, due dates 40/40.

Each prediction has `status`, `due_date`, `action`, `confidence`, `evidence` and `extracted`. The `evidence` is a verbatim substring of a stripped body; this was checked for all 250 threads. Threads with `confidence < 0.7` should be routed to the LLM.

## 1. Parsing
- **HTML to text:** `<br>`, `</p>` and `</div>` become newlines. All other tags are removed and HTML entities are unescaped.
- **Quote strip:** cut everything from the first quote marker. The markers are: a `_____` line, `-----Original Message`, a `From:` line followed by `Sent:` or `Date:`, `On ... wrote:`, and a `>` line.
- **Thread:** messages are grouped by `conversationId` and sorted by `sentDateTime`.
- **Direction:** a message in the `inbox` folder is inbound and one in `sentitems` is outbound. Without a folder, the sender domain decides, with `@ashbrookgc.com` meaning outbound. Bounces come from our own postmaster, so the folder must win over the domain.

## 2. Inbound message labels (first match wins)
| Label | Cue (case-insensitive) |
|---|---|
| bounce | couldn't/could not be delivered, undeliverable, delivery failed, mailer-daemon, postmaster, wasn't found at, 550 5.1.1 |
| ooo | out of (the) office, annual leave, away travelling, on leave, automatic reply, will return on, back on, limited access to email |
| referred | not the right person, now covers this, best to talk to, handles all debt, financing sits with, please speak to, moved roles, reach them at, copying them |
| declined | we'll pass, not interested, remove me from, isn't something we'll consider, decided against, don't need external financing, equity-only, signed a debt facility with another lender / so we're covered, no thanks, not for us |
| not_now | not looking at debt until, after our next round / Series X, not a priority, reconnect once, not for now, fully funded until, parked all financing, don't need anything at the moment, check back in, well funded for now, maybe next year, mid-raise, revisit this, a while away, ping me then |
| meeting_confirm | grabbed a slot, booked in via (link), confirmed for, speak then, talk then, see you, is good for me. Each needs a "D Month at HH:MM" time. |
| live | anything else they write: a question, "happy to learn more", "let's talk", or proposing slots without our confirmation |

## 3. Thread status (in order)
1. **meeting_booked** applies when any of these is true:
   - the thread has a `#microsoft.graph.eventMessage` with `meetingMessageType` set to meetingRequest or meetingAccepted; the time comes from `startDateTime`;
   - they confirmed a time (meeting_confirm);
   - we wrote "invite sent", "sent the invite", "sending an invite", "invitation is sent", "is confirmed" or "it is." together with a "D Month at HH:MM" time.

   A prospect who only proposes slots is **live**. A later decline, not_now or referral overrides a meeting.
2. **The last human reply decides.** Auto-replies are ignored here. Referred, declined and not_now stick even after we reply to them.
3. **Live:** if we have not written since their reply, the thread is `live`. If we wrote after it, the ball is back with them, so it is `awaiting_reply` at confidence 0.7.
4. **Auto-replies with no human reply:**
   - a bounce gives `bounced_ooo`;
   - an OOO gives `bounced_ooo` **only if it is the last message**. An OOO followed by our own message is `awaiting_reply` at confidence 0.6.
5. **Otherwise (fallback, last sender is us):** `awaiting_reply`.

## 4. Touches
A touch is one of our outbound messages. Our first outbound after each human reply is a direct answer, so it does not count. OOOs and bounces are not replies. Three or more touches mean `close_or_try_other_contact`.

## 5. Next action and due date (working days are Mon to Fri, excluding 2026-12-25, 2026-12-28 and 2027-01-01; today is 2026-12-13)
| Status | Action | Due |
|---|---|---|
| awaiting_reply, fewer than 3 touches | follow_up | last outbound + 7 working days |
| awaiting_reply, 3 or more touches | close_or_try_other_contact | today |
| live | reply | their reply + 2 working days |
| meeting_booked | update_crm_stage | today (meeting time in `extracted.meeting`) |
| not_now, with a later funding_round or finance_hire signal | re_engage | today (`extracted.reactivation_signal`) |
| not_now, no signal | park_until | revisit date, else deferral + 90 days |
| referred | add_contact_and_start_thread | today (`extracted.referred_contact` {name, title, email}) |
| declined | close_and_suppress | decline date + 12 months |
| bounced (delivery failure) | fix_address | today |
| OOO | retry_after_return | return date + 1 working day, today at the earliest |

## 6. Extraction
- **Revisit date:** "Q1" to "Q4" give the 1st of Jan, Apr, Jul or Oct. "in/around/until/probably/close around \<Month\>" and "\<Month\> at the earliest" give the 1st of that month, on or after the deferral. "next year", "a few months" and "after our next round" have no date, so the deferral + 90 days default applies.
- **Return date:** "return on DD/MM/YYYY", "back on D Month", "until \<Weekday\> D Month" or "back \<Weekday\> D Month". The year rolls forward if the date falls more than 60 days before the message.
- **Referred contact:** the first email that is not the sender's. The name comes from "speak to X Y", "talk to X Y", "X Y (title) now covers", "X Y, our title, handles" or "COO, X Y". The title comes from a parenthesis, "our \<Title\>," or "joined recently as \<Title\>".
- **Meeting time:** `startDateTime`, or a "D Month at HH:MM" phrase.
- **Signals:** match on the contact email domain against `company_domain`. Otherwise use normalised names, where the company name comes from the CRM by domain; lower-case the name, strip Ltd/GmbH/AG/etc. and remove punctuation. Only `funding_round` and `finance_hire` signals dated after the deferral count.

## 7. Confidence
- 0.97: calendar event or bounce
- 0.93: OOO
- 0.9: referred, declined, clean awaiting_reply
- 0.85 to 0.88: not_now, meeting from text
- 0.8: live with a cue
- 0.7: live that we already answered
- 0.6: an OOO we already retried after
- 0.55: inbound with no cue

Route anything below 0.7 to the LLM.
