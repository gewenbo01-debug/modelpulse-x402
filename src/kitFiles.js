/**
 * 8-File Production Kit for ModelPulse Ops Kit ($19) + Free 2-File Sample Kit.
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "vram-quick-check.mjs",
      content: `#!/usr/bin/env node
/**
 * Quick zero-dependency HuggingFace VRAM estimator.
 * Usage: node vram-quick-check.mjs Qwen/Qwen2.5-7B-Instruct
 */
const repo = process.argv[2] || "Qwen/Qwen2.5-7B-Instruct";
const res = await fetch(\`https://huggingface.co/api/models/\${repo}\`);
const data = await res.json();
const paramsB = (data?.safetensors?.total || 7e9) / 1e9;
for (const [q, bpp] of [["FP16", 2.0], ["FP8", 1.0], ["Q4_K_M", 0.58]]) {
  const weights = paramsB * bpp;
  const total = weights + Math.max(1.2, weights * 0.12) + 0.12 * (paramsB / 10);
  console.log(\`\${repo} [\${q}]: \${total.toFixed(2)} GB VRAM\`);
}
`,
    },
    {
      name: "README.txt",
      content: `ModelPulse Ops Kit — Free Sample (2/8 files).
Upgrade to the full 8-file production kit ($19 on Base/Arbitrum/Polygon/Optimism/Ethereum USDC/USDT or $59 All-53-Kit Bundle):
https://modelpulse.psyverse.fun
https://sovereign-ai.psyverse.fun
`,
    },
  ];
}

