#!/usr/bin/env node
/**
 * Local stdio MCP & CLI runner for ModelPulse x402.
 */

import readline from "node:readline";
import { CANONICAL_URL } from "../src/config.js";
import { handleMcpRequest } from "../src/mcp.js";
import {
  auditModel,
  computeVramFit,
  fetchHfTrending,
  getSampleModelAudit,
  validateAuditParams,
  validateTrendingParams,
  validateVramFitParams,
} from "../src/modelEngine.js";

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      out[key] = true;
    } else {
      out[key] = next;
      i++;
    }
  }
  return out;
}

async function runStdio() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line.trim()) continue;
    let rpc;
    try {
      rpc = JSON.parse(line);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n");
      continue;
    }
    const res = await handleMcpRequest({ rpc, headers: {}, baseUrl: CANONICAL_URL });
    if (res.status !== 204 && res.body !== null) {
      process.stdout.write(JSON.stringify(res.body) + "\n");
    }
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.stdio) {
    await runStdio();
    return;
  }
  if (args.sample) {
    console.log(JSON.stringify(getSampleModelAudit(), null, 2));
    return;
  }
  if (args.audit) {
    const check = validateAuditParams({
      model: typeof args.audit === "string" ? args.audit : args.model || "Qwen/Qwen2.5-7B-Instruct",
      contextLength: args.ctx || 8192,
      concurrency: args.concurrency || 1,
    });
    if (!check.ok) {
      console.error(check.error);
      process.exit(1);
    }
    console.log(JSON.stringify(await auditModel(check.value), null, 2));
    return;
  }
  if (args["vram-fit"] || args.paramsB) {
    const check = validateVramFitParams({
      model: typeof args["vram-fit"] === "string" ? args["vram-fit"] : args.model || "",
      paramsB: args.paramsB,
      quant: args.quant || "Q4_K_M",
      contextLength: args.ctx || 8192,
      concurrency: args.concurrency || 1,
    });
    if (!check.ok) {
      console.error(check.error);
      process.exit(1);
    }
    console.log(JSON.stringify(await computeVramFit(check.value), null, 2));
    return;
  }
  if (args.trending) {
    const check = validateTrendingParams({
      kind: typeof args.trending === "string" ? args.trending : "models",
      license: args.license || "commercial",
      limit: args.limit || 10,
    });
    if (!check.ok) {
      console.error(check.error);
      process.exit(1);
    }
    console.log(JSON.stringify(await fetchHfTrending(check.value), null, 2));
    return;
  }

  console.log(`ModelPulse x402 CLI (${CANONICAL_URL})
Usage:
  modelpulse-x402 --stdio
  modelpulse-x402 --sample
  modelpulse-x402 --audit Qwen/Qwen2.5-7B-Instruct
  modelpulse-x402 --vram-fit deepseek-ai/DeepSeek-R1 --quant INT4_AWQ --ctx 16384
  modelpulse-x402 --trending models --license commercial --limit 5`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
