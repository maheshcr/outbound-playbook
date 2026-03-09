/**
 * Touchpoint tracking + the "what do I do today?" brain.
 *
 * log_touchpoint: Record what happened.
 * get_today_actions: The killer tool — tells you exactly what to do right now.
 */

import type { CampaignStore } from '../db/store.js';
import { computeAllActions, type ProspectState } from '../playbook/sequence.js';
import { formatObjectionAdvice } from '../playbook/objections.js';

type ToolResult = { content: Array<{ type: 'text'; text: string }> };

function json(data: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

export async function logTouchpoint(
  args: {
    prospect_id: number;
    channel: string;
    action: string;
    sequence_step?: string;
    content_summary?: string;
    objection_type?: string;
    notes?: string;
  },
  store: CampaignStore,
): Promise<ToolResult> {
  const prospect = await store.getProspect(args.prospect_id);
  if (!prospect) {
    return json({ success: false, error: `Prospect ${args.prospect_id} not found.` });
  }

  const id = await store.logTouchpoint(args);

  // Auto-update prospect status on key events
  if (args.action === 'meeting_booked') {
    await store.updateProspect(args.prospect_id, { status: 'converted' });
  }

  // Build response with coaching
  const response: Record<string, unknown> = {
    success: true,
    touchpoint_id: id,
    prospect: `${prospect.contact_name} at ${prospect.company}`,
    logged: `${args.channel} → ${args.action}`,
  };

  // If they raised an objection, include coaching
  if (args.objection_type) {
    response.objection_coaching = formatObjectionAdvice(args.objection_type);
  }

  // If meeting was booked, celebrate
  if (args.action === 'meeting_booked') {
    response.message = `Meeting booked with ${prospect.contact_name}! Prospect marked as converted.`;
  }

  // If they replied, flag it
  if (args.action === 'replied') {
    response.message = `${prospect.contact_name} replied! Review the response and decide next steps.`;
    response.tip = 'Replies are gold at -1→0. Even a "not interested" teaches you something about your thesis.';
  }

  return json(response);
}

export async function getTodayActions(
  args: { campaign_id: number },
  store: CampaignStore,
): Promise<ToolResult> {
  const campaign = await store.getCampaign(args.campaign_id);
  if (!campaign) {
    return json({ success: false, error: `Campaign ${args.campaign_id} not found.` });
  }

  const data = await store.getActiveProspectsWithTouchpoints(args.campaign_id);

  // Map to ProspectState format
  const states: ProspectState[] = data.map(({ prospect, touchpoints }) => ({
    prospect_id: prospect.id as number,
    company: prospect.company as string,
    contact_name: prospect.contact_name as string,
    contact_title: prospect.contact_title as string,
    tier: prospect.tier as number,
    status: prospect.status as string,
    sequence_start_date: prospect.sequence_start_date as string,
    touchpoints: touchpoints.map(t => ({
      channel: t.channel as string,
      action: t.action as string,
      sequence_step: t.sequence_step as string,
      created_at: t.created_at as string,
    })),
  }));

  const actions = computeAllActions(states);

  if (actions.length === 0) {
    return json({
      campaign: campaign.name,
      actions: [],
      message: 'No actions pending. Either all prospects have been contacted or sequences are complete.',
      suggestions: [
        'Check if any prospects need status updates (replied, converted, dead)',
        'Consider adding new prospects if your list is thin',
        'Review campaign_dashboard for overall stats',
      ],
    });
  }

  // Group by priority
  const high = actions.filter(a => a.priority === 'high');
  const medium = actions.filter(a => a.priority === 'medium');
  const low = actions.filter(a => a.priority === 'low');

  return json({
    campaign: campaign.name,
    date: new Date().toISOString().split('T')[0],
    summary: {
      total_actions: actions.length,
      high_priority: high.length,
      medium_priority: medium.length,
      low_priority: low.length,
    },
    actions,
    coaching: high.length > 0
      ? 'Start with the high-priority actions — especially calls. Email finds who\'s interested. Calls convert them.'
      : 'Mostly email work today. Remember: 4 lines, OPPS framework, prospect is the hero.',
  });
}
