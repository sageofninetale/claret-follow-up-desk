# Claret outreach: data findings

Today is 2026-12-13. Dev ground truth is `labels_dev.json` (40 threads).

Result: the rules below score **40/40 on status and 40/40 on due date** on dev.
- Code: `analysis/rules.py` (status) and `analysis/dates.py` (action and due date). Loader: `analysis/load.py`.
- Predictions for all 250 threads: `analysis/rules_pred.json`, with status, action and due_date.
- `predictions_rules.json` and `rules_classifier.py` in this folder were not written by this analysis.

## 1. Profile

| Item | Value |
| --- | --- |
| Messages / threads | 627 / 250 |
| Per mailbox | priya 95, lukas 83, hannah 77, sofia 71, marcus 67, chloe 64, daniel 56, james 47, tom 45, eleanor 22 |
| Folder x sender | sentitems+ours 432, inbox+external 187, **inbox+ours 8 (all bounces)** |
| Thread length | 1 msg: 56, 2 msgs: 81, 3 msgs: 58, 4 msgs: 40, 5 msgs: 15 |
| eventMessage | meetingRequest 14 (ours, sentitems), meetingAccepted 6 (theirs, inbox) |
| Quoted blocks | 183/250 threads, 327/627 msgs. Separator is `________________________________` then `From: / Sent: / To: / Subject:` |
| Dev labels | awaiting 12, live 7, not_now 6, meeting 5, bounced_ooo 4, referred 3, declined 3 |
| Predicted, all 250 | awaiting 106, live 46, not_now 28, meeting 22, bounced_ooo 19, declined 16, referred 13 |
| Personal-address replies | gmail 6, outlook 5, proton 4 |
| Signals by type | funding_round 43, headcount_change 19, lender_facility 13, finance_hire 10, other 10 |
| Signals with no domain | 22 of 95 |
| Signal-to-CRM matching | 84 match on exact name; 93 after stripping a legal suffix; **95 with "domain, else normalised name"** (0 unmatched) |

Suffixes seen in signal names: AB, GmbH, B.V., SAS. Strip with `\s+(ltd|gmbh|limited|ab|sas|b\.?v\.?|oy|as|srl|inc)\.?$`, then lowercase.

CRM duplicates on the same domain (3). Dedupe on domain.
- C011 "Birchar Assure" (U05) and C288 "BIRCHAR ASSURE" (U04)
- C058 "Nettly" (U02) and C292 "Nettly GmbH" (U03)
- C134 "Eskris" (U03) and C297 "Eskris AB" (U10)

Thread to company: match the domain of our first outbound recipient, not the reply sender, because of personal addresses. With this, 250/250 threads map to a CRM domain.

Conflicts:
- 25 companies have more than one thread.
- **19 of those have more than one mailbox.** These 19 are the conflicts: lyro.com, ivararclear.io, ferriamed.tech, nettly.com, brynonhealth.io, lumilyterra.ai, yewra.co, oakeio.co, brynisearth.com, eskris.com, delaisterra.co (3 threads), bircharassure.io, gildly.io, caellyclear.co, pinearmotion.co, isko.io, lumium.com, junispets.eu, jasp.com.
- The other 6 are the same owner with 2 threads, usually a referral that started a new thread.

## 2. Baseline

The last-sender rule (ours = sentitems) scores **19/40 = 47.5% on dev**. Dev is stratified, so it does not reach the README's ~60%. The last-sender rule is right on all awaiting and live threads and wrong on every other class.

## 3. Status rules, in precedence order

1. **meeting_booked** (5/5 dev, 22 overall). Any of these:
   - an `eventMessage` in the thread (our meetingRequest, or their meetingAccepted "X has accepted this meeting");
   - a message matching `is confirmed | invite sent | sent (an|the) invite | works, I've (just) sent | see you <weekday> | booked in via the link | booking link | ^Confirmed for | <hh:mm> ... (speak|talk) then`.
   A past meeting date is still meeting_booked.
2. Take the **last human inbound** message (folder=inbox) and test it in this order:
   - **Bounce** (3/3 dev, 8 overall):
     - sender `microsoftexchange...@ashbrookgc.com`, delivered to the Inbox;
     - subject `Undeliverable:`;
     - body `couldn't be delivered`, `wasn't found at`, `The email address couldn't be found`, `550 5.1.1 RESOLVER.ADR.RecipNotFound`.
     - There are no postmaster or mailer-daemon senders, and no special headers.
   - **OOO** (1/1 dev, 11 overall as last message). This applies only if the OOO is the **last message in the thread**. Formats:
     - `I'm away travelling and will return on DD/MM/YYYY`
     - `out of the office until <Weekday> D Month`
     - `Out of office: back <Weekday> D Month`
     - `on annual leave and will be back on D Month`
     - Some include "For urgent matters please contact X at email". That person is a possible alternate contact, not a referral.
   - **Referred** (3/3 dev, 13 overall). A new email address always appears in the body. Cues:
     - `not the right person ... Please speak to Name (Title), email`
     - `Name, our CFO, handles all debt conversations. You can reach them at`
     - `I've moved roles internally. Name (Title) now covers this:`
     - `Best to talk to Name, who joined recently as Title. Their email is`
     - `Financing sits with our COO, Name. Copying them here: email`
   - **Declined** (3/3 dev, 16 overall). Cues:
     - `we'll pass`
     - `isn't something we'll consider. Please remove me from your list`
     - `looked at venture debt before and decided against it`
     - `not interested in venture debt ... equity-only`
     - `Not for us ... profitable`
   - **not_now** (6/6 dev, 28 overall). Cues:
     - `Not a priority ... reconnect once we've closed our next round`
     - `well funded for now. Maybe next year`
     - `check back in a few months`
     - `not looking at debt until after our Series X. Probably <Month>`
     - `fully funded until the Series D, which should close around <Month>`
     - `mid-raise ... revisit this in <Month|Q1>`
     - `parked all financing conversations until Q1`
     - `look at debt after our Series C, but that's a while away`
   - Referred, declined and not_now **hold even when we reply afterwards** with "will reach out to Yara" or "noted March" (dev: 3 threads).
