# Outbound Playbook MCP Server

An MCP server that turns the "-1 to 0" outbound playbook into an AI-powered campaign co-pilot.

## Stack
- Node.js + TypeScript (ESM)
- MCP SDK (`@modelcontextprotocol/sdk`)
- sql.js (SQLite, file-persisted)
- Zod (config validation)

## Commands
- `pnpm build` — compile TypeScript
- `pnpm dev` — watch mode
- `pnpm start` — run the MCP server
- `pnpm test` — run tests

## Architecture
- `src/server.ts` — MCP server entry point, tool routing
- `src/db/` — SQLite schema + CampaignStore class
- `src/tools/` — Tool implementations (campaigns, prospects, touchpoints, content)
- `src/playbook/` — Playbook knowledge (OPPS framework, call scripts, objection handling, 14-day sequence logic)
- `src/config/` — Zod-validated YAML config loader

## Database
SQLite at `~/.config/outbound-playbook/campaigns.db`
Tables: campaigns → prospects → touchpoints

## Key Concept
One observation per prospect powers all 4 channels (email, LinkedIn DM, cold call, voicemail). The 14-day sequence logic in `src/playbook/sequence.ts` is the brain — it computes daily actions based on touchpoint history and tier.
