import type { NextConfig } from "next";

// Demo build: KIT_DEMO_MODE=1, or any Vercel build unless KIT_DEMO_MODE=0 (mirrors lib/demo.ts).
const DEMO_BUILD = process.env.KIT_DEMO_MODE === "1" || (!!process.env.VERCEL && process.env.KIT_DEMO_MODE !== "0");

const nextConfig: NextConfig = {
  // Hide the Next.js dev badge so the demo screen stays clean.
  devIndicators: false,
  // Pin the project root to this folder (there is a stray package-lock.json higher up).
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  // unpdf ships its own pdf.js build; keep it out of the server bundle.
  serverExternalPackages: ["unpdf", "exceljs", "@huggingface/transformers", "onnxruntime-node", "sharp"],
  // Ship the cached demo run with a Vercel deploy. Demo/Vercel builds skip the 23 MB MiniLM model and the
  // onnxruntime binaries: similarity results are already baked into cache/analysis.json.
  outputFileTracingIncludes: { "/api/*": [...(DEMO_BUILD ? [] : ["./models/**"]), "./fixtures/**", "./cache/analysis.json", "./cache/predictions.json", "./cache/llm/**", "./cache/tts/**"] },
  ...(DEMO_BUILD ? { outputFileTracingExcludes: { "/*": ["./models/**", "./node_modules/onnxruntime-node/**", "./node_modules/onnxruntime-web/**", "./node_modules/@huggingface/transformers/**", "./node_modules/sharp/**", "./node_modules/@img/**"] } } : {}),
};

export default nextConfig;