3. Otherwise, last sender: our message last gives **awaiting_reply**, even if they replied earlier (dev: 2 threads). Their message last gives **live**.

Live vs meeting: when the prospect only proposes slots ("I'm free Mon 9 Nov 14:00, otherwise ...", "Would X work for you?", "Could you do X or Y?") and we have not confirmed or sent an invite, the thread is **live** (dev: Nyxia).

## 4. Next action and due date (40/40 dev)

- Working days: Monday to Friday, excluding 2026-12-25, 2026-12-28 and 2027-01-01. "+N working days" means step forward and count only working days.
- **awaiting_reply**:
  - Touches = outbound `message` items (not eventMessages) that are **not** a direct answer to an inbound message. In other words, the first outbound after each inbound is not counted as a touch.
  - If touches >= 3: `close_or_try_other_contact`, due today.
  - Otherwise: `follow_up`, due last outbound date + 7 working days.
  - Evidence: Birchar has 3 outbound, one of which answers Rosa, and the label says "touch 3 of 3", not close. Junen also confirms the rule.
  - All-250 touch counts: 1 touch 69, 2 touches 31, 3 touches 6.
- **live**: `reply`, due their last reply date + 2 working days. Use the date part of `sentDateTime` (UTC).
- **meeting_booked**: `update_crm_stage`, due today. `extracted.meeting` is the agreed slot, e.g. `2026-11-30T15:30`. The body says "UK time" and `startDateTime` is UTC; they are the same in winter.
- **referred**: `add_contact_and_start_thread`, due today. Extract name, title and email from the referral sentence.
- **declined**: `close_and_suppress`, due decline date + 1 calendar year (same day).
- **bounced**: `fix_address`, due today.
- **OOO**: `retry_after_return`, due max(today, return date + 1 working day). Parse the year as follows:
  - DD/MM/YYYY is given directly.
  - "D Month" with no year takes the next occurrence after the OOO date (so January means 2027).
- **not_now**:
  1. If CRM-matched signals include a `funding_round` or `finance_hire` dated **after the deferral message**, the action is `re_engage`, due today. Do not use `other`, `headcount_change` or `lender_facility`. Dev evidence: S091 on Quilla and S062 on Odelen. This applies to 13 of the 28 not_now threads overall.
  2. Otherwise, if a month name is given, the due date is the 1st of the next occurrence of that month (e.g. "January" from October gives 2027-01-01). "Q1" gives 1 Jan of the next year, and in general Qn gives the 1st of its first month.
  3. Otherwise, the due date is the deferral date + **90 calendar days**. "Maybe next year" has **no date**: Julien gives 2026-11-03 + 90 = 2027-02-01.
  - Use the prospect's deferral message date, not our later acknowledgement.

## 5. Ambiguities and what the labels do

| Case | What the labels do / recommendation |
| --- | --- |
| OOO followed by our message | Not in dev. Treated as awaiting_reply, because the OOO is not last. 4 threads overall (OTO / OOTO). |
| OOO return date already past | Still bounced_ooo, due today (Jasp, return 7 Dec). |
| Last message ours after an earlier human reply | awaiting_reply (dev: 2 threads). |
| Touch counting after a reply | Answers to their message are not touches. Unverified case: Rhunra (`AAQkAGI2Zsif`) has 2 chasers, one answer, then "Final follow-up from me", which counts as 3 touches and gives close. If touches were reset at each reply it would get follow_up instead. |
| "signed a debt facility with another lender last month, so we're covered" | Not in dev; 2 threads. Recommend **declined**. Rules currently give live/awaiting. |
| "Let me discuss with our CFO and come back with times next week" | Treated as live if theirs is last, awaiting if ours is last. Not not_now. |
| Signal before the deferral | Ignored. Only signals after the deferral trigger re_engage. |
| "Happy to talk then" inside a deferral | Not a meeting. The meeting regex therefore requires an hh:mm time. |

## 6. Hard cases (where naive rules fail)

- **Bounces look like our own mail.** The sender is @ashbrookgc.com, so a sender-domain check makes them awaiting_reply. Use folder=inbox plus "Undeliverable" (dev: Aster Volt, Ferria Med, Tamra).
- **OOO after our 2nd touch** (Jasp). The naive rule says live because their message is last.
- **Meeting booked with our message last** (Hespon, Brynum: we confirm, then send an invite). The naive rule says awaiting. Brynis Earth has no event at all; the cue is "see you Tuesday 8 December at 14:00".
- **Slots proposed, never confirmed** (Nyxia). Looks like a meeting but is live.
- **Referred/not_now followed by our acknowledgement** (Wylis, Brinon Grid, Emberen Risk). The naive rule says awaiting.
- **not_now with a later funding round** (Quilla, Odelen). The status is not_now but the action is re_engage. The signal name may carry " GmbH"/" AB" or have no domain.
- **Personal-address replies** (e.g. daliae@gmail.com). Map the thread to a company through our outbound recipient.
- **Duplicate CRM companies** (Birchar Assure x2 with different owners). These cause false "unknown owner" or missed conflicts unless you dedupe on domain.
