import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAY_TO_ADDRESS, PRICING } from "../src/config.js";
import { buildLlmsTxt, buildOpenApiSpec, buildX402Catalog } from "../src/discovery.js";
import {
  auditModel,
  classifyLicense,
  computeVramFit,
  estimateVramTable,
  fetchHfTrending,
  inspectWeightSecurity,
  validateAuditParams,
  validateModelRepoId,
  validateVramFitParams,
} from "../src/modelEngine.js";
import { routeRequest } from "../src/router.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  evaluateStablecoinReceipt,
  getKitManifest,
  issueKitToken,
  verifyKitToken,
} from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

function makeMockFetch() {
  return async (url) => {
    const s = String(url);
    if (s.includes("huggingface.co/api/models/evil/pickle-model")) {
      return new Response(
        JSON.stringify({
          id: "evil/pickle-model",
          author: "evil",
          gated: false,
          downloads: 120,
          likes: 3,
          tags: ["license:cc-by-nc-4.0"],
          siblings: [{ rfilename: "pytorch_model.bin" }],
          config: { model_type: "llama" },
        }),
        { status: 200 }
      );
    }
    if (s.includes("huggingface.co/api/models/Qwen/Qwen2.5-7B-Instruct")) {
      return new Response(
        JSON.stringify({
          id: "Qwen/Qwen2.5-7B-Instruct",
          author: "Qwen",
          gated: false,
          downloads: 4829243,
          likes: 1616,
          trendingScore: 48,
          tags: ["safetensors", "license:apache-2.0"],
          config: { model_type: "qwen2", max_position_embeddings: 32768 },
          safetensors: { total: 7615616512 },
          siblings: [{ rfilename: "model-00001.safetensors" }],
        }),
        { status: 200 }
      );
    }
    if (s.includes("openrouter.ai/api/v1/models")) {
      return new Response(
        JSON.stringify({
          data: [
            {
              id: "qwen/qwen-2.5-7b-instruct",
              hugging_face_id: "Qwen/Qwen2.5-7B-Instruct",
              name: "Qwen 2.5 7B",
              context_length: 32768,
              pricing: { prompt: "0.00000004", completion: "0.00000010" },
            },
          ],
        }),
        { status: 200 }
      );
    }
    if (s.includes("huggingface.co/api/models?")) {
      return new Response(
        JSON.stringify([
          {
            id: "deepseek-ai/DeepSeek-R1",
            author: "deepseek-ai",
            downloads: 2165477,
            likes: 13727,
            trendingScore: 145,
            gated: false,
            tags: ["license:mit"],
            safetensors: { total: 684489845504 },
          },
          {
            id: "research/nc-only",
            author: "research",
            downloads: 500,
            likes: 10,
            trendingScore: 12,
            gated: false,
            tags: ["license:cc-by-nc-4.0"],
          },
        ]),
        { status: 200 }
      );
    }
    if (s.includes("facilitator.payai.network/verify")) {
      return new Response(JSON.stringify({ isValid: true, payer: "0x1111111111111111111111111111111111111111" }), {
        status: 200,
      });
    }
    if (s.includes("facilitator.payai.network/settle")) {
      return new Response(
        JSON.stringify({ success: true, transaction: "0xabc123", network: "eip155:8453" }),
        { status: 200 }
      );
    }
    return new Response("{}", { status: 404 });
  };
}

