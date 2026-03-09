#!/usr/bin/env node

/**
 * Outbound Playbook MCP Server
 *
 * Turns the -1→0 outbound playbook into an AI-powered campaign
 * co-pilot. Manages 30-company campaigns, tracks multi-channel
 * sequences, drafts personalized outreach, and tells you exactly
 * what to do today.
 *
 * Based on Prem Kumar's outbound playbook (Revmaze / SaaSBoomi).
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { loadConfig } from './config/loader.js';
import { CampaignStore } from './db/store.js';
import { createCampaign, listCampaigns, campaignDashboard } from './tools/campaigns.js';
import { addProspect, listProspects, updateProspect } from './tools/prospects.js';
import { logTouchpoint, getTodayActions } from './tools/touchpoints.js';
import { draftOutreach, getFrameworkTool, handleObjection } from './tools/content.js';

const server = new Server(
  { name: 'outbound-playbook', version: '0.1.0' },
  { capabilities: { tools: {} } },
);

let store: CampaignStore;

// ─── Tool Definitions ─────────────────────────────────────

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    // Campaign Management
    {
      name: 'create_campaign',
      description: 'Start a new outbound campaign. Define your thesis ("I believe companies with [signal] in [segment] have [problem]"), vertical, and product. This is your foundation — everything else builds on it.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          name: { type: 'string', description: 'Campaign name (e.g., "Q1 Compliance Push")' },
          thesis: { type: 'string', description: 'Your thesis statement: "I believe companies with [signal] in [segment] have [problem] right now."' },
          vertical: { type: 'string', description: 'Target vertical (e.g., "compliance/regtech", "ecommerce/loyalty", "CLM/legal", "wealth management", "FP&A/finance")' },
          product_name: { type: 'string', description: 'Your product name' },
          product_description: { type: 'string', description: 'One-line product description (what it does, not how it works)' },
        },
        required: ['name', 'thesis', 'vertical'],
      },
    },
    {
      name: 'list_campaigns',
      description: 'See all your outbound campaigns with prospect counts and conversion stats.',
      inputSchema: { type: 'object' as const, properties: {} },
    },
    {
      name: 'campaign_dashboard',
      description: 'Full dashboard for a campaign — prospect breakdown, touchpoint stats, conversion funnel. The big picture.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          campaign_id: { type: 'number', description: 'Campaign ID' },
        },
        required: ['campaign_id'],
      },
    },

    // Prospect Management
    {
      name: 'add_prospect',
      description: 'Add a company + contact to your campaign. Include the signal that triggered outreach, your observation (this powers ALL messaging), and their tier. Tier 1 (top 10) = email + LinkedIn + calls. Tier 2 (next 20) = email only.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          campaign_id: { type: 'number', description: 'Campaign ID' },
          company: { type: 'string', description: 'Company name' },
          contact_name: { type: 'string', description: 'Contact full name' },
          contact_title: { type: 'string', description: 'Their title (e.g., "VP of Compliance")' },
          contact_email: { type: 'string', description: 'Email address' },
          linkedin_url: { type: 'string', description: 'LinkedIn profile URL' },
          signal_type: {
            type: 'string',
            description: 'What triggered outreach',
            enum: ['new_hire', 'funding', 'competitor_switch', 'new_leadership', 'platform_migration', 'new_product', 'competitor_unhappy', 'conversation_pattern', 'manual'],
          },
          observation: { type: 'string', description: 'Your researched observation — the specific thing you noticed about this company/person. This ONE observation powers your email, LinkedIn DM, call script, and voicemail.' },
          pain_language: { type: 'string', description: 'Pain points in the BUYER\'S own words (from G2 reviews, conversations, etc.)' },
          tier: { type: 'number', description: 'Tier 1 (top 10, all channels) or Tier 2 (next 20, email only). Default: 2', enum: [1, 2] },
          notes: { type: 'string', description: 'Additional notes' },
        },
        required: ['campaign_id', 'company', 'contact_name', 'observation'],
      },
    },
    {
      name: 'list_prospects',
      description: 'See all prospects in a campaign with their current sequence day, tier, status, and touchpoint counts.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          campaign_id: { type: 'number', description: 'Campaign ID' },
          status: { type: 'string', description: 'Filter by status', enum: ['active', 'paused', 'converted', 'dead'] },
        },
        required: ['campaign_id'],
      },
    },
    {
      name: 'update_prospect',
      description: 'Update a prospect\'s details — change tier, status, observation, notes, etc.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          prospect_id: { type: 'number', description: 'Prospect ID' },
          tier: { type: 'number', description: 'New tier (1 or 2)', enum: [1, 2] },
          status: { type: 'string', description: 'New status', enum: ['active', 'paused', 'converted', 'dead'] },
          observation: { type: 'string', description: 'Updated observation' },
          pain_language: { type: 'string', description: 'Updated pain language' },
          notes: { type: 'string', description: 'Updated notes' },
          contact_email: { type: 'string', description: 'Updated email' },
          linkedin_url: { type: 'string', description: 'Updated LinkedIn URL' },
        },
        required: ['prospect_id'],
      },
    },

    // Touchpoints + Sequence
    {
      name: 'log_touchpoint',
      description: 'Record what happened with a prospect — sent an email, made a call, they replied, meeting booked, they objected. If they raised an objection, include the type and get coaching on the 2-step response framework.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          prospect_id: { type: 'number', description: 'Prospect ID' },
          channel: { type: 'string', description: 'Channel used', enum: ['email', 'linkedin', 'call', 'voicemail'] },
          action: { type: 'string', description: 'What happened', enum: ['sent', 'opened', 'replied', 'meeting_booked', 'objection', 'no_answer', 'connected', 'accepted'] },
          sequence_step: { type: 'string', description: 'Which step (e.g., "email_1", "email_2", "dm_1", "call_1")' },
          content_summary: { type: 'string', description: 'Brief summary of what was sent or what they said' },
          objection_type: { type: 'string', description: 'If they objected, which type', enum: ['bad_timing', 'not_interested', 'no_budget', 'have_solution', 'send_email', 'wrong_person'] },
          notes: { type: 'string', description: 'Additional notes' },
        },
        required: ['prospect_id', 'channel', 'action'],
      },
    },
    {
      name: 'get_today_actions',
      description: 'THE KILLER TOOL. Based on the 14-day multi-channel sequence and each prospect\'s engagement signals, tells you exactly what to do right now. Prioritized by urgency — hot signals first (someone opened your email twice = call them NOW).',
      inputSchema: {
        type: 'object' as const,
        properties: {
          campaign_id: { type: 'number', description: 'Campaign ID' },
        },
        required: ['campaign_id'],
      },
    },

    // Content Drafting
    {
      name: 'draft_outreach',
      description: 'Generate personalized outreach for a prospect across all channels — OPPS email, LinkedIn DM sequence, cold call script, and voicemail. All from the same observation. You do the research once; this tool powers everything.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          prospect_id: { type: 'number', description: 'Prospect ID' },
          channels: {
            type: 'array',
            items: { type: 'string', enum: ['email', 'linkedin', 'call', 'voicemail'] },
            description: 'Which channels to draft for. Default: all four.',
          },
          email_number: { type: 'number', description: 'Which email in the sequence (1-4). Default: 1. Email 4 = breakup email.', enum: [1, 2, 3, 4] },
        },
        required: ['prospect_id'],
      },
    },
    {
      name: 'get_framework',
      description: 'Retrieve a specific playbook framework — OPPS email template, LinkedIn DM flow, cold call 6-step structure, or voicemail script. Useful for learning or reference.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          framework: { type: 'string', description: 'Which framework', enum: ['opps', 'linkedin', 'call', 'voicemail'] },
        },
        required: ['framework'],
      },
    },
    {
      name: 'handle_objection',
      description: 'Get coaching on how to handle a specific objection using the 2-step framework: (1) Ask a follow-up question, (2) Empathy + Reframe + Ask again. The first objection is almost never the real one.',
      inputSchema: {
        type: 'object' as const,
        properties: {
          objection_type: {
            type: 'string',
            description: 'The objection they raised',
            enum: ['bad_timing', 'not_interested', 'no_budget', 'have_solution', 'send_email', 'wrong_person'],
          },
        },
        required: ['objection_type'],
      },
    },
  ],
}));

// ─── Tool Execution ───────────────────────────────────────

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    // Campaign
    case 'create_campaign':
      return createCampaign(args as Parameters<typeof createCampaign>[0], store);
    case 'list_campaigns':
      return listCampaigns(store);
    case 'campaign_dashboard':
      return campaignDashboard(args as Parameters<typeof campaignDashboard>[0], store);

    // Prospects
    case 'add_prospect':
      return addProspect(args as Parameters<typeof addProspect>[0], store);
    case 'list_prospects':
      return listProspects(args as Parameters<typeof listProspects>[0], store);
    case 'update_prospect':
      return updateProspect(args as Parameters<typeof updateProspect>[0], store);

    // Touchpoints + Sequence
    case 'log_touchpoint':
      return logTouchpoint(args as Parameters<typeof logTouchpoint>[0], store);
    case 'get_today_actions':
      return getTodayActions(args as Parameters<typeof getTodayActions>[0], store);

    // Content
    case 'draft_outreach':
      return draftOutreach(args as Parameters<typeof draftOutreach>[0], store);
    case 'get_framework':
      return getFrameworkTool(args as Parameters<typeof getFrameworkTool>[0]);
    case 'handle_objection':
      return handleObjection(args as Parameters<typeof handleObjection>[0]);

    default:
      return {
        content: [{ type: 'text' as const, text: JSON.stringify({ error: `Unknown tool: ${name}` }) }],
      };
  }
});

// ─── Startup ──────────────────────────────────────────────

async function main() {
  const config = loadConfig();
  store = new CampaignStore(config.database.path);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('Outbound Playbook MCP server running');
  console.error(`Database: ${config.database.path}`);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
