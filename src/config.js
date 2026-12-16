/**
 * Core configuration for ModelPulse x402.
 */

export const SERVICE_ID = "modelpulse-x402";
export const SERVICE_NAME = "ModelPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://modelpulse.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/modelpulse-x402";
export const GLAMA_CONNECTOR_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/modelpulse-x402";
export const GLAMA_BADGE_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/modelpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.MODELPULSE_LICENSE_SECRET || "modelpulse-x402-ops-kit-secret-2026";

export const PRICING = {
  auditAtomic: "4000", // $0.004 USDC on Base
  vramFitAtomic: "5000", // $0.005 USDC on Base
  trendingAtomic: "3000", // $0.003 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const QUANT_SPECS = [
  { id: "FP16", bytesPerParam: 2.0, qualityTier: "Lossless reference", speedFactor: 1.0 },
  { id: "FP8", bytesPerParam: 1.0, qualityTier: "Near-lossless Hopper/Ada", speedFactor: 1.75 },
  { id: "Q8_0", bytesPerParam: 1.05, qualityTier: "GGUF near-lossless", speedFactor: 1.55 },
  { id: "Q6_K", bytesPerParam: 0.82, qualityTier: "High-precision GGUF", speedFactor: 1.9 },
  { id: "Q4_K_M", bytesPerParam: 0.58, qualityTier: "Balanced production GGUF", speedFactor: 2.55 },
  { id: "INT4_AWQ", bytesPerParam: 0.55, qualityTier: "vLLM/Marlin 4-bit serving", speedFactor: 2.75 },
];

export const GPU_PROFILES = [
  { id: "rtx-4090-24g", name: "RTX 4090 (24 GB)", vramGb: 24, bandwidthGBs: 1008, hourlyUsd: 0.39, maxNodes: 4 },
  { id: "l40s-48g", name: "NVIDIA L40S (48 GB)", vramGb: 48, bandwidthGBs: 864, hourlyUsd: 0.89, maxNodes: 4 },
  { id: "a100-80g", name: "NVIDIA A100 SXM (80 GB)", vramGb: 80, bandwidthGBs: 2039, hourlyUsd: 1.39, maxNodes: 8 },
  { id: "h100-80g", name: "NVIDIA H100 SXM (80 GB)", vramGb: 80, bandwidthGBs: 3350, hourlyUsd: 2.29, maxNodes: 8 },
  { id: "h200-141g", name: "NVIDIA H200 (141 GB)", vramGb: 141, bandwidthGBs: 4800, hourlyUsd: 3.49, maxNodes: 8 },
  { id: "b200-192g", name: "NVIDIA B200 (192 GB)", vramGb: 192, bandwidthGBs: 8000, hourlyUsd: 5.49, maxNodes: 8 },
  { id: "mac-m3-ultra-192g", name: "Mac Studio M3 Ultra (192 GB)", vramGb: 192, bandwidthGBs: 819, hourlyUsd: 0.0, maxNodes: 1 },
];

export const COMMERCIAL_SAFE_LICENSES = new Set([
  "apache-2.0",
  "mit",
  "bsd-3-clause",
  "bsd-2-clause",
  "isc",
  "mpl-2.0",
  "unlicense",
  "cc0-1.0",
]);

export const CONDITIONAL_LICENSES = new Set([
  "llama3",
  "llama3.1",
  "llama3.2",
  "llama3.3",
  "llama4",
  "gemma",
  "qwen",
  "qwen-research",
  "mistral",
  "openrail",
  "rail",
]);

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    nativeSymbol: "ETH",
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://1rpc.io/base"],
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    nativeSymbol: "ETH",
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com", "https://1rpc.io/arb"],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    nativeSymbol: "ETH",
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: ["https://mainnet.optimism.io", "https://optimism-rpc.publicnode.com", "https://1rpc.io/op"],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    nativeSymbol: "POL",
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: ["https://polygon-bor-rpc.publicnode.com", "https://1rpc.io/matic", "https://polygon-rpc.com"],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    nativeSymbol: "ETH",
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: ["https://ethereum-rpc.publicnode.com", "https://1rpc.io/eth", "https://cloudflare-eth.com"],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
};

