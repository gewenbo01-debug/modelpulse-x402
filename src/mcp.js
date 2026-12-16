/**
 * Streamable HTTP & stdio MCP Server for ModelPulse x402.
 */

import { PAY_TO_ADDRESS, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  auditModel,
  computeVramFit,
  fetchHfTrending,
  getSampleModelAudit,
  getSampleTrending,
  getSampleVramFit,
  validateAuditParams,
  validateTrendingParams,
  validateVramFitParams,
} from "./modelEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "audit_huggingface_model",
    description:
      "Audit a HuggingFace model repo for exact safetensors parameters, pickle weight security, commercial license safety, and multi-quantization VRAM requirements (or pass sample=true).",
    annotations: {
      title: "HuggingFace Model Audit",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        model: { type: "string", maxLength: 200, description: "HuggingFace repo ID (e.g. Qwen/Qwen2.5-7B-Instruct)" },
        contextLength: { type: "number", minimum: 512, maximum: 262144 },
        concurrency: { type: "number", minimum: 1, maximum: 64 },
        sample: { type: "boolean" },
      },
    },
  },
  {
    name: "calculate_vram_fit",
    description:
      "Match an open-weight model (or paramsB) against 7 GPU profiles (1x-8x tensor parallel), estimate tokens/sec, and compute self-host vs live OpenRouter monthly break-even tokens (or pass sample=true).",
    annotations: {
      title: "GPU VRAM Fit & OpenRouter Break-Even",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        model: { type: "string", maxLength: 200 },
        paramsB: { type: "number", minimum: 0.05, maximum: 5000 },
        quant: {
          type: "string",
          enum: ["FP16", "FP8", "Q8_0", "Q6_K", "Q4_K_M", "INT4_AWQ"],
          maxLength: 20,
        },
        contextLength: { type: "number", minimum: 512, maximum: 262144 },
        concurrency: { type: "number", minimum: 1, maximum: 64 },
        sample: { type: "boolean" },
      },
    },
  },
  {
    name: "get_hf_trending",
    description:
      "Fetch live trending HuggingFace open-weight models, datasets, and daily papers with optional commercial-safe license filtering.",
    annotations: {
      title: "HuggingFace Trending Feed",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        kind: { type: "string", enum: ["models", "datasets", "papers", "all"], maxLength: 16 },
        license: { type: "string", enum: ["all", "commercial"], maxLength: 16 },
        limit: { type: "number", minimum: 1, maximum: 25 },
      },
    },
  },
  {
    name: "audit_huggingface_model_paid",
    description:
      "x402-paid ($0.004 Base USDC) HuggingFace model audit returning 402 PAYMENT-REQUIRED details unless PAYMENT-SIGNATURE is attached.",
    annotations: {
      title: "Paid HF Model Audit (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        model: { type: "string", maxLength: 200 },
        contextLength: { type: "number", minimum: 512, maximum: 262144 },
        concurrency: { type: "number", minimum: 1, maximum: 64 },
      },
      required: ["model"],
    },
  },
  {
    name: "calculate_vram_fit_paid",
    description:
      "x402-paid ($0.005 Base USDC) multi-GPU VRAM cluster fit & OpenRouter break-even oracle returning 402 PAYMENT-REQUIRED details unless PAYMENT-SIGNATURE is attached.",
    annotations: {
      title: "Paid GPU VRAM Fit Oracle (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        model: { type: "string", maxLength: 200 },
        paramsB: { type: "number", minimum: 0.05, maximum: 5000 },
        quant: { type: "string", enum: ["FP16", "FP8", "Q8_0", "Q6_K", "Q4_K_M", "INT4_AWQ"], maxLength: 20 },
        contextLength: { type: "number", minimum: 512, maximum: 262144 },
        concurrency: { type: "number", minimum: 1, maximum: 64 },
      },
    },
  },
  {
    name: "get_hf_trending_paid",
    description:
      "x402-paid ($0.003 Base USDC) HuggingFace trending feed returning 402 PAYMENT-REQUIRED details unless PAYMENT-SIGNATURE is attached.",
    annotations: {
      title: "Paid HF Trending Feed (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        kind: { type: "string", enum: ["models", "datasets", "papers", "all"], maxLength: 16 },
        license: { type: "string", enum: ["all", "commercial"], maxLength: 16 },
        limit: { type: "number", minimum: 1, maximum: 25 },
      },
    },
  },
];

function jsonRpcError(id, code, message, data) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message, ...(data ? { data } : {}) } };
}

function toolResult(id, data, isError = false) {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
      ...(isError ? { isError: true } : {}),
    },
  };
}

