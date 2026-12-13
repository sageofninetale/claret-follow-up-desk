# Follow-up Desk: performance

Run 2026-12-13 11:23 UTC against `https://claret-follow-up-desk.vercel.app` (desk at `/desk`). Headless Google Chrome, 1440x900, no throttling, cold browser context per load. Page vitals are the median of 3 loads. API and UI figures are p50/p95 by nearest rank (with 10 samples, p95 is the slowest call).

## Budgets

| Measure | Result | Budget | Pass/fail |
|---|---|---|---|
| Landing (/) LCP | 0.56 s | under 2.50 s | PASS |
| Landing (/) CLS | 0.000 | under 0.100 | PASS |
| Desk (/desk) LCP | 0.88 s | under 2.50 s | PASS |
| Desk (/desk) CLS | 0.000 | under 0.100 | PASS |
| /api/state p95 | 149 ms | under 500 ms | PASS |
| Cached draft p95 | 253 ms | under 300 ms | PASS |
| Triage open p95 | 26 ms | under 300 ms | PASS |

Overall: **PASS** (7 of 7 within budget).

## Page loads (median)

| Page | TTFB | DOMContentLoaded | Load | LCP | CLS | JS transferred |
|---|---|---|---|---|---|---|
| Landing (/) | 329 ms | 548 ms | 612 ms | 556 ms | 0.000 | 164 KB (8 files) |
| Desk (/desk) | 272 ms | 584 ms | 614 ms | 876 ms | 0.000 | 160 KB (7 files) |

## API latency (10 calls each)

| Route | p50 | p95 | First (warm-up) call |
|---|---|---|---|
| `/api/state` | 96 ms | 149 ms | n/a |
| `/api/draft (cached)` | 87 ms | 253 ms | 278 ms |
| `/api/prep (cached)` | 83 ms | 351 ms | 86 ms |

Draft key `AAQkAGI2eR1EHGFOS-FtIMpvWThiBx3HVDyiQkvpfbitcw4svNfQLFqPzOc2_hGy=`, prep key `AAQkAGI2uO2K7bEyHNdghue__DHwbqRQeMZjhaXH5_5QIWAG7lspkaTJ3YugH8_-=`. `/api/tts` and `/api/analyse` are not timed: TTS can spend ElevenLabs credits and analyse re-runs the Claude pipeline.

## Interactions (5 runs each)

| Interaction | p50 | p95 |
|---|---|---|
| Triage open (T to overlay painted) | 19 ms | 26 ms |
| Draft panel open (click to draft painted, cached) | 122 ms | 173 ms |

## Notes

- If the target is `next dev`, JS size and first-load timings include dev-mode bundles and on-demand compilation. Run against `next start` or the Vercel URL for production numbers.
- Re-run: `npm run test:perf` (set `BASE_URL` for Vercel, `RUNS` for more page loads).
