# Follow-up Desk: performance

Run 2026-12-13 11:07 UTC against `https://claret-follow-up-desk.vercel.app` (desk at `/desk`). Headless Google Chrome, 1440x900, no throttling, cold browser context per load. Page vitals are the median of 3 loads. API and UI figures are p50/p95 by nearest rank (with 10 samples, p95 is the slowest call).

## Budgets

| Measure | Result | Budget | Pass/fail |
|---|---|---|---|
| Landing (/) LCP | 0.52 s | under 2.50 s | PASS |
| Landing (/) CLS | 0.000 | under 0.100 | PASS |
| Desk (/desk) LCP | 1.04 s | under 2.50 s | PASS |
| Desk (/desk) CLS | 0.000 | under 0.100 | PASS |
| /api/state p95 | 572 ms | under 500 ms | FAIL |
| Cached draft p95 | 247 ms | under 300 ms | PASS |
| Triage open p95 | 17 ms | under 300 ms | PASS |

Overall: **FAIL** (6 of 7 within budget).

## Page loads (median)

| Page | TTFB | DOMContentLoaded | Load | LCP | CLS | JS transferred |
|---|---|---|---|---|---|---|
| Landing (/) | 389 ms | 513 ms | 563 ms | 524 ms | 0.000 | 160 KB (8 files) |
| Desk (/desk) | 228 ms | 397 ms | 490 ms | 1036 ms | 0.000 | 156 KB (7 files) |

## API latency (10 calls each)

| Route | p50 | p95 | First (warm-up) call |
|---|---|---|---|
| `/api/state` | 463 ms | 572 ms | n/a |
| `/api/draft (cached)` | 160 ms | 247 ms | 331 ms |
| `/api/prep (cached)` | 146 ms | 157 ms | 151 ms |

Draft key `AAQkAGI2eR1EHGFOS-FtIMpvWThiBx3HVDyiQkvpfbitcw4svNfQLFqPzOc2_hGy=`, prep key `AAQkAGI2uO2K7bEyHNdghue__DHwbqRQeMZjhaXH5_5QIWAG7lspkaTJ3YugH8_-=`. `/api/tts` and `/api/analyse` are not timed: TTS can spend ElevenLabs credits and analyse re-runs the Claude pipeline.

## Interactions (5 runs each)

| Interaction | p50 | p95 |
|---|---|---|
| Triage open (T to overlay painted) | 8 ms | 17 ms |
| Draft panel open (click to draft painted, cached) | 205 ms | 304 ms |

## Notes

- If the target is `next dev`, JS size and first-load timings include dev-mode bundles and on-demand compilation. Run against `next start` or the Vercel URL for production numbers.
- Re-run: `npm run test:perf` (set `BASE_URL` for Vercel, `RUNS` for more page loads).
