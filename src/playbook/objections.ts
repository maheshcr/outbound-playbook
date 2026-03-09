/**
 * Objection handling — the 2-step framework from the playbook.
 *
 * Step 1: Ask a follow-up question (under 15 words)
 * Step 2: Empathy + Reframe + Ask again
 *
 * The first objection is almost never the real one.
 */

export interface ObjectionResponse {
  objection: string;
  follow_up_question: string;
  reframe: string;
  close: string;
}

export const OBJECTION_RESPONSES: Record<string, ObjectionResponse> = {
  bad_timing: {
    objection: 'Bad timing, call back in 3 months',
    follow_up_question: 'What makes the timing so bad right now?',
    reframe: 'Other [title]s find it helpful to see a quick demo during planning so they know if it\'s worth budgeting for.',
    close: 'Would you be against finding 30 minutes, say tomorrow or Friday?',
  },
  not_interested: {
    objection: 'Not interested',
    follow_up_question: 'Appreciate that. For my learning, any reason why?',
    reframe: 'Use their answer to pivot. Often they have a competitor or just don\'t understand what you do.',
    close: 'Would you be against finding 30 minutes, say tomorrow or Friday?',
  },
  no_budget: {
    objection: 'No budget',
    follow_up_question: 'Is [month] when you typically budget?',
    reframe: 'No buying expectations — just worth 20 min to see if it\'s even worth discussing when budget opens.',
    close: 'Would you be against finding 30 minutes, say tomorrow or Friday?',
  },
  have_solution: {
    objection: 'Already have a solution',
    follow_up_question: 'Oh great! Mind sharing who?',
    reframe: 'Many [title]s actually use [competitor] alongside us. The two solve different problems.',
    close: 'Would you be against finding 30 minutes, say tomorrow or Friday?',
  },
  send_email: {
    objection: 'Send me an email',
    follow_up_question: 'I\'d love to! What would be most compelling to include?',
    reframe: 'Let me do one better — let\'s find 20 min live. I\'ll send case studies in 30 min too.',
    close: 'Would you be against finding 30 minutes, say tomorrow or Friday?',
  },
  wrong_person: {
    objection: 'Wrong person',
    follow_up_question: 'Sorry — was under impression you handle [area]. Do you?',
    reframe: '[Their title]s are actually who leverage us to help [benefit].',
    close: 'Would you be against finding 30 minutes, say tomorrow or Friday?',
  },
};

export function getObjectionResponse(objectionType: string): ObjectionResponse | string {
  const response = OBJECTION_RESPONSES[objectionType];
  if (!response) {
    const available = Object.keys(OBJECTION_RESPONSES).join(', ');
    return `Unknown objection type: "${objectionType}". Available: ${available}`;
  }
  return response;
}

export function formatObjectionAdvice(objectionType: string): string {
  const response = getObjectionResponse(objectionType);
  if (typeof response === 'string') return response;

  return `
## Handling: "${response.objection}"

**The key:** Don't handle the objection. Understand it first. The first objection is almost never the real one.

### Step 1 — Ask a follow-up question (under 15 words):
> "${response.follow_up_question}"

### Step 2 — Empathy + Reframe:
> ${response.reframe}

### Then close with:
> "${response.close}"

**Always offer two specific days.** Psychology: they think about which day works, not whether to say yes.

**Then go silent. Do not speak. Wait.**
`;
}