export async function handleMcpRequest({ rpc, headers = {}, baseUrl, fetchFn = fetch }) {
  if (!rpc || rpc.jsonrpc !== "2.0" || !rpc.method) {
    return { status: 400, body: jsonRpcError(rpc?.id, -32600, "Invalid JSON-RPC 2.0 request") };
  }
  const { id, method, params = {} } = rpc;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return { status: 204, body: null };
  }
  if (method === "initialize") {
    return {
      status: 200,
      body: {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2025-03-26",
          serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
          capabilities: { tools: { listChanged: false } },
          instructions: `Use audit_huggingface_model, calculate_vram_fit, and get_hf_trending (or *_paid with Base USDC x402 -> ${PAY_TO_ADDRESS}).`,
        },
      },
    };
  }
  if (method === "ping") return { status: 200, body: { jsonrpc: "2.0", id, result: {} } };
  if (method === "tools/list") return { status: 200, body: { jsonrpc: "2.0", id, result: { tools: TOOL_LIST } } };
  if (method !== "tools/call") {
    return { status: 200, body: jsonRpcError(id, -32601, `Method not found: ${method}`) };
  }

  const toolName = params?.name;
  const args = params?.arguments || {};

  if (toolName === "audit_huggingface_model") {
    if (args.sample === true) return { status: 200, body: toolResult(id, getSampleModelAudit()) };
    const check = validateAuditParams(args);
    if (!check.ok) return { status: 200, body: toolResult(id, { error: check.error }, true) };
    return { status: 200, body: toolResult(id, await auditModel(check.value, fetchFn)) };
  }

  if (toolName === "calculate_vram_fit") {
    if (args.sample === true) return { status: 200, body: toolResult(id, getSampleVramFit()) };
    const check = validateVramFitParams(args);
    if (!check.ok) return { status: 200, body: toolResult(id, { error: check.error }, true) };
    return { status: 200, body: toolResult(id, await computeVramFit(check.value, fetchFn)) };
  }

  if (toolName === "get_hf_trending") {
    const check = validateTrendingParams(args);
    if (!check.ok) return { status: 200, body: toolResult(id, { error: check.error }, true) };
    return { status: 200, body: toolResult(id, await fetchHfTrending(check.value, fetchFn)) };
  }

  const paidMap = {
    audit_huggingface_model_paid: {
      path: "/api/model/audit",
      amountAtomic: PRICING.auditAtomic,
      desc: "HuggingFace model parameters, pickle risk & VRAM audit ($0.004 Base USDC)",
      validate: validateAuditParams,
      run: (v) => auditModel(v, fetchFn),
      sample: getSampleModelAudit(),
    },
    calculate_vram_fit_paid: {
      path: "/api/model/vram-fit",
      amountAtomic: PRICING.vramFitAtomic,
      desc: "Multi-GPU VRAM fit & OpenRouter break-even oracle ($0.005 Base USDC)",
      validate: validateVramFitParams,
      run: (v) => computeVramFit(v, fetchFn),
      sample: getSampleVramFit(),
    },
    get_hf_trending_paid: {
      path: "/api/hf/trending",
      amountAtomic: PRICING.trendingAtomic,
      desc: "Live HuggingFace trending open-weight models, datasets & papers ($0.003 Base USDC)",
      validate: validateTrendingParams,
      run: (v) => fetchHfTrending(v, fetchFn),
      sample: getSampleTrending(),
    },
  };

  const paidSpec = paidMap[toolName];
  if (!paidSpec) {
    return { status: 200, body: jsonRpcError(id, -32602, `Unknown tool: ${toolName}`) };
  }

  const resourceUrl = `${baseUrl}${paidSpec.path}`;
  const paymentPayload = extractPaymentHeader(headers);
  if (!paymentPayload) {
    return {
      status: 200,
      body: toolResult(
        id,
        buildPaymentRequiredBody({
          amountAtomic: paidSpec.amountAtomic,
          resourceUrl,
          description: paidSpec.desc,
          bazaarMeta: { outputExample: paidSpec.sample },
        }),
        true
      ),
    };
  }

  const check = paidSpec.validate(args);
  if (!check.ok) return { status: 200, body: toolResult(id, { error: check.error }, true) };

  const settle = await verifyAndSettleX402({
    paymentPayload,
    amountAtomic: paidSpec.amountAtomic,
    resourceUrl,
    description: paidSpec.desc,
    fetchFn,
  });
  if (!settle.ok) return { status: 200, body: toolResult(id, { error: settle.reason }, true) };
  return {
    status: 200,
    body: toolResult(id, { paidBy: settle.payer, ...(await paidSpec.run(check.value)) }),
  };
}