async function testValidationAndModelEngine() {
  assert.equal(validateModelRepoId("Qwen/Qwen2.5-7B-Instruct").ok, true);
  assert.equal(validateModelRepoId("http://127.0.0.1/evil").ok, false);
  assert.equal(validateModelRepoId("../etc/passwd").ok, false);
  assert.equal(validateAuditParams({ model: "Qwen/Qwen2.5-7B-Instruct" }).ok, true);
  assert.equal(validateVramFitParams({ paramsB: 70, quant: "Q4_K_M" }).ok, true);
  assert.equal(validateVramFitParams({ paramsB: 70, quant: "BAD_QUANT" }).ok, false);

  assert.equal(classifyLicense(["license:apache-2.0"]).status, "COMMERCIAL_SAFE");
  assert.equal(classifyLicense(["license:cc-by-nc-4.0"]).status, "NON_COMMERCIAL");
  assert.equal(inspectWeightSecurity([{ rfilename: "model.bin" }], []).pickleRisk, "HIGH");
  assert.equal(inspectWeightSecurity([{ rfilename: "model.safetensors" }], ["safetensors"]).pickleRisk, "SAFE");

  const table = estimateVramTable(70, 8192, 1);
  const fp16 = table.find((r) => r.precision === "FP16");
  const q4 = table.find((r) => r.precision === "Q4_K_M");
  assert.ok(fp16.totalVramGb > 140);
  assert.ok(q4.totalVramGb > 40 && q4.totalVramGb < 55);

  const mockFetch = makeMockFetch();
  const safeAudit = await auditModel({ model: "Qwen/Qwen2.5-7B-Instruct" }, mockFetch);
  assert.equal(safeAudit.readinessVerdict, "PASS");
  assert.equal(safeAudit.parametersBillions, 7.62);
  assert.ok(safeAudit.auditReceipt.length === 64);

  const evilAudit = await auditModel({ model: "evil/pickle-model" }, mockFetch);
  assert.equal(evilAudit.readinessVerdict, "BLOCK");
  assert.equal(evilAudit.weightSecurity.pickleRisk, "HIGH");

  const fit = await computeVramFit({ model: "Qwen/Qwen2.5-7B-Instruct", quant: "Q4_K_M", concurrency: 2 }, mockFetch);
  assert.ok(fit.bestCloudFit);
  assert.equal(fit.openRouterComparison.openRouterId, "qwen/qwen-2.5-7b-instruct");
  assert.ok(fit.bestCloudFit.breakEvenMillionsMonthly > 0);

  const trending = await fetchHfTrending({ kind: "models", license: "commercial", limit: 10 }, mockFetch);
  assert.equal(trending.models.length, 1);
  assert.equal(trending.models[0].id, "deepseek-ai/DeepSeek-R1");
  console.log("PASS testValidationAndModelEngine");
}

function testZipAndMultiChainVerifier() {
  const manifest = getKitManifest();
  assert.equal(manifest.totalFiles, 8);
  assert.equal(manifest.priceUsd, PRICING.kitUsd);

  const fullZip = buildZipBuffer();
  assert.equal(fullZip.subarray(0, 4).toString("hex"), "504b0304");
  const sampleZip = buildSampleZipBuffer();
  assert.equal(sampleZip.subarray(0, 4).toString("hex"), "504b0304");

  const token = issueKitToken({
    payer: "0x1111111111111111111111111111111111111111",
    chain: "arbitrum",
    tokenSymbol: "USDT",
    txHash: "0x" + "a".repeat(64),
    amountUsd: 19,
  });
  assert.equal(verifyKitToken(token).valid, true);
  assert.equal(verifyKitToken(token + "tamper").valid, false);

  const receipt = {
    status: "0x1",
    from: "0x1111111111111111111111111111111111111111",
    logs: [
      {
        address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", // Arbitrum USDT
        topics: [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          "0x0000000000000000000000001111111111111111111111111111111111111111",
          "0x000000000000000000000000" + PAY_TO_ADDRESS.slice(2).toLowerCase(),
        ],
        data: "0x" + (19_000_000).toString(16),
      },
    ],
  };
  const check = evaluateStablecoinReceipt({ receipt, chainKey: "arbitrum" });
  assert.equal(check.verified, true);
  assert.equal(check.tokenSymbol, "USDT");
  console.log("PASS testZipAndMultiChainVerifier");
}

