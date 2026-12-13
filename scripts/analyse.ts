// Full run: classify (cached), then pre-generate every draft and prep pack due today so the demo never waits.
import { analyse } from "../lib/analyse";
import { draft } from "../lib/drafts";
import { pool } from "../lib/llm";
import { prepPack } from "../lib/prep";
import { loadState } from "../lib/state";
import { buildView } from "../lib/view";
const useLLM = !process.argv.includes("--no-llm");
const warm = !process.argv.includes("--no-warm");
const t0 = Date.now();
(async () => {
  const a = await analyse({ useLLM, log: (s) => console.log(s) });
  const c: Record<string, number> = {};
  for (const t of a.threads) c[t.status] = (c[t.status] ?? 0) + 1;
  console.log(a.stats, c, `${((Date.now() - t0) / 1000).toFixed(1)}s`, a.backend);
  const v = buildView(a, loadState());
  console.log(`eval: ours ${(v.evaluation.ours * 100).toFixed(1)}% vs baseline ${(v.evaluation.baseline * 100).toFixed(1)}% on ${v.evaluation.n}`);
  if (!useLLM || !warm) return;
  const jobs = v.items.filter((i) => i.draftKind !== "none" || i.status === "Meeting booked" || i.warmRoute);
  let n = 0;
  await pool(jobs, Number(process.env.KIT_CONCURRENCY || 6), async (i) => {
    const t = a.threads.find((x) => x.key === i.key)!;
    try { if (i.draftKind !== "none") await draft(a, t, i.draftKind, i.owner, i.ownerName); if (i.status === "Meeting booked") await prepPack(a, i.key); if (i.warmRoute) await draft(a, t, "warmintro", i.owner, i.ownerName); } catch (e) { console.log("warm fail", (e as Error).message); }
    if (++n % 5 === 0) console.log(`warm ${n}/${jobs.length}`);
  });
  console.log(`warmed ${jobs.length} drafts in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
})();
