/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_URL,
  MODELPULSE_GUIDES,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildLlmsTxt, buildMcpManifest, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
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
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildCompactPaymentHeader,
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("modelpulse.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  runner,
  fetchFn = fetch,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  let settled;
  try {
    settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description, fetchFn });
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Invalid request parameters" });
  }

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({ success: true, payer: settled.payer, settlement: settled.settlement });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res, { fetchFn = fetch } = {}) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const sp = urlObj.searchParams;

  if (pathname === "/icon.svg" || pathname === "/favicon.ico") {
    const svg = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"));
    return sendRaw(req, res, 200, svg, { "Content-Type": "image/svg+xml; charset=utf-8" });
  }

  if (pathname === "/og.png") {
    const ogPath = path.join(PUBLIC_DIR, "og.png");
    if (fs.existsSync(ogPath)) {
      return sendRaw(req, res, 200, fs.readFileSync(ogPath), { "Content-Type": "image/png" });
    }
    return sendJson(req, res, 404, { error: "og.png not generated yet" });
  }

  if (pathname === "/robots.txt") {
    return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${CANONICAL_URL}/sitemap.xml\n`, {
      "Content-Type": "text/plain; charset=utf-8",
    });
  }

  if (pathname === "/sitemap.xml") {
    const urls = ["/", "/report", ...MODELPULSE_GUIDES.map((g) => `/guides/${g.slug}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${CANONICAL_URL}${u}</loc></url>`)
      .join("\n")}\n</urlset>\n`;
    return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
  }

  if (pathname === "/llms.txt") {
    return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
  }

  if (pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402") {
    return sendJson(req, res, 200, buildX402Catalog(baseUrl));
  }

  if (pathname === "/.well-known/mcp.json") {
    return sendJson(req, res, 200, buildMcpManifest(baseUrl));
  }

  if (pathname === "/openapi.json") {
    return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
  }

  if (pathname === "/api/health") {
    return sendJson(req, res, 200, {
      ok: true,
      service: SERVICE_ID,
      name: SERVICE_NAME,
      version: SERVICE_VERSION,
      payTo: PAY_TO_ADDRESS,
      network: "eip155:8453",
      kitPriceUsd: PRICING.kitUsd,
    });
  }

  if (pathname === "/api/kit-manifest") {
    return sendJson(req, res, 200, getKitManifest());
  }

  if (pathname === "/api/sample-kit") {
    return sendRaw(req, res, 200, buildSampleZipBuffer(), {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="modelpulse-sample-kit.zip"',
    });
  }

  if (pathname === "/api/verify-tx") {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const chain = sp.get("chain") || body.chain || "base";
    const txHash = sp.get("txHash") || body.txHash || "";
    const out = await verifyOnChainStablecoinOrder({ chain, txHash, fetchFn });
    return sendJson(req, res, out.status, out);
  }

  if (pathname === "/api/download-kit") {
    const token = sp.get("token") || "";
    const check = verifyKitToken(token);
    if (!check.valid) return sendJson(req, res, 403, { error: check.reason });
    return sendRaw(req, res, 200, buildZipBuffer(), {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="modelpulse-ops-kit-v1.0.zip"',
    });
  }

  if (pathname === "/api/sample/audit") {
    return sendJson(req, res, 200, getSampleModelAudit());
  }
  if (pathname === "/api/sample/vram-fit") {
    return sendJson(req, res, 200, getSampleVramFit());
  }
  if (pathname === "/api/sample/trending") {
    return sendJson(req, res, 200, getSampleTrending());
  }

  if (pathname === "/api/scan" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const raw = {
      model: sp.get("model") || body.model || "Qwen/Qwen2.5-7B-Instruct",
      quant: sp.get("quant") || body.quant || "Q4_K_M",
      contextLength: sp.get("contextLength") || body.contextLength || "8192",
      concurrency: sp.get("concurrency") || body.concurrency || "1",
    };
    const check = validateVramFitParams(raw);
    if (!check.ok) return sendJson(req, res, 400, { error: check.error });
    try {
      const [audit, fit] = await Promise.all([
        auditModel({ model: check.value.model, contextLength: check.value.contextLength, concurrency: check.value.concurrency }, fetchFn),
        computeVramFit(check.value, fetchFn),
      ]);
      return sendJson(req, res, 200, { audit, fit });
    } catch (err) {
      return sendJson(req, res, 502, { error: err?.message || "Upstream lookup failed" });
    }
  }

  if (pathname === "/api/model/audit" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const raw = {
      model: sp.get("model") || body.model || "Qwen/Qwen2.5-7B-Instruct",
      contextLength: String(sp.get("contextLength") || body.contextLength || "8192"),
      concurrency: String(sp.get("concurrency") || body.concurrency || "1"),
    };
    const check = validateAuditParams(raw);
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.auditAtomic,
      description: "Audit HuggingFace model safetensors parameters, pickle weight security, license & VRAM matrix ($0.004 Base USDC)",
      bazaarMeta: {
        name: "ModelPulse HF Model Audit",
        tags: ["huggingface", "safetensors", "license-audit", "vram", "x402"],
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST" ? { bodyParams: raw } : { queryParams: raw }),
        requiredParams: ["model"],
        outputExample: getSampleModelAudit(),
      },
      validateInput: () => (check.ok ? null : check.error),
      runner: () => auditModel(check.value, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/api/model/vram-fit" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const raw = {
      model: sp.get("model") || body.model || "Qwen/Qwen2.5-7B-Instruct",
      paramsB: sp.get("paramsB") || body.paramsB || "",
      quant: String(sp.get("quant") || body.quant || "Q4_K_M"),
      contextLength: String(sp.get("contextLength") || body.contextLength || "8192"),
      concurrency: String(sp.get("concurrency") || body.concurrency || "2"),
    };
    const check = validateVramFitParams(raw);
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.vramFitAtomic,
      description: "Multi-GPU tensor-parallel VRAM cluster fit & live OpenRouter break-even oracle ($0.005 Base USDC)",
      bazaarMeta: {
        name: "ModelPulse VRAM Fit & OpenRouter Break-Even",
        tags: ["huggingface", "vram-calculator", "gpu-sizing", "openrouter", "x402"],
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST"
          ? { bodyParams: { model: raw.model, quant: raw.quant, contextLength: raw.contextLength, concurrency: raw.concurrency } }
          : { queryParams: { model: raw.model, quant: raw.quant, contextLength: raw.contextLength, concurrency: raw.concurrency } }),
        requiredParams: ["model"],
        outputExample: getSampleVramFit(),
      },
      validateInput: () => (check.ok ? null : check.error),
      runner: () => computeVramFit(check.value, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/api/hf/trending" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const raw = {
      kind: sp.get("kind") || body.kind || "models",
      license: sp.get("license") || body.license || "commercial",
      limit: String(sp.get("limit") || body.limit || "10"),
    };
    const check = validateTrendingParams(raw);
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.trendingAtomic,
      description: "Live HuggingFace trending open-weight models, datasets & daily papers feed ($0.003 Base USDC)",
      bazaarMeta: {
        name: "ModelPulse HF Trending Radar",
        tags: ["huggingface", "trending-models", "daily-papers", "datasets", "x402"],
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST" ? { bodyParams: raw } : { queryParams: raw }),
        requiredParams: ["kind"],
        outputExample: getSampleTrending(),
      },
      validateInput: () => (check.ok ? null : check.error),
      runner: () => fetchHfTrending(check.value, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/mcp" && req.method === "POST") {
    try {
      const rpc = await readJsonBody(req);
      const out = await handleMcpRequest({ rpc, baseUrl, headers: req.headers, fetchFn });
      if (out.status === 204 || out.body === null) return sendRaw(req, res, 202, "");
      return sendJson(req, res, out.status, out.body);
    } catch (err) {
      return sendJson(req, res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } });
    }
  }

  if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
    return sendHtml(req, res, 200, renderHomePage());
  }

  if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
    const model = sp.get("model") || "";
    const status = model ? `${model.split("/").pop().slice(0, 14)} | VRAM` : "HF VRAM | $0.004";
    return sendRaw(req, res, 200, renderBadgeSvg({ status }), {
      "Content-Type": "image/svg+xml; charset=utf-8",
    });
  }

  if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
    const model = (sp.get("model") || "Qwen/Qwen2.5-7B-Instruct").trim();
    let resultData = null;
    try {
      const check = validateVramFitParams({ model, quant: "Q4_K_M", contextLength: 8192, concurrency: 1 });
      if (check.ok) {
        resultData = await computeVramFit(check.value, fetchFn);
      }
    } catch {
      resultData = null;
    }
    return sendHtml(req, res, 200, renderReportPage({ model, resultData }));
  }

  if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
    const slug = pathname.slice("/guides/".length).replace(/\/+$/, "");
    const guide = MODELPULSE_GUIDES.find((g) => g.slug === slug);
    if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
    return sendHtml(req, res, 200, renderGuidePage(guide));
  }

  return sendJson(req, res, 404, { error: "Not found", service: SERVICE_ID });
}
