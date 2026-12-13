# Follow-up Desk: the outreach follow-up agent for Claret Capital

## The problem (and what it costs)
Claret's 10 bankers email VC-backed companies from Outlook and track them in a CRM. Nothing tracks what happens after the first email: no flag when a follow-up is due, no list of unanswered threads, no shared view of who is talking to whom. That costs about half a day per person per week (roughly 5 banker-days every week across the team), plus missed follow-ups and the same company being contacted by two people.

## The solution
Follow-up Desk reads the outreach mailbox and the CRM export, works out the state of every thread (Awaiting reply, Live, Meeting booked, Not now, Referred, Declined, Bounced/OOO), and tells each banker what to do today, with a reason, a due date and a ready-to-approve draft in their own tone. A human approves every send.

## Stand-out features (and the judging criterion each serves)
1. **Missed-money report** (client value). "In this mailbox, N companies raised after nobody followed up": companies that said "not now", got no follow-up, then raised per the funding signals. Click through to the list.
2. **Keyboard triage focus mode** (client value, demo clarity). One action fills the screen with the reason and the draft. Enter marks sent (logged only), S snoozes, R reassigns with a handover note, E edits, Down skips. A counter shows "cleared 5 of 8 in 0:40".
3. **Evidence quote on every status** (technical quality, working solution). The exact sentence that caused the status is highlighted, and it opens the thread with that sentence marked. Quotes are checked verbatim against the email; if the model's quote is not found, confidence drops.
4. **"Needs a human look" queue** (technical quality). Low-confidence threads are not guessed: they go to a review list where one click confirms or corrects. Corrections are stored, counted and logged.
5. **Funding wake-up and debt-window flag** (client value). Signals are matched to companies by domain, then by local embedding similarity. Parked or stalled companies that just raised jump to the top with "Debt window open", and the draft mentions the raise.
6. **Meeting prep pack with .ics** (client value). For "Meeting booked": stage, story so far with links to the emails, what is new, 3 to 5 diligence questions, the agreed time, attendees and link, a time-zone check, a one-click .ics with the pack in the invite body, and a queued CRM stage suggestion.
7. **Voice morning briefing** (demo clarity). A 45 second per-person script read aloud (ElevenLabs if configured, else browser speech) with live captions for a loud room.
8. **Conflict resolver** (client value). Companies contacted by more than one person, a recommended single owner (warmest thread, then most recent inbound, then CRM owner) and a drafted handover note.

## How it works
- **Ingest:** Graph-format messages grouped by `conversationId` (fallback: normalised subject plus external participant); matched to CRM by contact email, domain, company name in the subject, then name similarity with a local MiniLM embedding model (offline, no cost).
- **Rules first:** bounces and auto-replies from headers, subject and body patterns; "our message last, no human reply" = Awaiting reply. Rules handle the certain cases at near 100%.
- **Claude for meaning:** the remaining threads go to Claude (Opus via the Claude Code CLI, batched 8 threads per call, 6 in parallel, every result cached to disk) for status, confidence, a verbatim evidence sentence, and extracted dates, referrals and meeting details.
- **Next actions in code, not in the model:** the brief's default table, in working days (weekends and UK bank holidays skipped), all editable on the Settings page with instant recompute.
- **Dashboard:** Next.js app with My actions, Team pipeline, Conflicts, Needs a human look, Missed money, Evaluation, Settings, and How this runs at Claret.

## Trust stack (technical quality)
L1 schema gates, L2 bounded outputs (verbatim evidence or rejected), L3 deterministic rule gates (bounces, OOO, calendar invites, due dates, touch limits, conflicts, all in code), L4 provenance (every fact links to a message, CRM record or signal), L5 verifier (draft checker with one self-correction pass), L6 human in the loop (nothing sent or written automatically). Plus a prompt-injection guard and an offline eval pack (`npm test`, 43 checks, EVAL.md).

## Accuracy
On Claret's 40 labelled dev threads, scored with their score.py: **ACCURACY_OURS** status accuracy, versus **ACCURACY_BASELINE** for a last-sender rule computed the same way (the brief quotes about 60%). Deterministic rules alone score RULES_ONLY; Claude only decides the ambiguous human replies. We predict all 250 threads (predictions.json) with due dates from the default rules. The Evaluation tab shows the confusion table and every miss.

## Stack
Next.js 16, React 19, Tailwind 4, TypeScript; Claude (Opus) through the Claude Code CLI with JSON-schema output, Anthropic SDK backend ready; transformers.js with all-MiniLM-L6-v2 running locally; file-based cache, state and audit log; Python `score.py` for the official score.

## Path to production
Read-only Graph `Mail.Read` through an Entra ID app registration limited to the outreach mailboxes; a scheduled run each working morning; CRM write-back only as suggested updates a person approves; a human approves every send; runs in Claret's tenant in a UK or EU region; an audit log of every status change and correction; accuracy monitored weekly from the correction log. Details in `PRODUCTION.md`.

## Next steps
Live Graph connector in shadow mode for two bankers; warm-intro routing through VC partners; weekly digest for the partners; saving drafts straight into Outlook Drafts.
