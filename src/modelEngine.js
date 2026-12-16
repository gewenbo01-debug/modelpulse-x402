/**
 * Core HuggingFace Model Intelligence, VRAM/Quantization Sizer,
 * License/Pickle Auditor & Self-Host vs OpenRouter Break-Even Engine.
 */

import crypto from "node:crypto";
import {
  COMMERCIAL_SAFE_LICENSES,
  CONDITIONAL_LICENSES,
  GPU_PROFILES,
  QUANT_SPECS,
} from "./config.js";

const HF_REPO_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;
const memCache = new Map();

const OFFLINE_MODEL_FIXTURES = {
  "qwen/qwen2.5-7b-instruct": {
    id: "Qwen/Qwen2.5-7B-Instruct",
    author: "Qwen",
    gated: false,
    downloads: 4829243,
    likes: 1616,
    trendingScore: 48,
    tags: ["transformers", "safetensors", "qwen2", "text-generation", "license:apache-2.0"],
    config: { model_type: "qwen2", architectures: ["Qwen2ForCausalLM"], max_position_embeddings: 32768 },
    safetensors: { parameters: { BF16: 7615616512 }, total: 7615616512 },
    siblings: [{ rfilename: "model-00001-of-00004.safetensors" }, { rfilename: "config.json" }],
  },
  "deepseek-ai/deepseek-r1": {
    id: "deepseek-ai/DeepSeek-R1",
    author: "deepseek-ai",
    gated: false,
    downloads: 2165477,
    likes: 13727,
    trendingScore: 145,
    tags: ["transformers", "safetensors", "deepseek_v3", "text-generation", "license:mit"],
    config: { model_type: "deepseek_v3", architectures: ["DeepseekV3ForCausalLM"], max_position_embeddings: 163840 },
    safetensors: { parameters: { BF16: 3918786560, F8_E4M3: 680571043840 }, total: 684489845504 },
    siblings: [{ rfilename: "model-00001-of-000163.safetensors" }, { rfilename: "config.json" }],
  },
  "meta-llama/llama-3.1-8b-instruct": {
    id: "meta-llama/Llama-3.1-8B-Instruct",
    author: "meta-llama",
    gated: "manual",
    downloads: 6150000,
    likes: 4910,
    trendingScore: 42,
    tags: ["transformers", "safetensors", "llama", "text-generation", "license:llama3.1"],
    config: { model_type: "llama", architectures: ["LlamaForCausalLM"], max_position_embeddings: 131072 },
    safetensors: { parameters: { BF16: 8030261248 }, total: 8030261248 },
    siblings: [{ rfilename: "model-00001-of-00004.safetensors" }, { rfilename: "config.json" }],
  },
  "google/gemma-3-27b-it": {
    id: "google/gemma-3-27b-it",
    author: "google",
    gated: "auto",
    downloads: 940000,
    likes: 1120,
    trendingScore: 39,
    tags: ["transformers", "safetensors", "gemma3", "license:gemma"],
    config: { model_type: "gemma3", architectures: ["Gemma3ForConditionalGeneration"], max_position_embeddings: 131072 },
    safetensors: { parameters: { BF16: 27432000000 }, total: 27432000000 },
    siblings: [{ rfilename: "model-00001-of-00012.safetensors" }, { rfilename: "config.json" }],
  },
};

const OFFLINE_OPENROUTER_MODELS = [
  {
    id: "qwen/qwen-2.5-7b-instruct",
    hugging_face_id: "Qwen/Qwen2.5-7B-Instruct",
    is_open_weight: true,
    name: "Qwen 2.5 7B Instruct",
    context_length: 32768,
    pricing: { prompt: "0.00000004", completion: "0.00000010" },
  },
  {
    id: "deepseek/deepseek-r1",
    hugging_face_id: "deepseek-ai/DeepSeek-R1",
    is_open_weight: true,
    name: "DeepSeek: R1",
    context_length: 163840,
    pricing: { prompt: "0.00000055", completion: "0.00000219" },
  },
  {
    id: "meta-llama/llama-3.1-8b-instruct",
    hugging_face_id: "meta-llama/Llama-3.1-8B-Instruct",
    is_open_weight: true,
    name: "Meta: Llama 3.1 8B Instruct",
    context_length: 131072,
    pricing: { prompt: "0.00000003", completion: "0.00000005" },
  },
];