async function testHttpRouterAndDiscovery() {
  const mockFetch = makeMockFetch();
  const server = http.createServer((req, res) => routeRequest(req, res, { fetchFn: mockFetch }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    for (const p of [
      "/",
      "/icon.svg",
      "/robots.txt",
      "/sitemap.xml",
      "/llms.txt",
      "/.well-known/x402.json",
      "/.well-known/mcp.json",
      "/openapi.json",
      "/api/health",
      "/api/kit-manifest",
      "/api/sample-kit",
      "/api/sample/audit",
      "/api/sample/vram-fit",
      "/api/sample/trending",
      "/api/scan?model=Qwen/Qwen2.5-7B-Instruct",
      "/report?model=Qwen/Qwen2.5-7B-Instruct",
      "/badge.svg?model=Qwen/Qwen2.5-7B-Instruct",
      "/guides/llm-vram-quantization-calculator",
    ]) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, `GET ${p} failed`);
      const head = await fetch(`${base}${p}`, { method: "HEAD" });
      assert.equal(head.status, 200, `HEAD ${p} failed`);
    }

    // 402-first check
    for (const paid of ["/api/model/audit", "/api/model/vram-fit", "/api/hf/trending"]) {
      const r402 = await fetch(`${base}${paid}`);
      assert.equal(r402.status, 402, `Expected 402 on ${paid}`);
      assert.ok(r402.headers.get("payment-required"), `Missing PAYMENT-REQUIRED on ${paid}`);
    }

    // Paid settlement check
    const sig = Buffer.from(JSON.stringify({ x402Version: 2, accepted: { network: "eip155:8453" }, payload: {} })).toString("base64");
    const rPaid = await fetch(`${base}/api/model/audit?model=Qwen/Qwen2.5-7B-Instruct`, {
      headers: { "PAYMENT-SIGNATURE": sig },
    });
    assert.equal(rPaid.status, 200);
    assert.ok(rPaid.headers.get("payment-response"));
    const body = await rPaid.json();
    assert.equal(body.modelId, "Qwen/Qwen2.5-7B-Instruct");

    // MCP initialize + tools/list
    const mcpList = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    assert.equal(mcpList.status, 200);
    const toolsJson = await mcpList.json();
    assert.equal(toolsJson.result.tools.length, 6);
    assert.ok(toolsJson.result.tools.every((t) => t.annotations?.readOnlyHint === true));

    const spec = buildOpenApiSpec("https://modelpulse.psyverse.fun");
    assert.ok(spec.info["x-guidance"]);
    assert.equal(buildX402Catalog("https://modelpulse.psyverse.fun").endpoints.length, 3);
    assert.ok(buildLlmsTxt("https://modelpulse.psyverse.fun").includes("modelpulse.psyverse.fun"));
    console.log("PASS testHttpRouterAndDiscovery");
  } finally {
    server.close();
  }
}

function testCliAndStdio() {
  const cliPath = path.join(PROJECT_ROOT, "bin", "cli.mjs");
  const sampleOut = spawnSync(process.execPath, [cliPath, "--sample"], { encoding: "utf8" });
  assert.equal(sampleOut.status, 0);
  assert.equal(JSON.parse(sampleOut.stdout).modelId, "Qwen/Qwen2.5-7B-Instruct");

  const stdioOut = spawnSync(
    process.execPath,
    [cliPath, "--stdio"],
    {
      input:
        JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }) +
        "\n" +
        JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }) +
        "\n",
      encoding: "utf8",
    }
  );
  assert.equal(stdioOut.status, 0);
  const lines = stdioOut.stdout.trim().split("\n").map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[1].result.tools.length, 6);
  console.log("PASS testCliAndStdio");
}

await testValidationAndModelEngine();
testZipAndMultiChainVerifier();
await testHttpRouterAndDiscovery();
testCliAndStdio();
console.log("ALL MODELPULSE TESTS PASSED");
