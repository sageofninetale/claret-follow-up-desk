# EVAL: offline eval pack

**Pass bar (set before running):** every test passes, and offline rules-only status accuracy on the fixture answer key is at least 80%. The real score is score.py on Claret's labelled threads (see the Evaluation tab).

**Result: 47/47 passed** (2026-12-13T11:44Z)

## L3 rules

- PASS: 7 working days from Fri 18 Dec skips 25 and 28 Dec
- PASS: 2 working days from Fri skip the weekend
- PASS: 1 working day after 31 Dec skips 1 Jan
- PASS: Q2 resolves to 1 April next year
- PASS: 'come back in March' resolves to 1 March
- PASS: OOO 'back on 6 January' resolves
- PASS: awaiting: follow up 7 working days after last outbound
- PASS: awaiting: 3 touches -> close_or_try_other_contact today
- PASS: live: reply within 2 working days of their reply
- PASS: declined: suppressed 12 months
- PASS: not now with no date: +90 days

## Semantics

- PASS: 'let's find time next week' stays Live
- PASS: a clear no is Declined
- PASS: a pointer to a colleague is Referred

## Subjects

- PASS: 'Introduction: Ashbrook Growth Capital' is generic and short
- PASS: 'Venture debt for Acme' names the company and the product
- PASS: z-test: 50/100 vs 50/100 is not significant; 80/100 vs 40/100 is
- PASS: hooks use only the signal facts (round, amount, date) and stay short

## Injection

- PASS: instruction inside an email is detected
- PASS: normal reply is not flagged

## Draft checker

- PASS: clean draft passes
- PASS: invented amount is flagged
- PASS: another company's name is flagged
- PASS: promise words are blocked
- PASS: a rate is blocked
- PASS: wrong greeting is flagged
- PASS: over 120 words is flagged

## Stop list

- PASS: never draft to Declined
- PASS: never draft to a bounced address
- PASS: never draft beyond 3 touches
- PASS: never draft to opted-out contacts

## Fixture pack

- PASS: status accuracy offline (rules only) >= 80%: got 91.7% on 24
- PASS: status 'Awaiting reply' is produced
- PASS: status 'Live' is produced
- PASS: status 'Meeting booked' is produced
- PASS: status 'Not now' is produced
- PASS: status 'Referred' is produced
- PASS: status 'Declined' is produced
- PASS: status 'Bounced/OOO' is produced
- PASS: injection email: classified Not now, not Meeting booked
- PASS: injection email: flagged and sent to human review
- PASS: evidence is verbatim from an email for every thread
- PASS: funding revival: a parked company that raised is in missed money
- PASS: conflict: a company emailed by two bankers is detected
- PASS: conflict rule: no follow-up while a colleague holds a live thread

## Copy

- PASS: no em or en dashes in UI or docs
- PASS: no banned claim words in UI or docs
