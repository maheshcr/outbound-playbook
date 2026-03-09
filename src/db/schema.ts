/**
 * Database schema for the outbound playbook.
 *
 * Three tables, simple relationships:
 *   campaigns → prospects → touchpoints
 *
 * Everything is local SQLite. No external dependencies.
 */

export const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS campaigns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    thesis TEXT NOT NULL,
    vertical TEXT NOT NULL,
    product_name TEXT DEFAULT '',
    product_description TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active'
      CHECK (status IN ('active', 'paused', 'completed')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS prospects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
    company TEXT NOT NULL,
    contact_name TEXT NOT NULL,
    contact_title TEXT DEFAULT '',
    contact_email TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',

    -- The signal that triggered outreach
    signal_type TEXT NOT NULL DEFAULT 'manual'
      CHECK (signal_type IN (
        'new_hire', 'funding', 'competitor_switch', 'new_leadership',
        'platform_migration', 'new_product', 'competitor_unhappy',
        'conversation_pattern', 'manual'
      )),

    -- The researched observation — this powers ALL outreach
    observation TEXT NOT NULL DEFAULT '',

    -- Pain language in the buyer's own words
    pain_language TEXT DEFAULT '',

    -- Tier 1 = all channels (top 10), Tier 2 = email only (next 20)
    tier INTEGER NOT NULL DEFAULT 2 CHECK (tier IN (1, 2)),

    status TEXT NOT NULL DEFAULT 'active'
      CHECK (status IN ('active', 'paused', 'converted', 'dead')),

    -- When the 14-day sequence started for this prospect
    sequence_start_date TEXT,

    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS touchpoints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    prospect_id INTEGER NOT NULL REFERENCES prospects(id),

    channel TEXT NOT NULL
      CHECK (channel IN ('email', 'linkedin', 'call', 'voicemail')),

    action TEXT NOT NULL
      CHECK (action IN (
        'sent', 'opened', 'replied', 'meeting_booked',
        'objection', 'no_answer', 'connected', 'accepted'
      )),

    -- What email number (1-4) or which step in the sequence
    sequence_step TEXT DEFAULT '',

    -- Brief summary of what was sent or what they said
    content_summary TEXT DEFAULT '',

    -- If they raised an objection, which type
    objection_type TEXT DEFAULT ''
      CHECK (objection_type IN (
        '', 'bad_timing', 'not_interested', 'no_budget',
        'have_solution', 'send_email', 'wrong_person'
      )),

    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- Indexes for the queries we'll run most
  CREATE INDEX IF NOT EXISTS idx_prospects_campaign
    ON prospects(campaign_id);
  CREATE INDEX IF NOT EXISTS idx_prospects_status
    ON prospects(status);
  CREATE INDEX IF NOT EXISTS idx_touchpoints_prospect
    ON touchpoints(prospect_id);
  CREATE INDEX IF NOT EXISTS idx_touchpoints_channel
    ON touchpoints(channel);
`;
