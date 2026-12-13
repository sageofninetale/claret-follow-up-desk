// npm run subjects: subject-line styles vs historical reply rate on this mailbox. Writes cache/subject-styles.json.
import { writeFileSync } from "node:fs";
import { loadAnalysis } from "../lib/analyse";
import { subjectStats } from "../lib/subjects";
const s = subjectStats(loadAnalysis()!);
writeFileSync("cache/subject-styles.json", JSON.stringify(s, null, 1));
console.log(`${s.threads} threads, overall historical reply rate ${(s.overallReplyRate * 100).toFixed(1)}%`);
for (const g of s.groups) console.log(`  ${g.label.padEnd(40)} n=${String(g.n).padStart(3)}  replied ${(g.replyRate * 100).toFixed(1)}%  meeting ${(g.meetingRate * 100).toFixed(1)}%${g.lowSample ? "  (low sample)" : ""}`);
if (s.unused.length) console.log(`  not used in this mailbox: ${s.unused.join(", ")}`);
if (s.ab) console.log(`A/B ${s.ab.a} (n=${s.ab.nA}, ${(s.ab.rateA * 100).toFixed(1)}%) vs ${s.ab.b} (n=${s.ab.nB}, ${(s.ab.rateB * 100).toFixed(1)}%): z=${s.ab.z.toFixed(2)}, p=${s.ab.p.toFixed(3)}. ${s.ab.note}`);
