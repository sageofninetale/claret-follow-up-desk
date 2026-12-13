# Deploying Claret to Vercel (demo mode)

Nothing here has been run yet. The repo is initialised and staged locally, not committed or pushed.

## What demo mode does

Demo mode is on when `KIT_DEMO_MODE=1`, or automatically on any Vercel deploy (`VERCEL` is set) unless `KIT_DEMO_MODE=0`.

- analyse, draft, prep: serve the committed cache (`cache/analysis.json`, `cache/llm/*.json`). No `claude` CLI, no disk writes. A draft or prep pack with no cached result falls back to the built-in template.
- state: triage, corrections, snoozes and settings are kept per visitor in a browser cookie (`claret_demo_state`), not in `cache/state.json`.
- tts: serves only cached mp3s from `cache/tts/`. Never calls ElevenLabs, so visitors cannot spend credits. No cached mp3 means a 204, and the browser speaks instead.
- The MiniLM model (`models/`) is not shipped. Similarity results are already in `cache/analysis.json`.

Check locally:

```bash
KIT_DEMO_MODE=1 npm run build
KIT_DEMO_MODE=1 npx next start -p 3002
```

## 0. Before committing (do this first)

Another agent may have changed files since staging. Refresh the cache if the data changed, then re-stage and check for secrets:

```bash
cd ~/Desktop/FDE-Hackathon-Ready-Kit/claret-app
npx tsx scripts/analyse.ts          # only if data or prompts changed; refreshes cache/analysis.json
git add -A
git status --short | grep -i env    # must show only .env.example
git grep --cached -nIE 'sk-[A-Za-z0-9_-]{8,}|xi-[A-Za-z0-9]{8,}' || echo "no keys staged"
git commit -m "Claret hackathon app with Vercel demo mode"
```

## 1. Private GitHub repo and push

```bash
gh repo create claret-app --private --source=. --remote=origin --push
```

(Repo name is a suggestion. Add `--description "..."` if wanted.)

## 2. Import to Vercel

### Option A: CLI

```bash
npx vercel@latest login                       # if not logged in
npx vercel@latest link --yes                  # creates the project in your default scope
npx vercel@latest git connect                 # optional: connect the GitHub repo for auto deploys
printf 1 | npx vercel@latest env add KIT_DEMO_MODE production
printf 1 | npx vercel@latest env add KIT_DEMO_MODE preview
printf skip | npx vercel@latest env add ONNXRUNTIME_NODE_INSTALL production
printf skip | npx vercel@latest env add ONNXRUNTIME_NODE_INSTALL preview
npx vercel@latest deploy --prod
```

### Option B: dashboard

1. vercel.com/new, then Import the private `claret-app` repo.
2. Framework: Next.js (auto). Root directory: `./`. Build command and output: defaults.
3. Environment variables (Production and Preview):
   - `KIT_DEMO_MODE` = `1`
   - `ONNXRUNTIME_NODE_INSTALL` = `skip` (stops onnxruntime downloading extra binaries during install; not used in demo mode)
4. Deploy.

Do not add `ELEVENLABS_API_KEY` or `ANTHROPIC_API_KEY` for the demo. They are not needed.

## 3. Optional: live Claude calls on Vercel

Only if you want drafts and prep packs generated live (this spends API credit on every uncached request from any visitor):

- `KIT_DEMO_MODE` = `0`
- `KIT_BACKEND` = `anthropic`
- `ANTHROPIC_API_KEY` = your key (mark it Sensitive)
- `KIT_ANTHROPIC_MODEL` = `claude-opus-5-5` (optional, this is the default)

Then redeploy (env vars apply only to new deployments). Even with live calls on, a Vercel deploy stays read-only: the full re-analysis is disabled, state stays in the cookie, and TTS never calls ElevenLabs. Cached results are still served first.

## Rollback

1. Instant: `npx vercel@latest rollback <previous-deployment-url>`, or Deployments, then the previous one, then Instant Rollback.
2. Rollback pauses auto-assignment, so later pushes will not go live until you run `npx vercel@latest promote <deployment-url>`.
3. Bad env change: fix it in Settings, Environment Variables, then redeploy.
4. Bad code: `git revert HEAD && git push` triggers a fresh deploy.
5. Take it offline: Settings, Deployment Protection (Vercel Authentication on all deployments), or delete the project.
