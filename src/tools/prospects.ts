/**
 * Prospect management tools — add, list, update prospects.
 */

import type { CampaignStore } from '../db/store.js';

type ToolResult = { content: Array<{ type: 'text'; text: string }> };

function json(data: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

export async function addProspect(
  args: {
    campaign_id: number;
    company: string;
    contact_name: string;
    contact_title?: string;
    contact_email?: string;
    linkedin_url?: string;
    signal_type?: string;
    observation: string;
    pain_language?: string;
    tier?: number;
    notes?: string;
  },
  store: CampaignStore,
): Promise<ToolResult> {
  // Validate campaign exists
  const campaign = await store.getCampaign(args.campaign_id);
  if (!campaign) {
    return json({ success: false, error: `Campaign ${args.campaign_id} not found.` });
  }

  const id = await store.addProspect(args);

  const tierNote = (args.tier ?? 2) === 1
    ? 'Tier 1 — will get email + LinkedIn + cold calls.'
    : 'Tier 2 — email only. Will escalate to call if they engage.';

  return json({
    success: true,
    prospect_id: id,
    company: args.company,
    contact_name: args.contact_name,
    tier: args.tier ?? 2,
    tier_note: tierNote,
    message: `Added ${args.contact_name} at ${args.company}. Sequence starts today.`,
    next_step: 'Use get_today_actions to see what to do next, or draft_outreach to prepare messaging.',
  });
}

export async function listProspects(
  args: { campaign_id: number; status?: string },
  store: CampaignStore,
): Promise<ToolResult> {
  const prospects = await store.listProspects(args.campaign_id, args.status);
  if (prospects.length === 0) {
    return json({
      prospects: [],
      message: args.status
        ? `No ${args.status} prospects in this campaign.`
        : 'No prospects yet. Add them with add_prospect.',
    });
  }

  // Add sequence day info
  const enriched = prospects.map(p => {
    let sequenceDay = 0;
    if (p.sequence_start_date) {
      const start = new Date(p.sequence_start_date as string);
      const now = new Date();
      start.setHours(0, 0, 0, 0);
      now.setHours(0, 0, 0, 0);
      sequenceDay = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }
    return {
      ...p,
      sequence_day: sequenceDay,
    };
  });

  return json({
    campaign_id: args.campaign_id,
    total: enriched.length,
    prospects: enriched,
  });
}

export async function updateProspect(
  args: { prospect_id: number } & Record<string, unknown>,
  store: CampaignStore,
): Promise<ToolResult> {
  const prospect = await store.getProspect(args.prospect_id);
  if (!prospect) {
    return json({ success: false, error: `Prospect ${args.prospect_id} not found.` });
  }

  const { prospect_id, ...updates } = args;
  await store.updateProspect(prospect_id, updates);

  return json({
    success: true,
    prospect_id,
    updated_fields: Object.keys(updates),
    message: `Updated prospect ${prospect.contact_name} at ${prospect.company}.`,
  });
}
