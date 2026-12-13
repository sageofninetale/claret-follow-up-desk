# Follow-up Desk: performance

Run 2026-12-13 11:00 UTC against `http://localhost:3001` (desk at `/desk`). Headless Google Chrome, 1440x900, no throttling, cold browser context per load. Page vitals are the median of 3 loads. API and UI figures are p50/p95 by nearest rank (with 10 samples, p95 is the slowest call).

## Budgets

| Measure | Result | Budget | Pass/fail |
|---|---|---|---|
| Landing (/) LCP | 0.08 s | under 2.50 s | PASS |
| Landing (/) CLS | 0.000 | under 0.100 | PASS |
| Desk (/desk) LCP | 0.30 s | under 2.50 s | PASS |
| Desk (/desk) CLS | 0.000 | under 0.100 | PASS |
| /api/state p95 | 49 ms | under 500 ms | PASS |
| Cached draft p95 | 8 ms | under 300 ms | PASS |
| Triage open p95 | 34 ms | under 300 ms | PASS |

Overall: **PASS** (7 of 7 within budget).

## Page loads (median)

| Page | TTFB | DOMContentLoaded | Load | LCP | CLS | JS transferred |
|---|---|---|---|---|---|---|
| Landing (/) | 27 ms | 57 ms | 143 ms | 76 ms | 0.000 | 790 KB (16 files) |
| Desk (/desk) | 18 ms | 36 ms | 140 ms | 300 ms | 0.000 | 818 KB (17 files) |

## API latency (10 calls each)

| Route | p50 | p95 | First (warm-up) call |
|---|---|---|---|
| `/api/state` | 43 ms | 49 ms | n/a |
| `/api/draft (cached)` | 5 ms | 8 ms | 12 ms |
| `/api/prep (cached)` | 4 ms | 5 ms | 14 ms |

Draft key `AAQkAGI2eR1EHGFOS-FtIMpvWThiBx3HVDyiQkvpfbitcw4svNfQLFqPzOc2_hGy=`, prep key `AAQkAGI2uO2K7bEyHNdghue__DHwbqRQeMZjhaXH5_5QIWAG7lspkaTJ3YugH8_-=`. `/api/tts` and `/api/analyse` are not timed: TTS can spend ElevenLabs credits and analyse re-runs the Claude pipeline.

## Interactions (5 runs each)

| Interaction | p50 | p95 |
|---|---|---|
| Triage open (T to overlay painted) | 32 ms | 34 ms |
| Draft panel open (click to draft painted, cached) | 44 ms | 69 ms |

## Notes

- If the target is `next dev`, JS size and first-load timings include dev-mode bundles and on-demand compilation. Run against `next start` or the Vercel URL for production numbers.
- Re-run: `npm run test:perf` (set `BASE_URL` for Vercel, `RUNS` for more page loads).
