# Outbound Playbook MCP Server — Build Plan

## What This Is

An MCP server that turns Prem Kumar's "-1 to 0" outbound playbook into an AI-powered outbound co-pilot. You talk to Claude, and Claude manages your 30-company campaign — tracking where each prospect is, what to do today, and drafting personalized outreach using the OPPS framework.

## Why MCP (and not a web app)

The playbook is conversational by nature. You're constantly context-switching:
"I just found a signal" → "Draft me an email" → "What should I do today?" → "I called Rachel, she said bad timing"

MCP lets Claude handle all of this in one conversation, with persistent state underneath.

## Stack

- **Runtime**: Node.js + TypeScript (ESM)
- **MCP SDK**: `@modelcontextprotocol/sdk`
- **Database**: `sql.js` (SQLite in-process, file-persisted) — same pattern as tweet-scheduler-mcp
- **Config**: Zod validation, YAML config file
- **No external API dependencies** — this is a local-first tool

## Tool Surface

### Campaign Management
| Tool | What It Does |
|------|-------------|
| `create_campaign` | Start a new outbound campaign with a thesis, vertical, and target company count |
| `list_campaigns` | See all campaigns and their stats |
| `add_prospect` | Add a company + contact to a campaign. Include: signal, observation, tier, pain language |
| `list_prospects` | See all prospects in a campaign with their current sequence day and status |
| `log_touchpoint` | Record what happened: sent email, sent DM, called, left voicemail, got reply, meeting booked |
| `get_today_actions` | **The killer tool.** Based on the 14-day sequence and engagement signals, tells you exactly what to do right now |
| `update_prospect` | Change tier, add notes, update status (active/paused/converted/dead) |

### Content Drafting
| Tool | What It Does |
|------|-------------|
| `draft_outreach` | Given a prospect, generates all 4 channel variants from the same observation: OPPS email, LinkedIn DM, cold call script, voicemail |
| `get_framework` | Retrieve a specific framework: OPPS template, cold call 6-step, objection handling table, LinkedIn DM flow |
| `handle_objection` | Given an objection ("bad timing", "not interested", etc.), returns the 2-step response framework |

### Analytics
| Tool | What It Does |
|------|-------------|
| `campaign_dashboard` | Campaign-level stats: emails sent, replies, meetings booked, conversion funnel |

## Database Schema

### campaigns
- id, name, thesis, vertical, status (active/paused/completed), created_at, updated_at

### prospects
- id, campaign_id, company, contact_name, contact_title, contact_email, linkedin_url
- signal_type (new_hire/funding/competitor_switch/new_leadership/platform_migration/new_product/competitor_unhappy/conversation_pattern)
- observation (the researched insight that powers all outreach)
- pain_language (specific pain points in buyer's words)
- tier (1 or 2), status (active/paused/converted/dead)
- sequence_start_date, current_sequence_day
- notes, created_at, updated_at

### touchpoints
- id, prospect_id, channel (email/linkedin/call/voicemail)
- action (sent/opened/replied/meeting_booked/objection/no_answer)
- content_summary (what was sent or what they said)
- objection_type (bad_timing/not_interested/no_budget/have_solution/send_email/wrong_person)
- notes, created_at

## Sequence Logic (the brain)

The 14-day multi-channel sequence from the playbook:

```
Day 1:  Email (OPPS) + LinkedIn connect (no note)
Day 3:  If LI accepted → DM. If not → skip.
Day 5:  If email opened 2x → Call. If no opens → Email 2 (different angle).
Day 7:  Email 3 — signal-based, reference something specific.
Day 10: Call anyone who engaged on any channel. Voicemail if no answer.
Day 14: Email 4 — breakup email. Short. Gets the most replies.
```

Tier 1 (top 10): All channels.
Tier 2 (next 20): Email only. Route engagers to call.

`get_today_actions` computes this per-prospect and returns a prioritized action list.

## File Structure

```
src/
  server.ts          — MCP server setup + tool routing
  db/
    store.ts         — SQLite wrapper (CampaignStore class)
    schema.ts        — Table creation SQL
  tools/
    campaigns.ts     — create_campaign, list_campaigns, campaign_dashboard
    prospects.ts     — add_prospect, list_prospects, update_prospect
    touchpoints.ts   — log_touchpoint, get_today_actions
    content.ts       — draft_outreach, get_framework, handle_objection
  playbook/
    frameworks.ts    — OPPS template, call scripts, DM flow, voicemail template
    objections.ts    — Objection handling table
    sequence.ts      — 14-day sequence rules + action computation
  config/
    loader.ts        — Zod-validated config
```

## Build Order

1. Scaffold project (package.json, tsconfig, etc.)
2. Database layer (schema + store)
3. Playbook knowledge (frameworks, objections, sequence rules)
4. Campaign + prospect tools
5. Touchpoint + today-actions tools (the brain)
6. Content drafting tools
7. Wire up server.ts
8. Test manually via Claude Code

## What's NOT in Scope (v1)

- Email sending (use Gmail MCP)
- LinkedIn automation (no API, keep it human)
- Web scraping for signals (founder's job at -1→0)
- Multi-user support
- Dashboard web UI
