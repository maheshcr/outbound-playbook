/**
 * Campaign management tools — create, list, and view campaign stats.
 */

import type { CampaignStore } from '../db/store.js';

type ToolResult = { content: Array<{ type: 'text'; text: string }> };

function json(data: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

export async function createCampaign(
  args: {
    name: string;
    thesis: string;
    vertical: string;
    product_name?: string;
    product_description?: string;
  },
  store: CampaignStore,
): Promise<ToolResult> {
  const id = await store.createCampaign(args);
  return json({
    success: true,
    campaign_id: id,
    message: `Campaign "${args.name}" created. Now add prospects with add_prospect.`,
    next_steps: [
      'Add 30 target companies with add_prospect',
      'For each, include: company, contact, signal, observation, and tier',
      'Tier 1 (top 10) = email + LinkedIn + calls. Tier 2 (next 20) = email only.',
    ],
  });
}

export async function listCampaigns(store: CampaignStore): Promise<ToolResult> {
  const campaigns = await store.listCampaigns();
  if (campaigns.length === 0) {
    return json({
      campaigns: [],
      message: 'No campaigns yet. Create one with create_campaign.',
    });
  }
  return json({ campaigns });
}

export async function campaignDashboard(
  args: { campaign_id: number },
  store: CampaignStore,
): Promise<ToolResult> {
  const campaign = await store.getCampaign(args.campaign_id);
  if (!campaign) {
    return json({ success: false, error: `Campaign ${args.campaign_id} not found.` });
  }

  const stats = await store.getCampaignStats(args.campaign_id);

  return json({
    campaign,
    stats,
    playbook_reminder: 'Email didn\'t close deals. Calls did. Email found who was interested. Calls converted them.',
  });
}
