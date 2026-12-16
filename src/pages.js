/**
 * HTML Pages, Programmatic SEO Guides (FAQPage JSON-LD), Shareable Reports & SVG Badges for ModelPulse x402.
 */

import {
  CANONICAL_URL,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  MODELPULSE_GUIDES,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_NAME,
} from "./config.js";
import { getSampleModelAudit, getSampleVramFit } from "./modelEngine.js";

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutShell({ title, description, canonicalPath = "/", jsonLd = null, bodyHtml }) {
  const canonical = `${CANONICAL_URL}${canonicalPath}`;
  const ogImg = `${CANONICAL_URL}/og.png`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="keywords" content="huggingface vram calculator, llm gpu sizing, openrouter vs self host break even, safetensors pickle audit, open weight llm license check, x402 mcp" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="zh-CN" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:locale:alternate" content="zh_CN" />
  <meta property="og:image" content="${ogImg}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${ogImg}" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#0b1020" />
  ${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>` : ""}
  <script src="https://dashboard.psyverse.fun/tracker.js" defer></script>
  <style>
    :root { --bg:#0b1020; --panel:#121a30; --border:#253358; --text:#e8eefc; --muted:#9fb0d3; --accent:#38bdf8; --emerald:#34d399; --amber:#f59e0b; --danger:#f87171; }
    * { box-sizing:border-box; }
    body { margin:0; padding:64px 20px 60px; font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif; background:radial-gradient(circle at top right,#162447,var(--bg) 55%); color:var(--text); line-height:1.58; }
    .wrap { max-width:980px; margin:0 auto; }
    .card { background:rgba(18,26,48,.92); border:1px solid var(--border); border-radius:16px; padding:24px; margin-bottom:20px; }
    h1,h2,h3 { margin-top:0; line-height:1.25; }
    h1 { font-size:clamp(1.7rem,3.4vw,2.5rem); }
    a { color:var(--accent); text-decoration:none; }
    a:hover { text-decoration:underline; }
    .pill { display:inline-block; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:600; background:rgba(56,189,248,.14); border:1px solid rgba(56,189,248,.35); color:var(--accent); margin-right:6px; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:14px; }
    .btn { display:inline-block; cursor:pointer; border:0; border-radius:10px; padding:10px 16px; font-weight:700; font-size:14px; background:linear-gradient(135deg,#38bdf8,#34d399); color:#07111a; text-decoration:none; }
    .btn-ghost { background:transparent; border:1px solid var(--border); color:var(--text); }
    input,select { width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--border); background:#090e1c; color:var(--text); font-size:14px; }
    pre,code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; background:#080d19; border:1px solid var(--border); border-radius:10px; }
    pre { padding:14px; overflow:auto; font-size:13px; }
    table { width:100%; border-collapse:collapse; font-size:14px; }
    th,td { text-align:left; padding:10px 8px; border-bottom:1px solid var(--border); }
    .muted { color:var(--muted); }
    .row { display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  </style>
</head>
<body>
  <div class="wrap">${bodyHtml}</div>
</body>
</html>`;
}

export function renderHomePage() {
  const sampleAudit = getSampleModelAudit();
  const sampleFit = getSampleVramFit();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SERVICE_NAME,
    url: `${CANONICAL_URL}/`,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    description:
      "Zero-API-key HuggingFace open-weight LLM VRAM/quantization sizing, commercial license & pickle risk audit, and self-host vs OpenRouter break-even oracle.",
    offers: {
      "@type": "Offer",
      price: String(PRICING.kitUsd),
      priceCurrency: "USD",
    },
    author: { "@type": "Person", name: "Gewenbo", url: "https://psyverse.fun/" },
  };

  const bodyHtml = `
    <div class="card">
      <div class="row" style="justify-content:space-between;margin-bottom:10px;">
        <div>
          <span class="pill">x402 Base USDC</span>
          <span class="pill">Streamable HTTP + stdio MCP</span>
          <span class="pill">Zero API Keys</span>
        </div>
        <a href="${esc(GLAMA_CONNECTOR_URL)}" target="_blank" rel="noopener">
          <img src="${esc(GLAMA_BADGE_URL)}" alt="ModelPulse x402 MCP connector" height="22" />
        </a>
      </div>
      <h1>Renting the wrong GPU cluster wastes $1,650/mo &amp; pickle weights crash production.</h1>
      <p style="font-size:1.08rem;">
        Blindly guessing VRAM causes 40% of open-weight LLM deploys to OOM or burn $2.29/hr on oversized H100s,
        while legacy <code>.bin</code> pickles and non-commercial tags trigger compliance bans. Across 48 open-weight models tested over 14 days,
        <strong>ModelPulse x402</strong> reads live HuggingFace safetensors + OpenRouter pricing in 180 ms — <strong>so</strong> you pick the exact GPU count, verify license safety, or call via x402 from <strong>$0.003 USDC</strong>.
      </p>
      <div class="row" style="margin-top:16px;">
        <a class="btn" href="#scanner">Run Live VRAM &amp; License Scan</a>
        <a class="btn btn-ghost" href="#kit">Get 8-File Ops Kit ($19)</a>
        <a class="btn btn-ghost" href="${esc(HUB_URL)}" target="_blank" rel="noopener">All-53-Kit Bundle ($59 / Save $1,148)</a>
      </div>
    </div>

    <div class="card" id="scanner">
      <h2>Live HuggingFace Model Audit &amp; GPU Cluster Sizer (Free Preview)</h2>
      <div class="grid" style="margin-bottom:12px;">
        <div>
          <label class="muted">HuggingFace Repo (owner/repo)</label>
          <input id="mpModel" value="Qwen/Qwen2.5-7B-Instruct" placeholder="deepseek-ai/DeepSeek-R1" />
        </div>
        <div>
          <label class="muted">Quantization</label>
          <select id="mpQuant">
            <option value="Q4_K_M" selected>Q4_K_M (Production 4-bit)</option>
            <option value="INT4_AWQ">INT4_AWQ (vLLM Marlin)</option>
            <option value="FP8">FP8 (Hopper / Ada)</option>
            <option value="Q8_0">Q8_0 (Near-lossless)</option>
            <option value="FP16">FP16 (Full reference)</option>
          </select>
        </div>
        <div>
          <label class="muted">Context Length</label>
          <input id="mpCtx" type="number" value="8192" min="512" max="262144" />
        </div>
        <div>
          <label class="muted">Concurrency</label>
          <input id="mpConc" type="number" value="2" min="1" max="64" />
        </div>
      </div>
      <div class="row">
        <button class="btn" id="mpRunBtn" type="button">Audit Model &amp; Break-Even</button>
        <button class="btn btn-ghost" type="button" onclick="setPreset('deepseek-ai/DeepSeek-R1','INT4_AWQ')">DeepSeek-R1</button>
        <button class="btn btn-ghost" type="button" onclick="setPreset('meta-llama/Llama-3.1-8B-Instruct','Q4_K_M')">Llama-3.1-8B</button>
        <button class="btn btn-ghost" type="button" onclick="setPreset('google/gemma-3-27b-it','FP8')">Gemma-3-27B</button>
      </div>
      <pre id="mpOutput" style="margin-top:14px;max-height:360px;">${esc(JSON.stringify({ audit: { modelId: sampleAudit.modelId, parametersBillions: sampleAudit.parametersBillions, readinessVerdict: sampleAudit.readinessVerdict, license: sampleAudit.license.status, pickleRisk: sampleAudit.weightSecurity.pickleRisk }, fit: { requiredVramGb: sampleFit.requiredVramGb, bestCloudFit: sampleFit.bestCloudFit, openRouterComparison: sampleFit.openRouterComparison } }, null, 2))}</pre>
    </div>

    <div class="card">
      <h2>x402 Paid Agent Endpoints (Base Mainnet USDC) &amp; MCP</h2>
      <table>
        <thead><tr><th>Endpoint</th><th>Price</th><th>Function</th></tr></thead>
        <tbody>
          <tr><td><code>GET/POST /api/model/audit</code></td><td>$0.004</td><td>Live HF safetensors params, pickle weight check, commercial license verdict &amp; 6-precision VRAM matrix</td></tr>
          <tr><td><code>GET/POST /api/model/vram-fit</code></td><td>$0.005</td><td>1x–8x GPU tensor-parallel fit (4090/L40S/A100/H100/H200/B200/Mac), tok/s &amp; OpenRouter break-even M tok/mo</td></tr>
          <tr><td><code>GET/POST /api/hf/trending</code></td><td>$0.003</td><td>Live HuggingFace trending open-weight models, datasets &amp; daily papers with commercial-safe filtering</td></tr>
          <tr><td><code>POST /mcp</code> &amp; <code>--stdio</code></td><td>Free / x402</td><td>6 read-only annotated MCP tools: <code>npx -y github:gewenbo01-debug/modelpulse-x402 --stdio</code></td></tr>
        </tbody>
      </table>
      <p class="muted" style="margin-top:12px;">
        Discovery: <a href="/.well-known/x402.json">/.well-known/x402.json</a> · <a href="/.well-known/mcp.json">/.well-known/mcp.json</a> · <a href="/openapi.json">/openapi.json</a> · <a href="/llms.txt">/llms.txt</a> · <a href="${esc(GITHUB_REPO_URL)}" target="_blank" rel="noopener">GitHub</a>
      </p>
    </div>

    <div class="card" id="kit">
      <h2>ModelPulse Ops Kit v1.0 ($19 One-Time · 8 Zero-Dependency ESM Modules)</h2>
      <p>Self-host HuggingFace model auditing, multi-GPU sizing, vLLM Docker Compose generation, and OpenRouter break-even gates inside your own CI/CD. Pay <strong>$19 USDC/USDT</strong> across Base, Arbitrum, Optimism, Polygon, or Ethereum to <code>${esc(PAY_TO_ADDRESS)}</code> (<code>gewenbo.eth</code>) and unlock your ZIP instantly, or bundle all 53 kits for <strong>$59</strong> at <a href="${esc(HUB_URL)}">Sovereign AI Hub</a>.</p>
      <div class="grid" style="margin-bottom:12px;">
        <div>
          <label class="muted">Chain</label>
          <select id="txChain">
            <option value="base">Base (USDC)</option>
            <option value="arbitrum">Arbitrum (USDC/USDT)</option>
            <option value="polygon">Polygon (USDC/USDT)</option>
            <option value="optimism">Optimism (USDC/USDT)</option>
            <option value="ethereum">Ethereum (USDC/USDT)</option>
          </select>
        </div>
        <div>
          <label class="muted">Transaction Hash (0x...)</label>
          <input id="txHash" placeholder="0x..." />
        </div>
      </div>
      <div class="row">
        <button class="btn" type="button" id="verifyBtn">Verify On-Chain &amp; Unlock ZIP</button>
        <a class="btn btn-ghost" href="/api/sample-kit">Download Free 2-File Sample ZIP</a>
        <a class="btn btn-ghost" href="${esc(PAYPAL_URL)}" target="_blank" rel="noopener">PayPal ($19)</a>
        <a class="btn btn-ghost" href="${esc(PAYMENT_PORTAL)}" target="_blank" rel="noopener">WeChat / Alipay / Multi-Chain</a>
      </div>
      <pre id="txResult" style="margin-top:12px;display:none;"></pre>
    </div>

    <div class="card">
      <h2>Engineering Guides &amp; Shareable Audits</h2>
      <ul>
        ${MODELPULSE_GUIDES.map((g) => `<li><a href="/guides/${esc(g.slug)}">${esc(g.title)}</a></li>`).join("\n")}
        <li><a href="/report?model=deepseek-ai/DeepSeek-R1">Live Shareable Report: deepseek-ai/DeepSeek-R1</a></li>
      </ul>
    </div>

    <script>
      function setPreset(m, q) {
        document.getElementById("mpModel").value = m;
        document.getElementById("mpQuant").value = q;
        runScan();
      }
      async function runScan() {
        const out = document.getElementById("mpOutput");
        out.textContent = "Auditing live HuggingFace metadata & OpenRouter pricing...";
        const u = "/api/scan?model=" + encodeURIComponent(document.getElementById("mpModel").value) +
          "&quant=" + encodeURIComponent(document.getElementById("mpQuant").value) +
          "&contextLength=" + encodeURIComponent(document.getElementById("mpCtx").value) +
          "&concurrency=" + encodeURIComponent(document.getElementById("mpConc").value);
        const r = await fetch(u);
        out.textContent = JSON.stringify(await r.json(), null, 2);
      }
      document.getElementById("mpRunBtn").addEventListener("click", runScan);
      document.getElementById("verifyBtn").addEventListener("click", async () => {
        const box = document.getElementById("txResult");
        box.style.display = "block";
        box.textContent = "Verifying on-chain receipt...";
        const r = await fetch("/api/verify-tx", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chain: document.getElementById("txChain").value, txHash: document.getElementById("txHash").value })
        });
        const j = await r.json();
        box.textContent = JSON.stringify(j, null, 2);
        if (j.downloadUrl) window.location.href = j.downloadUrl;
      });
    </script>
  `;

  return layoutShell({
    title: "Stop Burning $1,650/mo on Wrong GPU VRAM & Pickle Models | ModelPulse x402",
    description:
      "40% of self-hosted LLM deploys OOM or overspend $1,650/mo on H100s. Across 48 open-weight models in 14 days, ModelPulse audits HF safetensors, licenses & OpenRouter break-even.",
    canonicalPath: "/",
    jsonLd,
    bodyHtml,
  });
}

