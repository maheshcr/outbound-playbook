/**
 * Content drafting tools — generate personalized outreach
 * using the playbook's frameworks.
 *
 * These tools don't write the content themselves — they build
 * rich prompts that Claude uses to generate the actual text.
 * The frameworks, templates, and prospect context are all
 * packaged into the response so Claude can do its thing.
 */

import type { CampaignStore } from '../db/store.js';
import {
  buildEmailPrompt,
  buildLinkedInDMPrompt,
  buildCallScriptPrompt,
  buildVoicemailPrompt,
  getFramework,
  type ProspectContext,
} from '../playbook/frameworks.js';
import { formatObjectionAdvice } from '../playbook/objections.js';

type ToolResult = { content: Array<{ type: 'text'; text: string }> };

function json(data: unknown): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

function text(t: string): ToolResult {
  return { content: [{ type: 'text', text: t }] };
}

async function buildContext(
  prospectId: number,
  store: CampaignStore,
): Promise<{ ctx: ProspectContext; error?: string }> {
  const prospect = await store.getProspect(prospectId);
  if (!prospect) {
    return { ctx: {} as ProspectContext, error: `Prospect ${prospectId} not found.` };
  }

  const campaign = await store.getCampaign(prospect.campaign_id as number);
  if (!campaign) {
    return { ctx: {} as ProspectContext, error: `Campaign not found for prospect.` };
  }

  return {
    ctx: {
      contact_name: prospect.contact_name as string,
      contact_title: prospect.contact_title as string,
      company: prospect.company as string,
      observation: prospect.observation as string,
      pain_language: prospect.pain_language as string,
      product_name: campaign.product_name as string,
      product_description: campaign.product_description as string,
      vertical: campaign.vertical as string,
      signal_type: prospect.signal_type as string,
    },
  };
}

export async function draftOutreach(
  args: {
    prospect_id: number;
    channels?: string[];
    email_number?: number;
  },
  store: CampaignStore,
): Promise<ToolResult> {
  const { ctx, error } = await buildContext(args.prospect_id, store);
  if (error) return json({ success: false, error });

  const channels = args.channels ?? ['email', 'linkedin', 'call', 'voicemail'];
  const emailNum = args.email_number ?? 1;

  const drafts: Record<string, string> = {};

  if (channels.includes('email')) {
    drafts.email = buildEmailPrompt(ctx, emailNum);
  }
  if (channels.includes('linkedin')) {
    drafts.linkedin_dm = buildLinkedInDMPrompt(ctx);
  }
  if (channels.includes('call')) {
    drafts.cold_call_script = buildCallScriptPrompt(ctx);
  }
  if (channels.includes('voicemail')) {
    drafts.voicemail = buildVoicemailPrompt(ctx);
  }

  return text(`
# Outreach Drafts for ${ctx.contact_name} at ${ctx.company}

**Signal:** ${ctx.signal_type}
**Observation:** ${ctx.observation}
**Pain Language:** ${ctx.pain_language}

---

Please generate personalized outreach content for each channel below. Use the frameworks and prospect context provided.

${Object.entries(drafts).map(([channel, prompt]) => `
## ${channel.toUpperCase()}

${prompt}
`).join('\n---\n')}

---

**Remember:** One observation powers everything. The prospect is the hero, not the product. Keep emails to 4-6 lines. Keep LinkedIn DMs to 3-4 lines. Keep voicemails under 25 seconds.
`);
}

export async function getFrameworkTool(
  args: { framework: string },
): Promise<ToolResult> {
  const result = getFramework(args.framework);
  return text(result);
}

export async function handleObjection(
  args: { objection_type: string },
): Promise<ToolResult> {
  const advice = formatObjectionAdvice(args.objection_type);
  return text(advice);
}
