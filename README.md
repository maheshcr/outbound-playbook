# Outbound Playbook MCP Server

An MCP server that turns the **"-1 to 0" outbound playbook** into an AI-powered campaign co-pilot for Claude.

Built on [Prem Kumar's outbound playbook](https://revmaze.com) from the SaaSBoomi GTM Scars roundtable (March 2026). Every framework has been tested across 50+ campaigns for AI-first SaaS companies.

> **Status: v0.1.0-alpha** — functional, tested locally, ready for early adopters.

## What It Does

You talk to Claude. Claude manages your outbound campaign.

- **"Create a campaign for compliance companies hiring risk leads"** — Sets up tracking with your thesis, vertical, and product
- **"Add Acme Corp — their VP of Compliance just posted about AML deadline pressure"** — Adds a prospect with the signal and observation
- **"What should I do today?"** — Computes the 14-day multi-channel sequence for every prospect and tells you exactly what to do, prioritized by urgency
- **"Draft outreach for James at Acme"** — Generates personalized OPPS email, LinkedIn DM, cold call script, and voicemail — all from the same observation
- **"I called James, he said bad timing"** — Logs the touchpoint and coaches you on the 2-step objection response

## The Playbook in a Nutshell

This MCP codifies a specific outbound methodology for **-1 to 0 founders** (pre-PMF SaaS companies finding their first customers):

1. **Find 30 companies** with a specific thesis — not 3,000 leads from a database dump
2. **Write personalized outreach** using the OPPS framework (Observation → Problem → P.S. → Simple CTA)
3. **Run a 14-day multi-channel sequence** — email, LinkedIn, cold calls, voicemails working together
4. **Track everything** and learn what resonates

The key insight: **one observation per prospect powers all four channels**. You do the research once.

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [pnpm](https://pnpm.io/) (or npm/yarn)
- An MCP-compatible client — see [Where to Use It](#where-to-use-it)

### Install

```bash
git clone https://github.com/maheshcr/outbound-playbook.git
cd outbound-playbook
pnpm install
pnpm build
```

### Configure Your MCP Client

Add the server to your MCP client's configuration.

**Claude Code** (`~/.claude/settings.json`):

```json
{
  "mcpServers": {
    "outbound-playbook": {
      "command": "node",
      "args": ["/path/to/outbound-playbook/dist/server.js"]
    }
  }
}
```

**Claude Desktop** (`~/Library/Application Support/Claude/claude_desktop_config.json` on Mac):

```json
{
  "mcpServers": {
    "outbound-playbook": {
      "command": "node",
      "args": ["/path/to/outbound-playbook/dist/server.js"]
    }
  }
}
```

Replace `/path/to/outbound-playbook` with where you cloned the repo.

Restart your MCP client after adding the config.

### Verify It Works

In Claude Code or Claude Desktop, ask:

> "List my outbound campaigns"

If it responds with "No campaigns yet," you're connected.

## Where to Use It

This is an MCP (Model Context Protocol) server. It works with any client that supports MCP:

| Client | How to Configure |
|--------|-----------------|
| **Claude Code** (CLI) | Add to `~/.claude/settings.json` under `mcpServers` |
| **Claude Desktop** | Add to `claude_desktop_config.json` (see paths above, `%APPDATA%\Claude\` on Windows) |
| **Cursor** | Add to MCP settings in Cursor's configuration |
| **Windsurf** | Add to MCP settings in Windsurf's configuration |
| **Any MCP client** | Point it at `node /path/to/dist/server.js` via stdio transport |

The server uses **stdio transport** — no HTTP server, no ports, no authentication needed. It runs locally as a subprocess of your MCP client.

## Tools Reference

### Campaign Management

| Tool | What It Does |
|------|-------------|
| `create_campaign` | Start a campaign with a thesis, vertical, and product info |
| `list_campaigns` | See all campaigns with prospect counts and conversion stats |
| `campaign_dashboard` | Full funnel view — prospects, touchpoints, conversion rates |

### Prospect Tracking

| Tool | What It Does |
|------|-------------|
| `add_prospect` | Add a company + contact with their signal, observation, pain language, and tier |
| `list_prospects` | See all prospects with current sequence day and engagement stats |
| `update_prospect` | Change tier, status, notes, observation |

### The Brain — Sequence & Touchpoints

| Tool | What It Does |
|------|-------------|
| `log_touchpoint` | Record what happened: sent email, got reply, meeting booked, objection raised. Auto-coaches on objections. |
| `get_today_actions` | **The killer tool.** Computes the 14-day sequence for every active prospect and returns a prioritized action list. |

### Content Drafting

| Tool | What It Does |
|------|-------------|
| `draft_outreach` | Generate all 4 channel variants (OPPS email, LinkedIn DM, cold call script, voicemail) from one observation |
| `get_framework` | Pull up any playbook framework for reference |
| `handle_objection` | Get coached on the 2-step response for any objection type |

## The 14-Day Sequence

The MCP tracks and enforces this multi-channel sequence per prospect:

```
Day 1:  Email 1 (OPPS framework) + LinkedIn connect (no note)
Day 3:  If LinkedIn accepted → DM with observation + question
Day 5:  If email opened twice → CALL (hot signal!)
        If no opens → Email 2 (different pain angle)
Day 7:  Email 3 — new signal-based angle
Day 10: Call anyone who engaged on any channel. Voicemail if no answer.
Day 14: Email 4 — the breakup. "Timing isn't right. No hard feelings."
        (This gets the most replies.)
```

**Tier routing:**
- **Tier 1** (your top 10 companies): Email + LinkedIn + Cold Calls
- **Tier 2** (next 20 companies): Email only. Engagers get escalated to calls.

## Example Workflow

Here's what a real session looks like:

```
You: Create a campaign. Thesis: "Mid-market lenders scrambling to meet
     new AML guidelines in Q2 have compliance teams that can't keep up."
     Vertical: compliance/regtech. Product: CompliBot — automates regulatory
     monitoring so lean teams catch updates in hours, not weeks.

Claude: Campaign "Q2 AML Compliance Push" created (ID: 1).
        Add your 30 target companies next.

You: Add James Chen, Head of Compliance at Pacific Lending. Signal: new
     regulation. Observation: "New AML guidelines dropping in Q2 — most
     mid-market lenders scrambling to update compliance workflows." Pain
     language: "manually tracking regulatory changes across 10-15 jurisdictions,
     policy updates take weeks to cascade." Tier 1.

Claude: Added James Chen at Pacific Lending. Tier 1 — will get email +
        LinkedIn + calls. Sequence starts today.

You: Draft outreach for James.

Claude: [Generates personalized OPPS email, LinkedIn DM sequence,
        cold call script, and voicemail — all from the same observation]

You: What should I do today?

Claude: 3 high-priority actions:
        1. [HIGH] CALL James Chen at Pacific Lending — opened Email 1 twice
        2. [HIGH] Send LinkedIn DM to Sarah Park at Metro Finance — accepted connection
        3. [MEDIUM] Send Email 2 to David Liu at Coast Capital — no opens on Email 1

You: I called James. He said "bad timing, call back in 3 months."

Claude: Logged. Here's your coaching:
        Step 1 — Ask: "What makes the timing so bad right now?"
        Step 2 — Reframe: "Other compliance heads find it helpful to see
        a quick demo during planning so they know if it's worth budgeting for."
        Then: "Would you be against finding 30 minutes, say tomorrow or Friday?"
        Then go silent. Wait.
```

## Data Storage

All data is stored locally in SQLite at `~/.config/outbound-playbook/campaigns.db`. No cloud services, no external APIs, no data leaves your machine.

You can customize the database path in `~/.config/outbound-playbook/config.yaml`:

```yaml
database:
  path: /custom/path/to/campaigns.db
```

## What's Covered vs. What's Not (Yet)

This is an alpha. Here's an honest map of the playbook coverage:

| Playbook Section | Status | Notes |
|---|---|---|
| OPPS Email Framework (4-email sequence) | Covered | Full template + email-number-aware drafting |
| LinkedIn DM Flow (4-message sequence) | Covered | Framework text + sequence timing |
| Cold Call 6-Step Framework | Covered | Full script generation with problem stack |
| Voicemail Script | Covered | Template + day-of-week aware |
| Objection Handling (6 types, 2-step) | Covered | Auto-coaching on log_touchpoint |
| 14-Day Multi-Channel Sequence | Covered | The core brain — computes daily actions |
| Account Tiering (Tier 1 vs Tier 2) | Covered | Enforced in sequence logic |
| Campaign + Prospect Tracking | Covered | Replaces the Google Sheet |
| Finding Your 30 — research methodology | Not yet | Signal types tracked, but no guided research workflow |
| Volume Benchmarks (80 LI/week, 40 dials) | Not yet | Activity tracking without targets |
| Week 1 Guided Checklist | Not yet | No onboarding wizard |
| Pain Language Library (by vertical) | Not yet | Stored per prospect, not aggregated by vertical |
| Email Open Tracking Integration | Not yet | Relies on manual "opened" touchpoints |

## Roadmap (Post-Alpha)

- **Pain language library** — Aggregate pain language by vertical across all prospects. "Show me the top pain phrases for compliance buyers."
- **Activity benchmarks** — Track against the playbook's volume targets (80 LI requests/week, 40 dials/day, etc.)
- **Guided Week 1 flow** — Interactive checklist that walks new users through the full setup
- **Export to CSV** — For when you want the Google Sheet view
- **Email tracking webhooks** — Auto-log opens from SendGrid, Mailgun, etc.

## Contributing

This is early-stage. Issues and PRs welcome. The codebase is small and straightforward:

```
src/
  server.ts              — MCP server + tool routing
  db/schema.ts           — SQLite tables
  db/store.ts            — Database operations
  tools/campaigns.ts     — Campaign CRUD
  tools/prospects.ts     — Prospect CRUD
  tools/touchpoints.ts   — Touchpoint logging + daily actions
  tools/content.ts       — Content drafting
  playbook/frameworks.ts — OPPS, LinkedIn, cold call, voicemail templates
  playbook/objections.ts — Objection handling table
  playbook/sequence.ts   — 14-day sequence logic (the brain)
```

## Credits

- **Outbound methodology**: [Prem Kumar / Revmaze](https://revmaze.com) — from the SaaSBoomi GTM Scars roundtable, March 2026
- **MCP protocol**: [Anthropic](https://modelcontextprotocol.io)

## License

MIT
