// Disk saver for the 8 GB Mac. onnxruntime-node ships native binaries for every OS (about 290 MB).
// On a Mac we only need darwin/arm64 (or darwin/x64). Runs after `npm install`.
// Skipped on CI and Vercel (Linux builds need their own binaries), and on non-Mac machines.
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

if (process.platform !== "darwin" || process.env.CI || process.env.VERCEL) process.exit(0);

const root = new URL("../node_modules/", import.meta.url).pathname;
let removed = 0;
const rm = (p) => {
  if (existsSync(p)) {
    rmSync(p, { recursive: true, force: true });
    removed++;
  }
};

const bin = join(root, "onnxruntime-node/bin/napi-v6");
if (existsSync(bin)) for (const os of readdirSync(bin)) if (os !== "darwin") rm(join(bin, os));

// The Node build of transformers.js bundles its own copy of onnxruntime-web; drop the source maps.
const webDist = join(root, "onnxruntime-web/dist");
if (existsSync(webDist)) for (const f of readdirSync(webDist)) if (f.endsWith(".map")) rm(join(webDist, f));

if (removed) console.log(`prune-onnx: removed ${removed} non-Mac binaries / source maps.`);
