/**
 * 14-Day Multi-Channel Sequence Logic
 *
 * This is the brain of the outbound playbook. Given a prospect's
 * current state (tier, touchpoints, sequence day), it tells you
 * exactly what to do next.
 *
 * The sequence from the playbook:
 *   Day 1:  Email (OPPS) + LinkedIn connect (no note)
 *   Day 3:  If LI accepted → DM. If not → skip.
 *   Day 5:  If email opened 2x → Call. If no opens → Email 2 (different angle).
 *   Day 7:  Email 3 — signal-based.
 *   Day 10: Call anyone who engaged. Voicemail if no answer.
 *   Day 14: Email 4 — breakup. Gets the most replies.
 *
 * Tier 1 (top 10): All channels.
 * Tier 2 (next 20): Email only. Route engagers to call.
 */

export interface ProspectState {
  prospect_id: number;
  company: string;
  contact_name: string;
  contact_title: string;
  tier: number;
  status: string;
  sequence_start_date: string;
  touchpoints: Array<{
    channel: string;
    action: string;
    sequence_step: string;
    created_at: string;
  }>;
}

export interface Action {
  prospect_id: number;
  company: string;
  contact_name: string;
  priority: 'high' | 'medium' | 'low';
  channel: string;
  action_description: string;
  reason: string;
  sequence_day: number;
  email_number?: number;
}

export function getSequenceDay(startDate: string): number {
  const start = new Date(startDate);
  const now = new Date();
  // Reset hours to compare dates only
  start.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  const diffMs = now.getTime() - start.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return diffDays + 1; // Day 1 = start date
}

function hasAction(touchpoints: ProspectState['touchpoints'], channel: string, action: string): boolean {
  return touchpoints.some(t => t.channel === channel && t.action === action);
}

function countActions(touchpoints: ProspectState['touchpoints'], channel: string, action: string): number {
  return touchpoints.filter(t => t.channel === channel && t.action === action).length;
}

function emailsSent(touchpoints: ProspectState['touchpoints']): number {
  return countActions(touchpoints, 'email', 'sent');
}

function hasReplied(touchpoints: ProspectState['touchpoints']): boolean {
  return touchpoints.some(t => t.action === 'replied');
}

function hasMeeting(touchpoints: ProspectState['touchpoints']): boolean {
  return touchpoints.some(t => t.action === 'meeting_booked');
}

function hasAnyEngagement(touchpoints: ProspectState['touchpoints']): boolean {
  return touchpoints.some(t =>
    t.action === 'replied' || t.action === 'opened' || t.action === 'accepted'
  );
}