function getCached(key) {
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.val;
  return null;
}

function setCached(key, val) {
  memCache.set(key, { ts: Date.now(), val });
  return val;
}

export function validateModelRepoId(raw = "") {
  const model = String(raw || "").trim();
  if (!model) {
    return { ok: false, error: "Missing required 'model' parameter (e.g. Qwen/Qwen2.5-7B-Instruct)." };
  }
  if (model.includes("..") || model.includes("://") || !HF_REPO_RE.test(model)) {
    return {
      ok: false,
      error: "Invalid HuggingFace model repo format. Expected owner/repo (e.g. deepseek-ai/DeepSeek-R1).",
    };
  }
  return { ok: true, model };
}

export function validateAuditParams(raw = {}) {
  if (raw.sample === true || raw.sample === "true") {
    return { ok: true, value: { model: "Qwen/Qwen2.5-7B-Instruct", contextLength: 8192, concurrency: 1, sample: true } };
  }
  const check = validateModelRepoId(raw.model);
  if (!check.ok) return check;
  const contextLength = clampInt(raw.contextLength, 512, 262144, 8192);
  const concurrency = clampInt(raw.concurrency, 1, 64, 1);
  return { ok: true, value: { model: check.model, contextLength, concurrency, sample: false } };
}

export function validateVramFitParams(raw = {}) {
  if (raw.sample === true || raw.sample === "true") {
    return {
      ok: true,
      value: {
        model: "Qwen/Qwen2.5-7B-Instruct",
        paramsB: null,
        quant: "Q4_K_M",
        contextLength: 8192,
        concurrency: 2,
        sample: true,
      },
    };
  }
  const hasParamsB = raw.paramsB !== undefined && raw.paramsB !== null && String(raw.paramsB).trim() !== "";
  let model = String(raw.model || "").trim();
  let paramsB = null;

  if (model) {
    const check = validateModelRepoId(model);
    if (!check.ok) return check;
    model = check.model;
  } else if (hasParamsB) {
    const parsed = Number(raw.paramsB);
    if (!Number.isFinite(parsed) || parsed <= 0.05 || parsed > 5000) {
      return { ok: false, error: "Invalid 'paramsB'. Must be a positive number between 0.05 and 5000." };
    }
    paramsB = Number(parsed.toFixed(3));
  } else {
    return { ok: false, error: "Provide either 'model' (owner/repo) or 'paramsB' (e.g. 70)." };
  }

  const quantRaw = String(raw.quant || "Q4_K_M").trim().toUpperCase();
  const quantSpec = QUANT_SPECS.find((q) => q.id === quantRaw);
  if (!quantSpec) {
    return {
      ok: false,
      error: `Unsupported 'quant'. Allowed: ${QUANT_SPECS.map((q) => q.id).join(", ")}.`,
    };
  }

  return {
    ok: true,
    value: {
      model: model || null,
      paramsB,
      quant: quantSpec.id,
      contextLength: clampInt(raw.contextLength, 512, 262144, 8192),
      concurrency: clampInt(raw.concurrency, 1, 64, 1),
      sample: false,
    },
  };
}

export function validateTrendingParams(raw = {}) {
  const kind = String(raw.kind || "models").trim().toLowerCase();
  if (!["models", "datasets", "papers", "all"].includes(kind)) {
    return { ok: false, error: "Invalid 'kind'. Allowed: models, datasets, papers, all." };
  }
  const license = String(raw.license || "all").trim().toLowerCase();
  if (!["all", "commercial"].includes(license)) {
    return { ok: false, error: "Invalid 'license'. Allowed: all, commercial." };
  }
  const limit = clampInt(raw.limit, 1, 25, 10);
  return { ok: true, value: { kind, license, limit } };
}

