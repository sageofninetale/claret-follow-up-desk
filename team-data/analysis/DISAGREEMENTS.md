# Disagreements: rules_classifier vs analyst rules.py

Sources compared:
- `predictions_rules.json` from `rules_classifier.py` (this layer)
- `rules_pred.json` from the analyst's `rules.py`
- `claret-app/predictions.json` (the hybrid file) did not exist at reconciliation time (about 11:05). Rerun the diff when it lands.

Both files score 40/40 on dev. Across the 250 threads, the two files disagree on 4 threads. Two of them are status disagreements and the other two are due-date only. The reconciled output is `predictions_final.json`, covering all 250 threads.

| Thread (prefix) | Last messages (stripped) | Rules | Analyst | Final | Why (general rule) |
|---|---|---|---|---|---|
| AAQkAGI2a2HmEd | IN 24 Sep: "Appreciate the outreach, but we signed a debt facility with another lender last month, so we're covered." | declined, 2027-09-24 | live, 2026-09-28 | **declined**, 2027-09-24 | The company already has a facility from another lender. That is a clear no, so we suppress for 12 months. The coordinator confirms this "another lender" rule. |
| AAQkAGI20uqDHy | IN 29 Oct: same "another lender ... we're covered". Then OUT 30 Oct: "No problem at all, thanks for replying!" | declined, 2027-10-29 | awaiting_reply, 2026-11-10 | **declined**, 2027-10-29 | Same rule. Our polite acknowledgement after a decline does not reopen the thread. |
| AAQkAGI2hiaatE | OUT 6 Nov, OUT 16 Nov, IN 16 Nov OOO ("back on 19 November"), OUT 23 Nov: "Last ping from me, I promise." | awaiting_reply, close_or_try_other_contact, today | awaiting_reply, follow_up, 2026-12-02 | **close_or_try_other_contact**, 2026-12-13 | An OOO is not a reply. That leaves 3 unanswered outbound touches, which means close. The dev pattern OOO (three outbound, no reply) is labelled close. |
| AAQkAGI2Zsif3l | OUT 16 Nov, OUT 27 Nov, IN 27 Nov "discuss with our CFO", OUT 30 Nov (our answer), OUT 9 Dec "Final follow-up from me." | **was** follow_up 2026-12-18, **now** close, today | close_or_try_other_contact, today | **close_or_try_other_contact**, 2026-12-13 | Touch count = outbound messages minus our direct answer to each human reply. The dev labels OIOO and OOIO both say "touch 3 of 3", so 2 touches have been counted in each. Here that gives 4 - 1 = 3, so close. I adopted the analyst's result and changed the rule. |

The status counts are now the same as the analyst's, except for the 2 "another lender" threads. Final status mix: awaiting_reply 105, live 45, not_now 28, meeting_booked 22, bounced_ooo 19, declined 18, referred 13.
