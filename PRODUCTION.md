# Path to production: how this runs at Claret

The prototype reads a mailbox export and a CRM export. In production the same pipeline runs inside Claret's own Microsoft tenant.

## 1. Reading mail: Microsoft Graph, read-only
- An Entra ID app registration with the application permission `Mail.Read` only. No send, no delete.
- An Exchange application access policy limits the app to the 10 outreach mailboxes, not the whole tenant.
- The loader in `lib/data.ts` already reads Graph message JSON (`conversationId`, `from.emailAddress`, `toRecipients`, `internetMessageHeaders`, `body`), so the switch is a change of source, not of format.
- Delta queries (`/messages/delta`) fetch only what changed since the last run.

## 2. A scheduled run every morning
- A timer-triggered job (Azure Functions or a container job) runs at 07:00 on each working day.
- Steps: pull new mail, regroup threads, run the deterministic rules, send only changed threads to Claude, refresh funding signals, write the day's actions.
- Every model result is cached by thread content, so unchanged threads cost nothing.

## 3. CRM write-back as suggestions
- Stage changes ("Meeting booked"), new contacts from referrals and 12-month suppressions after a decline are written to the CRM API as suggested updates.
- A person approves each suggestion. Nothing is written silently.

## 4. A human approves every send
- The agent never sends email. Drafts are shown in the app and copied into Outlook by the banker.
- Optional later step: save drafts into the banker's Outlook Drafts folder (needs `Mail.ReadWrite`, still no send).

## 5. Data stays in their tenant, UK or EU region
- The app, database and cache run in Claret's Azure subscription in UK South or West Europe.
- Model calls go to Claude through a UK or EU regional endpoint (for example Claude on Amazon Bedrock or Google Vertex AI in an EU region), under Claret's own agreement.
- No mail content is stored outside the tenant. Prompts send only the latest messages of a thread, with quoted history stripped.

## 6. Audit log
- Every status change, correction, snooze, reassignment, CRM suggestion and "marked sent" is logged with who and when (see the audit log in the "How this runs at Claret" tab).
- In production this is an append-only table.

## 7. Monitoring accuracy with the correction log
- Low-confidence threads go to the "Needs a human look" queue instead of being guessed.
- Every one-click correction becomes a labelled example.
- Weekly: accuracy per status from the corrections, the misses reviewed, rules or prompt adjusted, and the change re-scored on the labelled set before release. The Evaluation tab is that report.

## The trust stack (harness on every thread and draft, cheapest first)
- **L1 Schema gates.** Every model output is validated against a JSON schema. An invalid row is rejected and the thread falls back to the rules and the "Needs a human look" queue.
- **L2 Bounded outputs.** Status is one of the 7 values, confidence is clamped to 0..1, dates must be valid and revisit or meeting dates not in the past, and the evidence quote must be a verbatim substring of the email (quoted history stripped) or it is rejected.
- **L3 Deterministic rule gates.** Code, not the model, decides bounces, out-of-office replies, calendar invites (Graph eventMessage), "our message is last", working-day due dates, the 3-touch limit, 12-month suppression, conflicts, the debt window and missed money.
- **L4 Provenance.** Every status links to a message id, every wake-up to a signal id, every draft fact to the thread, CRM record or signal; unsupported facts are flagged.
- **L5 Verifier.** Every draft is checked (no invented facts, no terms, rates or promises, right recipient, contact allowed, under 120 words). A failure is regenerated once with the reasons; if it still fails it is shown amber, never as ready.
- **L6 Human in the loop.** Nothing is sent or written to the CRM automatically; the banker approves every send and every stage suggestion, and corrections go to the audit log.

## Evals (before shipping, not per thread)
- labels_dev and score.py against the last-sender baseline, with the confusion table and misses (Evaluation tab).
- `npm test`: an offline pack with answer keys (all 7 statuses, an injection email, "let's find time next week", a funding revival, a conflict) plus deterministic graders (status accuracy, verbatim evidence, draft checker, stop list, banned words). It writes EVAL.md with the pass bar written first.

## Rollout
1. Week 1: shadow mode for two bankers, read-only, compare against their own view.
2. Week 2: whole team, drafts and morning briefing on.
3. Week 3: CRM suggestions on, with approval.
