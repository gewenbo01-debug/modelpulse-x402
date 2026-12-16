/**
 * Discovery descriptors for ModelPulse x402: /.well-known/x402.json, /.well-known/mcp.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleModelAudit, getSampleTrending, getSampleVramFit } from "./modelEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/model/audit`,
      pricing: "$0.004 USDC (Base)",
      description:
        "Audit any HuggingFace model for exact safetensors parameters, pickle weight security, commercial license safety, and multi-quantization VRAM matrix ($0.004 Base USDC)",
      accepts: buildAccept(
        PRICING.auditAtomic,
        "Live HuggingFace model license, safetensors/pickle security & VRAM audit ($0.004 Base USDC)",
        `${baseUrl}/api/model/audit`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/model/vram-fit`,
      pricing: "$0.005 USDC (Base)",
      description:
        "Compute multi-GPU tensor-parallel fit across 7 GPU profiles plus self-host vs live OpenRouter monthly break-even token threshold ($0.005 Base USDC)",
      accepts: buildAccept(
        PRICING.vramFitAtomic,
        "Multi-GPU VRAM cluster fit & OpenRouter break-even oracle ($0.005 Base USDC)",
        `${baseUrl}/api/model/vram-fit`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/hf/trending`,
      pricing: "$0.003 USDC (Base)",
      description:
        "Live HuggingFace trending open-weight models, datasets & daily papers feed with commercial-license filtering ($0.003 Base USDC)",
      accepts: buildAccept(
        PRICING.trendingAtomic,
        "Live HuggingFace trending open-weight models, datasets & daily papers ($0.003 Base USDC)",
        `${baseUrl}/api/hf/trending`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Open-Weight LLM VRAM Sizing, License Audit & OpenRouter Break-Even Oracle`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/audit`,
    resources: [
      `${baseUrl}/api/model/audit`,
      `${baseUrl}/api/model/vram-fit`,
      `${baseUrl}/api/hf/trending`,
    ],
    accepts: endpoints[0].accepts,
    provider: {
      name: SERVICE_NAME,
      description:
        "Zero-API-key HuggingFace open-weight LLM VRAM/quantization sizing, commercial license & pickle risk audit, and self-host vs OpenRouter break-even oracle via Base USDC x402 or MCP.",
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      url: baseUrl,
      github: GITHUB_REPO_URL,
      paymentPortal: PAYMENT_PORTAL,
      bundleHub: HUB_URL,
    },
    mcp: {
      transport: "streamable-http",
      url: `${baseUrl}/mcp`,
      tools: [
        "audit_huggingface_model",
        "calculate_vram_fit",
        "get_hf_trending",
        "audit_huggingface_model_paid",
        "calculate_vram_fit_paid",
        "get_hf_trending_paid",
      ],
    },
    endpoints,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Zero-API-key HuggingFace safetensors/pickle audit, commercial license check, multi-GPU VRAM sizing, and OpenRouter break-even oracle.",
    transport: "streamable-http",
    endpoint: `${baseUrl}/mcp`,
    registryName: `io.github.gewenbo01-debug/${SERVICE_ID}`,
    homepage: baseUrl,
    repository: GITHUB_REPO_URL,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key HuggingFace model security/license audit, FP16/FP8/Q4_K_M VRAM cluster sizing, and self-host vs OpenRouter break-even oracle via Base USDC x402 or MCP.",
      "x-guidance":
        "Use FREE /api/sample/audit, /api/sample/vram-fit, and /api/sample/trending to inspect schemas. Use PAID /api/model/audit ($0.004), /api/model/vram-fit ($0.005), or /api/hf/trending ($0.003) via Base USDC x402.",
      contact: { name: "Gewenbo", url: PAYMENT_PORTAL },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health & payment config",
          security: [],
          responses: { "200": { description: "Healthy service status" } },
        },
      },
      "/api/sample/audit": {
        get: {
          operationId: "sampleModelAudit",
          summary: "Free HuggingFace model audit sample",
          security: [],
          responses: {
            "200": {
              description: "Sample model audit verdict",
              content: { "application/json": { example: getSampleModelAudit() } },
            },
          },
        },
      },
      "/api/sample/vram-fit": {
        get: {
          operationId: "sampleVramFit",
          summary: "Free GPU cluster fit & OpenRouter break-even sample",
          security: [],
          responses: {
            "200": {
              description: "Sample VRAM cluster recommendation",
              content: { "application/json": { example: getSampleVramFit() } },
            },
          },
        },
      },
      "/api/sample/trending": {
        get: {
          operationId: "sampleHfTrending",
          summary: "Free HuggingFace trending sample",
          security: [],
          responses: {
            "200": {
              description: "Sample trending HuggingFace feed",
              content: { "application/json": { example: getSampleTrending() } },
            },
          },
        },
      },
      "/api/model/audit": {
        get: {
          operationId: "getModelAuditX402",
          summary: "Audit HuggingFace model parameters, safetensors/pickle risk & license ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          parameters: [
            { name: "model", in: "query", required: true, schema: { type: "string", default: "Qwen/Qwen2.5-7B-Instruct" } },
            { name: "contextLength", in: "query", required: false, schema: { type: "string", default: "8192" } },
            { name: "concurrency", in: "query", required: false, schema: { type: "string", default: "1" } },
          ],
          responses: {
            "200": {
              description: "HuggingFace model audit with VRAM matrix & SHA-256 receipt",
              content: { "application/json": { example: getSampleModelAudit() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postModelAuditX402",
          summary: "Audit HuggingFace model via POST ($0.004 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.004", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["model"],
                  properties: {
                    model: { type: "string", default: "Qwen/Qwen2.5-7B-Instruct" },
                    contextLength: { type: "number", default: 8192 },
                    concurrency: { type: "number", default: 1 },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "HuggingFace model audit" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/model/vram-fit": {
        get: {
          operationId: "getVramFitX402",
          summary: "Compute multi-GPU tensor-parallel fit & OpenRouter break-even ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "model", in: "query", required: true, schema: { type: "string", default: "Qwen/Qwen2.5-7B-Instruct" } },
            { name: "quant", in: "query", required: false, schema: { type: "string", default: "Q4_K_M" } },
            { name: "contextLength", in: "query", required: false, schema: { type: "string", default: "8192" } },
            { name: "concurrency", in: "query", required: false, schema: { type: "string", default: "2" } },
          ],
          responses: {
            "200": {
              description: "GPU cluster fit & OpenRouter break-even",
              content: { "application/json": { example: getSampleVramFit() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/hf/trending": {
        get: {
          operationId: "getHfTrendingX402",
          summary: "Live HuggingFace trending open-weight models, datasets & papers ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.003", currency: "USD" },
          },
          parameters: [
            { name: "kind", in: "query", required: false, schema: { type: "string", default: "models" } },
            { name: "license", in: "query", required: false, schema: { type: "string", default: "commercial" } },
            { name: "limit", in: "query", required: false, schema: { type: "string", default: "10" } },
          ],
          responses: {
            "200": {
              description: "Live HuggingFace trending feed",
              content: { "application/json": { example: getSampleTrending() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/mcp": {
        post: {
          operationId: "mcpJsonRpc",
          summary: "Streamable HTTP MCP server endpoint (6 read-only open-weight LLM tools)",
          security: [],
          responses: { "200": { description: "JSON-RPC 2.0 MCP response" } },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Zero-API-key HuggingFace open-weight LLM VRAM/quantization sizing, commercial license & pickle risk audit, and self-host vs OpenRouter break-even oracle via Base USDC x402 and MCP.

## Free Previews
- ${baseUrl}/api/health
- ${baseUrl}/api/sample/audit
- ${baseUrl}/api/sample/vram-fit
- ${baseUrl}/api/sample/trending
- ${baseUrl}/api/kit-manifest

## Paid x402 Endpoints (Base Mainnet USDC -> ${PAY_TO_ADDRESS})
- GET/POST ${baseUrl}/api/model/audit ($0.004 USDC) — HuggingFace safetensors params, pickle risk, license & VRAM table
- GET/POST ${baseUrl}/api/model/vram-fit ($0.005 USDC) — Multi-GPU tensor-parallel fit & OpenRouter break-even volume
- GET/POST ${baseUrl}/api/hf/trending ($0.003 USDC) — Live HuggingFace trending models, datasets & daily papers

## Discovery & MCP
- OpenAPI: ${baseUrl}/openapi.json
- x402 Discovery: ${baseUrl}/.well-known/x402.json
- MCP Manifest: ${baseUrl}/.well-known/mcp.json
- Streamable HTTP MCP: ${baseUrl}/mcp
- Local stdio MCP: npx -y github:gewenbo01-debug/modelpulse-x402 --stdio
`;
}