export const MODELPULSE_GUIDES = [
  {
    slug: "llm-vram-quantization-calculator",
    title: "Exact Open-Weight LLM VRAM Calculator for FP16, FP8, Q4_K_M & KV Cache",
    description:
      "Stop guessing whether a 32B, 70B, or 671B MoE model OOMs on RTX 4090, L40S, or H100 GPUs. Compute weights, KV cache, and tensor parallelism in one call.",
    q1: "Why do naive 0.5x parameter rules fail for production LLM serving?",
    a1: "A 70B model in Q4_K_M takes ~40.6 GB just for weights, but adding 32K context KV cache and CUDA runtime activations pushes total VRAM past 48 GB on an L40S.",
    q2: "How does ModelPulse compute exact parameters?",
    a2: "ModelPulse reads live HuggingFace safetensors tensor metadata (exact parameter count and dtype breakdown) and falls back cleanly to repo-size parsing when unavailable.",
  },
  {
    slug: "huggingface-pickle-safetensors-license-audit",
    title: "HuggingFace License & Pickle Security Audit Before Production Deploy",
    description:
      "Detect unsafe PyTorch .bin/.pt/.ckpt pickle weights, gated repos, and non-commercial licenses (CC-BY-NC) automatically before CI pulls open-weight models.",
    q1: "Why flag .bin or .pt files when .safetensors is missing?",
    a1: "Legacy PyTorch pickle files can execute arbitrary Python code upon deserialization. ModelPulse flags pickle-only repos as HIGH supply-chain risk.",
    q2: "Which open-weight licenses are cleared as COMMERCIAL_SAFE?",
    a2: "Apache-2.0, MIT, BSD-2/3-Clause, ISC, MPL-2.0, CC0-1.0, and Unlicense pass immediately; Gemma, Llama, and custom RAIL licenses are flagged CONDITIONAL_LICENSE for threshold review.",
  },
  {
    slug: "self-host-vllm-vs-openrouter-breakeven",
    title: "Self-Host vLLM on RunPod/H100 vs OpenRouter API Break-Even Math",
    description:
      "Calculate the exact monthly token volume where renting dedicated GPUs becomes cheaper than serverless OpenRouter API pricing.",
    q1: "When does self-hosting beat serverless LLM APIs?",
    a1: "For a 7B-14B model on an RTX 4090 ($0.39/hr) vs $0.20/1M API tokens, continuous throughput makes self-hosting win only above ~1,400M tokens/month; at 50% utilization or lower traffic, serverless wins.",
    q2: "Does ModelPulse compare against live OpenRouter pricing?",
    a2: "Yes. /api/model/vram-fit fetches live OpenRouter model pricing and matches by hugging_face_id or model slug.",
  },
  {
    slug: "deepseek-qwen-gpu-cluster-sizing",
    title: "DeepSeek-R1, Qwen3 & Llama Tensor Parallelism GPU Cluster Sizing",
    description:
      "Right-size 1x, 2x, 4x, and 8x GPU deployments for MoE and dense models across RTX 4090, A100, H100, H200, B200, and 192 GB Apple Silicon.",
    q1: "Can a 685B MoE model like DeepSeek-R1 run on 8x H100 (640 GB)?",
    a1: "In FP8 it needs ~754 GB total with overhead, requiring 8x H200 (1,128 GB), while INT4/Q4_K_M (~430 GB) fits cleanly inside 8x H100 80GB.",
    q2: "Does ModelPulse support Apple Silicon unified memory?",
    a2: "Yes. Mac Studio M3 Ultra (192 GB, 819 GB/s) is modeled alongside cloud NVIDIA GPUs for zero-hourly-rent local serving.",
  },
  {
    slug: "x402-huggingface-model-oracle-kit",
    title: "Self-Host a HuggingFace Model & VRAM Sizing Oracle via MCP ($19 Kit)",
    description:
      "Deploy 8 zero-dependency Node.js ES modules covering HuggingFace Hub metadata auditing, OpenRouter break-even math, vLLM/Ollama Compose, and x402 Base USDC billing.",
    q1: "What is inside the $19 ModelPulse Ops Kit ZIP?",
    a1: "Eight production files: hf-model-auditor.mjs, vram-cluster-sizer.mjs, openrouter-breakeven.mjs, vllm-compose-generator.mjs, x402-paywall.mjs, stdio-mcp-server.mjs, hf-ci-gate.yml, and README.md.",
    q2: "How can I test ModelPulse in the terminal right now?",
    a2: "Run npx -y github:gewenbo01-debug/modelpulse-x402 --audit Qwen/Qwen2.5-7B-Instruct in Node 20+.",
  },
];