export function computeActions(prospect: ProspectState): Action[] {
  const { touchpoints, tier, status } = prospect;

  // Skip inactive prospects
  if (status !== 'active') return [];
  if (!prospect.sequence_start_date) return [];

  // Already got a reply or meeting? No automated actions.
  if (hasReplied(touchpoints) || hasMeeting(touchpoints)) return [];

  const day = getSequenceDay(prospect.sequence_start_date);
  const actions: Action[] = [];

  const base = {
    prospect_id: prospect.prospect_id,
    company: prospect.company,
    contact_name: prospect.contact_name,
  };

  // ─── Day 1+: Email 1 ───────────────────────────────────
  if (day >= 1 && emailsSent(touchpoints) === 0) {
    actions.push({
      ...base,
      priority: 'high',
      channel: 'email',
      action_description: 'Send OPPS Email 1 (primary signal/observation)',
      reason: `Day ${day} — no email sent yet. Start with Email 1.`,
      sequence_day: day,
      email_number: 1,
    });
  }

  // ─── Day 1+: LinkedIn Connect (Tier 1 only) ────────────
  if (tier === 1 && day >= 1 && !hasAction(touchpoints, 'linkedin', 'sent')) {
    actions.push({
      ...base,
      priority: 'medium',
      channel: 'linkedin',
      action_description: 'Send LinkedIn connection request (NO note)',
      reason: 'Tier 1 prospect. Blank request = higher acceptance rate.',
      sequence_day: day,
    });
  }

  // ─── Day 3+: LinkedIn DM (Tier 1, if accepted) ─────────
  if (tier === 1 && day >= 3
    && hasAction(touchpoints, 'linkedin', 'accepted')
    && !hasAction(touchpoints, 'linkedin', 'sent')
    // Check if they sent a DM specifically (not just the connection)
    && !touchpoints.some(t => t.channel === 'linkedin' && t.sequence_step === 'dm_1')
  ) {
    actions.push({
      ...base,
      priority: 'high',
      channel: 'linkedin',
      action_description: 'Send LinkedIn DM (observation + question)',
      reason: 'Day 3+ and they accepted your connection. Time to open the conversation.',
      sequence_day: day,
    });
  }

  // ─── Day 5+: Call or Email 2 ───────────────────────────
  if (day >= 5 && emailsSent(touchpoints) === 1) {
    const openedTwice = countActions(touchpoints, 'email', 'opened') >= 2;

    if (openedTwice && tier === 1) {
      actions.push({
        ...base,
        priority: 'high',
        channel: 'call',
        action_description: 'CALL — they opened Email 1 twice (hot signal)',
        reason: 'Day 5+, email opened 2x = strong interest. Call converts better than another email.',
        sequence_day: day,
      });
    } else {
      actions.push({
        ...base,
        priority: 'medium',
        channel: 'email',
        action_description: 'Send Email 2 (different pain angle)',
        reason: openedTwice
          ? 'Day 5+, email opened but Tier 2 — send Email 2 with different angle.'
          : 'Day 5+, no opens on Email 1 — try a different pain angle.',
        sequence_day: day,
        email_number: 2,
      });
    }
  }

  // ─── Day 7+: Email 3 ──────────────────────────────────
  if (day >= 7 && emailsSent(touchpoints) === 2) {
    actions.push({
      ...base,
      priority: 'medium',
      channel: 'email',
      action_description: 'Send Email 3 (signal-based, reference something specific)',
      reason: 'Day 7+. Time for a fresh signal-based email.',
      sequence_day: day,
      email_number: 3,
    });
  }

  // ─── Day 10+: Call engagers (Tier 1) ───────────────────
  if (tier === 1 && day >= 10 && hasAnyEngagement(touchpoints)
    && !hasAction(touchpoints, 'call', 'sent')
    && countActions(touchpoints, 'email', 'opened') < 2 // Don't double up if we already called at Day 5
  ) {
    actions.push({
      ...base,
      priority: 'high',
      channel: 'call',
      action_description: 'CALL — engaged on some channel',
      reason: 'Day 10+. They engaged somewhere. Call to convert.',
      sequence_day: day,
    });
  }

  // ─── Day 10+: Call Tier 2 if they engaged ──────────────
  if (tier === 2 && day >= 10 && hasAnyEngagement(touchpoints)
    && !hasAction(touchpoints, 'call', 'sent')
  ) {
    actions.push({
      ...base,
      priority: 'high',
      channel: 'call',
      action_description: 'CALL — Tier 2 prospect showed engagement, escalate to call',
      reason: 'Tier 2 but they engaged. Route engagers to call.',
      sequence_day: day,
    });
  }

  // ─── Day 14+: Breakup email ────────────────────────────
  if (day >= 14 && emailsSent(touchpoints) === 3) {
    actions.push({
      ...base,
      priority: 'low',
      channel: 'email',
      action_description: 'Send Email 4 — the BREAKUP email (gets the most replies)',
      reason: 'Day 14. Breakup: "Seems like timing isn\'t right. No hard feelings." This gets the most replies.',
      sequence_day: day,
      email_number: 4,
    });
  }

  // ─── Day 14+: Sequence complete ────────────────────────
  if (day > 14 && emailsSent(touchpoints) >= 4) {
    // No more actions — sequence is done
  }

  return actions;
}

export function computeAllActions(prospects: ProspectState[]): Action[] {
  const allActions: Action[] = [];
  for (const p of prospects) {
    allActions.push(...computeActions(p));
  }

  // Sort: high priority first, then by sequence day
  allActions.sort((a, b) => {
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;
    return a.sequence_day - b.sequence_day;
  });

  return allActions;
}