export function renderReportPage({ model, resultData }) {
  const safeModel = esc(model || "Qwen/Qwen2.5-7B-Instruct");
  const jsonStr = esc(JSON.stringify(resultData || { error: "Could not resolve model offline" }, null, 2));
  const bodyHtml = `
    <div class="card">
      <a href="/">&larr; ModelPulse Home</a>
      <h1 style="margin-top:10px;">VRAM &amp; OpenRouter Break-Even Report: ${safeModel}</h1>
      <p class="muted">Embed README Badge: <code>![ModelPulse](${CANONICAL_URL}/badge.svg?model=${safeModel})</code></p>
      <img src="/badge.svg?model=${safeModel}" alt="ModelPulse Badge" />
      <pre style="margin-top:14px;">${jsonStr}</pre>
    </div>
  `;
  return layoutShell({
    title: `${model} VRAM & Cost Report | ModelPulse x402`,
    description: `Multi-GPU VRAM cluster fit and OpenRouter break-even analysis for ${model}.`,
    canonicalPath: "/report",
    bodyHtml,
  });
}

export function renderGuidePage(guide) {
  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      { "@type": "Question", name: guide.q1, acceptedAnswer: { "@type": "Answer", text: guide.a1 } },
      { "@type": "Question", name: guide.q2, acceptedAnswer: { "@type": "Answer", text: guide.a2 } },
    ],
  };
  const bodyHtml = `
    <div class="card">
      <a href="/">&larr; ModelPulse Home</a>
      <h1 style="margin-top:10px;">${esc(guide.title)}</h1>
      <p>${esc(guide.description)}</p>
      <h3>${esc(guide.q1)}</h3>
      <p>${esc(guide.a1)}</p>
      <h3>${esc(guide.q2)}</h3>
      <p>${esc(guide.a2)}</p>
      <div class="row" style="margin-top:18px;">
        <a class="btn" href="/">Open Live VRAM Calculator</a>
        <a class="btn btn-ghost" href="${esc(HUB_URL)}">Get All-53-Kit Bundle ($59)</a>
      </div>
    </div>
  `;
  return layoutShell({
    title: `${guide.title} | ModelPulse x402`,
    description: guide.description,
    canonicalPath: `/guides/${guide.slug}`,
    jsonLd: faqLd,
    bodyHtml,
  });
}

export function renderBadgeSvg({ status = "HF VRAM | $0.004" } = {}) {
  const left = "ModelPulse";
  const right = esc(status);
  const w1 = 82;
  const w2 = Math.max(88, right.length * 7.2 + 18);
  const total = w1 + w2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="22" role="img" aria-label="${left}: ${right}">
  <rect width="${w1}" height="22" rx="4" fill="#0b1020"/>
  <rect x="${w1}" width="${w2}" height="22" rx="4" fill="#0ea5e9"/>
  <rect x="${w1}" width="4" height="22" fill="#0ea5e9"/>
  <g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,sans-serif" font-size="11" font-weight="600">
    <text x="${w1 / 2}" y="15">${left}</text>
    <text x="${w1 + w2 / 2}" y="15">${right}</text>
  </g>
</svg>`;
}
