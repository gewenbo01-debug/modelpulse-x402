# ModelPulse x402 · Open-Weight LLM VRAM Sizing, License Audit & OpenRouter Break-Even Oracle

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-modelpulse-x402-3150b6c7/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-modelpulse-x402-3150b6c7)

Zero-API-key HuggingFace `safetensors` parameter extraction, pickle weight security scanning, commercial license verification (`Apache-2.0`/`MIT` vs `NC`/`gated`), multi-GPU tensor-parallel sizing (`RTX 4090` / `L40S` / `A100` / `H100` / `H200` / `B200` / `Mac Studio M3 Ultra`), and live self-host vs OpenRouter monthly break-even calculation over REST, x402 Base USDC, Streamable HTTP MCP, and local `stdio` CLI.

## Links

- **Live:** [modelpulse.psyverse.fun](https://modelpulse.psyverse.fun)
- **Remote MCP:** `https://modelpulse.psyverse.fun/mcp`
- **Glama MCP Connector:** [glama.ai/mcp/connectors/io.github.gewenbo01-debug/modelpulse-x402](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/modelpulse-x402)
- **GitHub:** [github.com/gewenbo01-debug/modelpulse-x402](https://github.com/gewenbo01-debug/modelpulse-x402)
- **Sovereign AI Hub:** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Paid x402 Endpoints (Base USDC `eip155:8453`)

| Endpoint | Price | Output |
| :--- | :--- | :--- |
| `GET/POST /api/model/audit` | `$0.004` | Exact safetensors params, pickle risk, commercial license status, 6-precision VRAM table & SHA-256 receipt |
| `GET/POST /api/model/vram-fit` | `$0.005` | 1x–8x GPU tensor-parallel fit, tok/s roofline & live OpenRouter monthly break-even volume |
| `GET/POST /api/hf/trending` | `$0.003` | Live HuggingFace trending open-weight models, datasets & daily papers feed |

## Local CLI & stdio MCP

```bash
npx -y github:gewenbo01-debug/modelpulse-x402 --audit Qwen/Qwen2.5-7B-Instruct
npx -y github:gewenbo01-debug/modelpulse-x402 --vram-fit deepseek-ai/DeepSeek-R1 --quant INT4_AWQ
npx -y github:gewenbo01-debug/modelpulse-x402 --trending models --license commercial --limit 5
npx -y github:gewenbo01-debug/modelpulse-x402 --stdio
```

## ModelPulse Ops Kit ($19)

Eight zero-dependency Node.js ES modules (`hf-model-auditor.mjs`, `vram-cluster-sizer.mjs`, `openrouter-breakeven.mjs`, `vllm-compose-generator.mjs`, `x402-paywall.mjs`, `stdio-mcp-server.mjs`, `hf-ci-gate.yml`, `README.md`) — verifiable across 5 EVM chains (USDC/USDT) or included in the **$59 Sovereign AI All-53-Kit Bundle**.