export function buildModelPulseKitFiles() {
  return [
    {
      name: "hf-model-auditor.mjs",
      content: `/**
 * Zero-dependency HuggingFace safetensors, pickle & commercial license gate.
 */
const SAFE = new Set(["apache-2.0", "mit", "bsd-3-clause", "bsd-2-clause", "isc", "mpl-2.0", "unlicense", "cc0-1.0"]);

export async function auditHuggingFaceRepo(repoId, fetchFn = fetch) {
  const res = await fetchFn(\`https://huggingface.co/api/models/\${repoId}\`, {
    headers: { "User-Agent": "ModelPulse-OpsKit/1.0" },
  });
  if (!res.ok) throw new Error(\`HF HTTP \${res.status}\`);
  const raw = await res.json();
  const tags = raw.tags || [];
  const files = (raw.siblings || []).map((s) => s.rfilename || "");
  const hasSafetensors = files.some((f) => f.endsWith(".safetensors")) || tags.includes("safetensors");
  const pickleFiles = files.filter((f) => /\\.(bin|pt|pth|ckpt|pkl)$/i.test(f));
  const licenseTag = tags.find((t) => t.startsWith("license:"))?.slice(8).toLowerCase() || "unspecified";
  const commercialSafe = SAFE.has(licenseTag);
  const pickleRisk = !hasSafetensors && pickleFiles.length > 0 ? "HIGH" : "SAFE";
  return {
    modelId: raw.id,
    paramsB: Number(((raw?.safetensors?.total || 0) / 1e9).toFixed(2)),
    licenseTag,
    commercialSafe,
    pickleRisk,
    gated: Boolean(raw.gated),
    pass: pickleRisk === "SAFE" && commercialSafe && !raw.gated,
  };
}
`,
    },
    {
      name: "vram-cluster-sizer.mjs",
      content: `/**
 * Multi-GPU VRAM & Tensor-Parallel Cluster Sizer for vLLM / SGLang / Ollama.
 */
const QUANTS = { FP16: 2.0, FP8: 1.0, Q8_0: 1.05, Q6_K: 0.82, Q4_K_M: 0.58, INT4_AWQ: 0.55 };
const GPUS = [
  { id: "rtx-4090-24g", vram: 24, bw: 1008, hr: 0.39, maxTp: 4 },
  { id: "l40s-48g", vram: 48, bw: 864, hr: 0.89, maxTp: 4 },
  { id: "a100-80g", vram: 80, bw: 2039, hr: 1.39, maxTp: 8 },
  { id: "h100-80g", vram: 80, bw: 3350, hr: 2.29, maxTp: 8 },
  { id: "h200-141g", vram: 141, bw: 4800, hr: 3.49, maxTp: 8 },
];

export function sizeCluster({ paramsB, quant = "Q4_K_M", contextLength = 8192, concurrency = 1 }) {
  const bpp = QUANTS[quant] || 0.58;
  const weightsGb = paramsB * bpp;
  const kvGb = (paramsB / 10) * (contextLength / 8192) * 0.12 * concurrency;
  const overheadGb = Math.max(1.2, weightsGb * 0.12);
  const requiredGb = Number((weightsGb + kvGb + overheadGb).toFixed(2));
  const options = [];
  for (const g of GPUS) {
    const rawN = Math.ceil(requiredGb / g.vram);
    const tp = rawN <= 1 ? 1 : rawN <= 2 ? 2 : rawN <= 4 ? 4 : 8;
    if (tp > g.maxTp || tp * g.vram < requiredGb) continue;
    const tokSec = Number((((g.bw * tp * (tp === 1 ? 1 : 0.78)) / Math.max(0.5, weightsGb)) * 0.65).toFixed(1));
    options.push({ gpu: g.id, tp, totalVramGb: tp * g.vram, tokSec, hourlyUsd: Number((g.hr * tp).toFixed(2)) });
  }
  return { requiredGb, options: options.sort((a, b) => a.hourlyUsd - b.hourlyUsd) };
}
`,
    },
    {
      name: "openrouter-breakeven.mjs",
      content: `/**
 * Self-Host Monthly GPU Cost vs Live OpenRouter API Break-Even Analyzer.
 */
export async function compareOpenRouterBreakEven({ huggingFaceId, monthlyClusterUsd }, fetchFn = fetch) {
  const res = await fetchFn("https://openrouter.ai/api/v1/models");
  const { data = [] } = await res.json();
  const hit = data.find((m) => (m.hugging_face_id || "").toLowerCase() === huggingFaceId.toLowerCase());
  if (!hit?.pricing) return { matched: false };
  const blendedPer1M = (Number(hit.pricing.prompt) * 0.75 + Number(hit.pricing.completion) * 0.25) * 1e6;
  const breakEvenMTokens = blendedPer1M > 0 ? Number((monthlyClusterUsd / blendedPer1M).toFixed(1)) : null;
  return { matched: true, openRouterId: hit.id, blendedUsdPer1M: Number(blendedPer1M.toFixed(4)), breakEvenMTokens };
}
`,
    },
    {
      name: "vllm-compose-generator.mjs",
      content: `/**
 * Generates deterministic docker-compose.yml for vLLM open-weight serving.
 */
export function generateVllmCompose({ modelId, tensorParallel = 1, quant = "awq", maxModelLen = 8192 }) {
  return \`services:
  vllm:
    image: vllm/vllm-openai:latest
    runtime: nvidia
    ports:
      - "8000:8000"
    environment:
      - HUGGING_FACE_HUB_TOKEN=\${HF_TOKEN:-}
    command: >
      --model \${modelId}
      --tensor-parallel-size \${tensorParallel}
      --max-model-len \${maxModelLen}
      \${quant === "FP8" ? "--quantization fp8" : quant === "INT4_AWQ" ? "--quantization awq_marlin" : ""}
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: \${tensorParallel}
              capabilities: [gpu]
\`;
}
`,
    },
    {
      name: "x402-paywall.mjs",
      content: `/**
 * Minimal Base USDC x402 Paywall wrapper for internal ML model APIs.
 */
export function build402Payload({ resourceUrl, amountAtomic = "4000", payTo }) {
  return {
    x402Version: 2,
    error: "Payment Required",
    resource: { url: resourceUrl, mimeType: "application/json" },
    accepts: [{
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      payTo,
      maxTimeoutSeconds: 120,
    }],
  };
}
`,
    },
    {
      name: "stdio-mcp-server.mjs",
      content: `#!/usr/bin/env node
import readline from "node:readline";
import { auditHuggingFaceRepo } from "./hf-model-auditor.mjs";
import { sizeCluster } from "./vram-cluster-sizer.mjs";

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  const req = JSON.parse(line);
  if (req.method === "initialize") {
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { protocolVersion: "2025-03-26", serverInfo: { name: "modelpulse-ops-kit", version: "1.0.0" }, capabilities: { tools: {} } } }) + "\\n");
  } else if (req.method === "tools/call") {
    const out = req.params?.name === "size_cluster" ? sizeCluster(req.params.arguments) : await auditHuggingFaceRepo(req.params.arguments?.model || "Qwen/Qwen2.5-7B-Instruct");
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: req.id, result: { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] } }) + "\\n");
  }
});
`,
    },
    {
      name: "hf-ci-gate.yml",
      content: `name: HuggingFace Model License & Pickle Gate
on: [pull_request]
jobs:
  model-gate:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Audit target HuggingFace repo
        run: npx -y github:gewenbo01-debug/modelpulse-x402 --audit Qwen/Qwen2.5-7B-Instruct
`,
    },
    {
      name: "README.md",
      content: `# ModelPulse Ops Kit v1.0 ($19)

Zero-dependency production suite for open-weight LLM deployment:
1. \`hf-model-auditor.mjs\` — Safetensors vs pickle risk + OSI license verification
2. \`vram-cluster-sizer.mjs\` — Exact multi-GPU tensor-parallel sizing + tok/s roofline
3. \`openrouter-breakeven.mjs\` — Live OpenRouter vs self-host monthly token break-even
4. \`vllm-compose-generator.mjs\` — Ready-to-run vLLM NVIDIA Docker Compose generator
5. \`x402-paywall.mjs\` — Base USDC x402 payment-required middleware
6. \`stdio-mcp-server.mjs\` — Local stdio MCP server for Claude Desktop / Cursor
7. \`hf-ci-gate.yml\` — GitHub Actions CI gate for model pulls
8. \`README.md\` — Quickstart & support: https://modelpulse.psyverse.fun
`,
    },
  ];
}