function clampInt(val, min, max, fallback) {
  if (val === undefined || val === null || val === "") return fallback;
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function parseParamsFromRepoName(repoId = "") {
  const m = String(repoId).match(/(\d+(?:\.\d+)?)\s*[bB](?:\b|[-_])/);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export function classifyLicense(tags = []) {
  const licenseTag = (tags || []).find((t) => String(t).startsWith("license:"));
  if (!licenseTag) {
    return { license: "unspecified", status: "UNSPECIFIED", commercialSafe: false, note: "No HuggingFace license tag found; manual legal review required." };
  }
  const license = licenseTag.slice("license:".length).toLowerCase();
  if (COMMERCIAL_SAFE_LICENSES.has(license)) {
    return { license, status: "COMMERCIAL_SAFE", commercialSafe: true, note: `Permissive OSI license (${license}); cleared for commercial SaaS/API serving.` };
  }
  if (license.includes("nc") || license.includes("noncommercial") || license.includes("research")) {
    return { license, status: "NON_COMMERCIAL", commercialSafe: false, note: `Restricted license (${license}); prohibited for commercial production use.` };
  }
  if (CONDITIONAL_LICENSES.has(license) || license.includes("llama") || license.includes("qwen") || license.includes("gemma")) {
    return { license, status: "CONDITIONAL_LICENSE", commercialSafe: true, note: `Model-family license (${license}); commercial use allowed with MAU/attribution/acceptable-use terms.` };
  }
  return { license, status: "REVIEW_REQUIRED", commercialSafe: false, note: `Custom license tag (${license}); verify terms before redistribution.` };
}

export function inspectWeightSecurity(siblings = [], tags = []) {
  const files = (siblings || []).map((s) => String(s?.rfilename || s || "")).filter(Boolean);
  const safetensorsFiles = files.filter((f) => f.endsWith(".safetensors"));
  const pickleFiles = files.filter((f) => /\.(bin|pt|pth|ckpt|pkl)$/i.test(f));
  const ggufFiles = files.filter((f) => f.endsWith(".gguf"));
  const hasSafetensorsTag = (tags || []).includes("safetensors");

  if (safetensorsFiles.length > 0 || hasSafetensorsTag) {
    return {
      format: "safetensors",
      pickleRisk: pickleFiles.length > 0 ? "MIXED_WEIGHTS" : "SAFE",
      safetensorsCount: safetensorsFiles.length,
      pickleCount: pickleFiles.length,
      ggufCount: ggufFiles.length,
      warning: pickleFiles.length > 0 ? "Repo includes legacy .bin/.pt pickle shards alongside safetensors; enforce --use-safetensors." : null,
    };
  }
  if (pickleFiles.length > 0) {
    return {
      format: "pytorch-pickle",
      pickleRisk: "HIGH",
      safetensorsCount: 0,
      pickleCount: pickleFiles.length,
      ggufCount: ggufFiles.length,
      warning: "Pickle-only model weights (.bin/.pt/.ckpt) can execute arbitrary code on torch.load(); avoid unverified repos.",
    };
  }
  return {
    format: ggufFiles.length > 0 ? "gguf" : "unknown",
    pickleRisk: ggufFiles.length > 0 ? "SAFE" : "UNKNOWN",
    safetensorsCount: 0,
    pickleCount: 0,
    ggufCount: ggufFiles.length,
    warning: null,
  };
}

export function estimateVramTable(paramsB, contextLength = 8192, concurrency = 1) {
  const effectiveParamsB = Math.max(0.1, Number(paramsB) || 7);
  // GQA-aware KV cache heuristic: ~0.12 GB per 8K tokens per 10B params in FP16 KV cache
  const kvCacheGb = Number((((effectiveParamsB / 10) * (contextLength / 8192) * 0.12) * concurrency).toFixed(2));
  return QUANT_SPECS.map((q) => {
    const weightsGb = Number((effectiveParamsB * q.bytesPerParam).toFixed(2));
    const overheadGb = Number(Math.max(1.2, weightsGb * 0.12).toFixed(2));
    const totalVramGb = Number((weightsGb + kvCacheGb + overheadGb).toFixed(2));
    return {
      precision: q.id,
      qualityTier: q.qualityTier,
      weightsGb,
      kvCacheGb,
      overheadGb,
      totalVramGb,
    };
  });
}

async function fetchJsonSafe(url, fetchFn = fetch, timeoutMs = 6500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetchFn(url, {
      headers: { "User-Agent": "ModelPulse-x402/1.0 (+https://modelpulse.psyverse.fun)" },
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status} from ${url}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHuggingFaceModel(modelId, fetchFn = fetch) {
  const cacheKey = `hf_model:${modelId.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return { data: cached, source: "huggingface.co (cached)" };

  const fixture = OFFLINE_MODEL_FIXTURES[modelId.toLowerCase()];
  try {
    const encoded = modelId.split("/").map(encodeURIComponent).join("/");
    const data = await fetchJsonSafe(`https://huggingface.co/api/models/${encoded}`, fetchFn);
    setCached(cacheKey, data);
    return { data, source: "huggingface.co/api/models" };
  } catch (err) {
    if (fixture) {
      return { data: fixture, source: "bundled-hf-snapshot" };
    }
    throw err;
  }
}

async function fetchOpenRouterCatalog(fetchFn = fetch) {
  const cached = getCached("openrouter_models");
  if (cached) return { data: cached, source: "openrouter.ai (cached)" };
  try {
    const json = await fetchJsonSafe("https://openrouter.ai/api/v1/models", fetchFn, 6000);
    const list = Array.isArray(json?.data) ? json.data : OFFLINE_OPENROUTER_MODELS;
    setCached("openrouter_models", list);
    return { data: list, source: "openrouter.ai/api/v1/models" };
  } catch {
    return { data: OFFLINE_OPENROUTER_MODELS, source: "bundled-openrouter-snapshot" };
  }
}

function findOpenRouterMatch(modelId, openRouterModels = []) {
  if (!modelId) return null;
  const target = modelId.toLowerCase();
  const slug = target.split("/").pop();
  const exactHf = openRouterModels.find(
    (m) => String(m.hugging_face_id || "").toLowerCase() === target
  );
  const exactSlug = openRouterModels.find(
    (m) => String(m.id || "").toLowerCase().split("/").pop() === slug
  );
  const partialMatches = openRouterModels
    .filter((m) => String(m.id || "").toLowerCase().includes(slug))
    .sort((a, b) => String(a.id).length - String(b.id).length);
  const candidate = exactHf || exactSlug || partialMatches[0];
  if (!candidate || !candidate.pricing) return null;
  const promptPer1M = Number(candidate.pricing.prompt || 0) * 1_000_000;
  const completionPer1M = Number(candidate.pricing.completion || 0) * 1_000_000;
  const blendedPer1M = Number((promptPer1M * 0.75 + completionPer1M * 0.25).toFixed(4));
  return {
    openRouterId: candidate.id,
    name: candidate.name,
    contextLength: candidate.context_length || null,
    promptUsdPer1M: Number(promptPer1M.toFixed(4)),
    completionUsdPer1M: Number(completionPer1M.toFixed(4)),
    blendedUsdPer1M: blendedPer1M,
  };
}

export async function auditModel(
  { model, contextLength = 8192, concurrency = 1 },
  fetchFn = fetch
) {
  const { data: raw, source } = await fetchHuggingFaceModel(model, fetchFn);
  const totalParams = Number(raw?.safetensors?.total || 0);
  const inferredB = totalParams > 0 ? Number((totalParams / 1e9).toFixed(2)) : parseParamsFromRepoName(raw?.id || model) || 7.0;
  const licenseInfo = classifyLicense(raw?.tags || []);
  const security = inspectWeightSecurity(raw?.siblings || [], raw?.tags || []);
  const vramTable = estimateVramTable(inferredB, contextLength, concurrency);
  const q4 = vramTable.find((r) => r.precision === "Q4_K_M") || vramTable[0];

  let readinessGrade = "PASS";
  if (security.pickleRisk === "HIGH" || licenseInfo.status === "NON_COMMERCIAL") {
    readinessGrade = "BLOCK";
  } else if (raw?.gated || licenseInfo.status === "UNSPECIFIED" || licenseInfo.status === "CONDITIONAL_LICENSE") {
    readinessGrade = "REVIEW";
  }

  const payload = {
    service: "modelpulse-x402",
    endpoint: "/api/model/audit",
    source,
    modelId: raw?.id || model,
    author: raw?.author || model.split("/")[0],
    architecture: raw?.config?.model_type || raw?.config?.architectures?.[0] || "unknown",
    maxPositionEmbeddings: raw?.config?.max_position_embeddings || null,
    parametersBillions: inferredB,
    exactParameters: totalParams || null,
    gated: raw?.gated || false,
    downloads: Number(raw?.downloads || 0),
    likes: Number(raw?.likes || 0),
    trendingScore: Number(raw?.trendingScore || 0),
    license: licenseInfo,
    weightSecurity: security,
    readinessVerdict: readinessGrade,
    contextLength,
    concurrency,
    recommendedMinVramGb: q4.totalVramGb,
    vramMatrix: vramTable,
  };

  payload.auditReceipt = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  return payload;
}

export async function computeVramFit(
  { model = null, paramsB = null, quant = "Q4_K_M", contextLength = 8192, concurrency = 1 },
  fetchFn = fetch
) {
  let resolvedModel = model;
  let resolvedParamsB = paramsB;
  let modelSource = "manual-paramsB";
  let license = null;

  if (model) {
    const audit = await auditModel({ model, contextLength, concurrency }, fetchFn);
    resolvedModel = audit.modelId;
    resolvedParamsB = audit.parametersBillions;
    modelSource = audit.source;
    license = audit.license;
  }

  const quantSpec = QUANT_SPECS.find((q) => q.id === quant) || QUANT_SPECS[4];
  const table = estimateVramTable(resolvedParamsB, contextLength, concurrency);
  const targetRow = table.find((r) => r.precision === quantSpec.id) || table[0];
  const requiredVramGb = targetRow.totalVramGb;

  const [{ data: orModels, source: orSource }] = await Promise.all([fetchOpenRouterCatalog(fetchFn)]);
  const openRouterMatch = resolvedModel ? findOpenRouterMatch(resolvedModel, orModels) : null;

  const activeWeightGb = Math.max(0.5, targetRow.weightsGb);
  const gpuRecommendations = [];

  for (const gpu of GPU_PROFILES) {
    const neededNodes = Math.ceil(requiredVramGb / gpu.vramGb);
    const fits = neededNodes <= gpu.maxNodes && (neededNodes === 1 || [2, 4, 8].includes(neededNodes) || neededNodes <= 4);
    if (!fits) continue;
    // Normalize tensor-parallel GPU count to 1, 2, 4, or 8
    const tpCount = neededNodes <= 1 ? 1 : neededNodes <= 2 ? 2 : neededNodes <= 4 ? 4 : 8;
    const totalClusterVramGb = tpCount * gpu.vramGb;
    if (totalClusterVramGb < requiredVramGb) continue;

    const clusterBandwidthGBs = gpu.bandwidthGBs * tpCount * (tpCount === 1 ? 1 : 0.78);
    const estTokensPerSec = Number(Math.min(260, (clusterBandwidthGBs / activeWeightGb) * 0.65).toFixed(1));
    const hourlyClusterUsd = Number((gpu.hourlyUsd * tpCount).toFixed(2));
    const monthlyClusterUsd = Number((hourlyClusterUsd * 730).toFixed(2));
    // Assume 55% average steady utilization for realistic serving cost per 1M tokens
    const tokensPerHourEffective = estTokensPerSec * 3600 * 0.55;
    const selfHostUsdPer1M =
      hourlyClusterUsd === 0
        ? 0
        : Number(((hourlyClusterUsd / tokensPerHourEffective) * 1_000_000).toFixed(4));

    let breakEvenMillionsMonthly = null;
    let verdict = hourlyClusterUsd === 0 ? "LOCAL_ZERO_RENT" : "SELF_HOST_OPTION";
    if (openRouterMatch && openRouterMatch.blendedUsdPer1M > 0 && monthlyClusterUsd > 0) {
      breakEvenMillionsMonthly = Number((monthlyClusterUsd / openRouterMatch.blendedUsdPer1M).toFixed(1));
      verdict =
        selfHostUsdPer1M < openRouterMatch.blendedUsdPer1M
          ? `CHEAPER_ABOVE_${breakEvenMillionsMonthly}M_TOK_MO`
          : "SERVERLESS_API_CHEAPER";
    }

    gpuRecommendations.push({
      gpuId: gpu.id,
      gpuName: gpu.name,
      tensorParallel: tpCount,
      totalClusterVramGb,
      vramHeadroomGb: Number((totalClusterVramGb - requiredVramGb).toFixed(2)),
      estTokensPerSec,
      hourlyClusterUsd,
      monthlyClusterUsd,
      selfHostUsdPer1M,
      breakEvenMillionsMonthly,
      verdict,
    });
  }

  gpuRecommendations.sort((a, b) => a.hourlyClusterUsd - b.hourlyClusterUsd || a.totalClusterVramGb - b.totalClusterVramGb);

  const payload = {
    service: "modelpulse-x402",
    endpoint: "/api/model/vram-fit",
    modelId: resolvedModel,
    modelSource,
    openRouterSource: orSource,
    parametersBillions: resolvedParamsB,
    quant: quantSpec.id,
    contextLength,
    concurrency,
    requiredVramGb,
    breakdown: targetRow,
    license,
    openRouterComparison: openRouterMatch,
    bestCloudFit: gpuRecommendations.find((g) => g.hourlyClusterUsd > 0) || null,
    bestLocalFit: gpuRecommendations.find((g) => g.hourlyClusterUsd === 0) || null,
    gpuRecommendations,
  };

  payload.fitReceipt = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  return payload;
}

export async function fetchHfTrending({ kind = "models", license = "all", limit = 10 }, fetchFn = fetch) {
  const results = { models: [], datasets: [], papers: [] };
  const sources = [];

  if (kind === "models" || kind === "all") {
    const rawModels = await fetchJsonSafe(
      `https://huggingface.co/api/models?sort=trendingScore&direction=-1&limit=${Math.min(50, limit * 2)}&full=true`,
      fetchFn
    );
    sources.push("huggingface.co/api/models");
    let mapped = (Array.isArray(rawModels) ? rawModels : []).map((m) => {
      const lic = classifyLicense(m.tags || []);
      const paramsB = m?.safetensors?.total
        ? Number((m.safetensors.total / 1e9).toFixed(2))
        : parseParamsFromRepoName(m.id);
      return {
        id: m.id,
        author: m.author || null,
        downloads: Number(m.downloads || 0),
        likes: Number(m.likes || 0),
        trendingScore: Number(m.trendingScore || 0),
        gated: m.gated || false,
        parametersBillions: paramsB,
        license: lic.license,
        licenseStatus: lic.status,
        commercialSafe: lic.commercialSafe,
        url: `https://huggingface.co/${m.id}`,
      };
    });
    if (license === "commercial") {
      mapped = mapped.filter((m) => m.commercialSafe && !m.gated);
    }
    results.models = mapped.slice(0, limit);
  }

  if (kind === "datasets" || kind === "all") {
    const rawDs = await fetchJsonSafe(
      `https://huggingface.co/api/datasets?sort=trendingScore&direction=-1&limit=${limit}`,
      fetchFn
    );
    sources.push("huggingface.co/api/datasets");
    results.datasets = (Array.isArray(rawDs) ? rawDs : []).slice(0, limit).map((d) => ({
      id: d.id,
      author: d.author || null,
      downloads: Number(d.downloads || 0),
      likes: Number(d.likes || 0),
      trendingScore: Number(d.trendingScore || 0),
      gated: d.gated || false,
      url: `https://huggingface.co/datasets/${d.id}`,
    }));
  }

  if (kind === "papers" || kind === "all") {
    const rawPapers = await fetchJsonSafe(
      `https://huggingface.co/api/daily_papers?limit=${limit}`,
      fetchFn
    );
    sources.push("huggingface.co/api/daily_papers");
    results.papers = (Array.isArray(rawPapers) ? rawPapers : []).slice(0, limit).map((p) => {
      const paper = p.paper || p;
      return {
        arxivId: paper.id,
        title: p.title || paper.title,
        upvotes: Number(paper.upvotes || 0),
        keywords: paper.ai_keywords || [],
        summary: (paper.ai_summary || paper.summary || "").slice(0, 280),
        url: `https://huggingface.co/papers/${paper.id}`,
      };
    });
  }

  const payload = {
    service: "modelpulse-x402",
    endpoint: "/api/hf/trending",
    kind,
    licenseFilter: license,
    limit,
    sources,
    ...results,
  };
  payload.feedReceipt = crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  return payload;
}

export function getSampleModelAudit() {
  const vramMatrix = estimateVramTable(7.62, 8192, 1);
  return {
    service: "modelpulse-x402",
    endpoint: "/api/model/audit",
    source: "sample-fixture",
    modelId: "Qwen/Qwen2.5-7B-Instruct",
    author: "Qwen",
    architecture: "qwen2",
    maxPositionEmbeddings: 32768,
    parametersBillions: 7.62,
    exactParameters: 7615616512,
    gated: false,
    downloads: 4829243,
    likes: 1616,
    trendingScore: 48,
    license: classifyLicense(["license:apache-2.0"]),
    weightSecurity: { format: "safetensors", pickleRisk: "SAFE", safetensorsCount: 4, pickleCount: 0, ggufCount: 0, warning: null },
    readinessVerdict: "PASS",
    contextLength: 8192,
    concurrency: 1,
    recommendedMinVramGb: vramMatrix[4].totalVramGb,
    vramMatrix,
    auditReceipt: "sample-sha256-qwen25-7b-audit",
  };
}

export function getSampleVramFit() {
  return {
    service: "modelpulse-x402",
    endpoint: "/api/model/vram-fit",
    modelId: "Qwen/Qwen2.5-7B-Instruct",
    parametersBillions: 7.62,
    quant: "Q4_K_M",
    contextLength: 8192,
    concurrency: 2,
    requiredVramGb: 6.26,
    openRouterComparison: {
      openRouterId: "qwen/qwen-2.5-7b-instruct",
      blendedUsdPer1M: 0.055,
    },
    bestCloudFit: {
      gpuId: "rtx-4090-24g",
      gpuName: "RTX 4090 (24 GB)",
      tensorParallel: 1,
      totalClusterVramGb: 24,
      estTokensPerSec: 148.5,
      hourlyClusterUsd: 0.39,
      selfHostUsdPer1M: 1.3265,
      breakEvenMillionsMonthly: 5176.4,
      verdict: "SERVERLESS_API_CHEAPER",
    },
    fitReceipt: "sample-sha256-qwen25-7b-fit",
  };
}

export function getSampleTrending() {
  return {
    service: "modelpulse-x402",
    endpoint: "/api/hf/trending",
    kind: "models",
    licenseFilter: "commercial",
    limit: 2,
    models: [
      {
        id: "deepseek-ai/DeepSeek-R1",
        downloads: 2165477,
        likes: 13727,
        parametersBillions: 684.49,
        license: "mit",
        commercialSafe: true,
        url: "https://huggingface.co/deepseek-ai/DeepSeek-R1",
      },
      {
        id: "Qwen/Qwen2.5-7B-Instruct",
        downloads: 4829243,
        likes: 1616,
        parametersBillions: 7.62,
        license: "apache-2.0",
        commercialSafe: true,
        url: "https://huggingface.co/Qwen/Qwen2.5-7B-Instruct",
      },
    ],
    datasets: [],
    papers: [],
    feedReceipt: "sample-sha256-hf-trending",
  };
}
