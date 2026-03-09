/**
 * The playbook's core frameworks — OPPS email, LinkedIn DM flow,
 * cold call 6-step, and voicemail script.
 *
 * These are the exact templates from Prem Kumar's outbound playbook.
 * Claude uses these to draft personalized outreach for each prospect.
 */

export interface ProspectContext {
  contact_name: string;
  contact_title: string;
  company: string;
  observation: string;
  pain_language: string;
  product_name: string;
  product_description: string;
  vertical: string;
  signal_type: string;
}

// ─── OPPS Email Framework ─────────────────────────────────

export const OPPS_FRAMEWORK = `
## The OPPS Email Framework

Every cold email follows this 4-line structure:

- **O — Observation** (Why this company, why now)
- **P — Problem** (In their language, not yours)
- **P.S. — Personal touch** (Proves you're human, not a bot)
- **S — Simple CTA** (Not 45 minutes — just a question)

### Rules:
- Subject line: 2-4 words, lowercase. Reference the signal.
- First 10 words determine if it gets read or deleted.
- The prospect is the HERO, not your product.
- Never start with "we" or "our."
- Use "[Title]s share that..." not "[Product] helps you by..."
- P.S. should be max 20 words, from LinkedIn research.
- CTA is a soft question: "Worth a conversation?" / "Ever come across us before?"

### Template:
\`\`\`
Subject: [2-4 words, lowercase, reference signal]

Hi [first name],

[Observation — what you noticed about their company/role].
[Title]s share that [problem in their language].
[Department] leaders use [product] to [benefit].
[Soft CTA question]?

Cheers,
[Your name]

P.S. [personal observation from LinkedIn]
\`\`\`
`;

export function buildEmailPrompt(ctx: ProspectContext, emailNumber: number): string {
  const angleGuidance = emailNumber === 1
    ? 'This is the first email. Lead with the primary signal/observation.'
    : emailNumber === 2
    ? 'This is email 2 (Day 5). The first email got no opens. Try a DIFFERENT pain angle — a different aspect of the problem.'
    : emailNumber === 3
    ? 'This is email 3 (Day 7). Signal-based — reference something new and specific about their company.'
    : 'This is email 4 (Day 14) — the BREAKUP email. Keep it very short: "Seems like timing isn\'t right. No hard feelings. If things change, I\'m here." This one gets the most replies.';

  return `
Draft a cold email using the OPPS framework for this prospect.

${OPPS_FRAMEWORK}

### Prospect Details:
- **Contact**: ${ctx.contact_name}, ${ctx.contact_title} at ${ctx.company}
- **Signal**: ${ctx.signal_type}
- **Observation**: ${ctx.observation}
- **Pain language** (in buyer's words): ${ctx.pain_language}
- **Product**: ${ctx.product_name} — ${ctx.product_description}
- **Vertical**: ${ctx.vertical}

### Email Guidance:
${angleGuidance}

Write the complete email now. Subject line first, then the body. Keep it to 4-6 lines max.
`;
}

// ─── LinkedIn DM Framework ────────────────────────────────

export const LINKEDIN_DM_FRAMEWORK = `
## LinkedIn DM Playbook

LinkedIn is a door-opener, not a closer. The goal is to start a conversation, not pitch.

### Rules:
- Send connection request with NO note (blank = higher acceptance)
- Wait a few hours after they accept before messaging
- No pitch on first message — lead with observation + question
- Keep it casual, like texting. No salutations. No signatures.
- Max 3-4 lines per message
- Reference your email later in the conversation

### 4-Message Flow:

**Message 1 — After they accept (observation + question)**
Open with what you noticed about their business. Ask a genuine question.

**Message 2 — Continue conversation**
Ask a follow-up based on their response. Build rapport.

**Message 3 — Bridge to email**
"I actually sent you a (very personalized, don't worry) email last week. Did you happen to see it? From [name] at [company], titled '[subject]'."

**Message 4 — Ask for time**
"From the research I've done, seems like there's a real fit. Would you be open to a short intro call next week? No expectations."
`;

export function buildLinkedInDMPrompt(ctx: ProspectContext): string {
  return `
Draft a LinkedIn DM sequence (4 messages) for this prospect.

${LINKEDIN_DM_FRAMEWORK}

### Prospect Details:
- **Contact**: ${ctx.contact_name}, ${ctx.contact_title} at ${ctx.company}
- **Observation**: ${ctx.observation}
- **Product**: ${ctx.product_name}
- **Vertical**: ${ctx.vertical}

Write all 4 messages. Keep each to 3-4 lines max. Make Message 1 genuinely curious about their business.
`;
}

// ─── Cold Call 6-Step Framework ───────────────────────────

export const COLD_CALL_FRAMEWORK = `
## Cold Call — 6-Step Framework

Goal: Not to sell the deal. It's to sell interest in a 15-minute conversation.
Math: 40 dials → 2-3 conversations → 1 meeting.

### Step 1: Open + Familiarity
Name the space you work in. Check if they've heard of you.
"Hey [name], we work with a few [industry] teams across the US. This is [your name] from [company]. Does that name sound familiar?"
- If no: "That's on me." Then give your one-line positioning.
- If yes: "Oh great — what have you heard?"

### Step 2: Context Bridge
Reference prior emails. Ask for permission naturally.
"I'd sent a couple of emails earlier and inboxes get messy, so I thought I'd check in quickly. Is now an okay time?"
- If no: "No problem. I'll take under a minute to explain why I called, so I don't keep bugging you if this isn't useful."

### Step 3: Problem Stack
Stack 3-4 SPECIFIC pain points. Not one generic line. This is where most calls fail.
Structure: "A lot of [title]s struggle with the same pattern:"
- Pain 1 — the data/operational pain
- Pain 2 — the output pain
- Pain 3 — the fragility pain
- Pain 4 — the identity pain
End with a summary naming the gap between where they are and where they want to be.

### Step 4: Solution Bridge
One line on what you are. One line on what you do operationally. One line on the shift. Under 30 seconds.

### Step 5: Discovery Question
"Before I drop, how are you handling [specific workflow] today? Is it still mostly [common manual approach], or have you found a way to [ideal state]?"

### Step 6: Soft Close
"Do you have 15 or 20 minutes later this week or early next to walk through it?"
Then go SILENT. Do not speak. Wait.
`;

export function buildCallScriptPrompt(ctx: ProspectContext): string {
  return `
Draft a cold call script using the 6-step framework for this prospect.

${COLD_CALL_FRAMEWORK}

### Prospect Details:
- **Contact**: ${ctx.contact_name}, ${ctx.contact_title} at ${ctx.company}
- **Signal**: ${ctx.signal_type}
- **Observation**: ${ctx.observation}
- **Pain language**: ${ctx.pain_language}
- **Product**: ${ctx.product_name} — ${ctx.product_description}
- **Vertical**: ${ctx.vertical}

Write the full call script as a dialogue. Include both sides (You / Prospect). Use the pain language provided. Stack 4 specific pain points.
`;
}

// ─── Voicemail Framework ──────────────────────────────────

export const VOICEMAIL_FRAMEWORK = `
## Voicemail Script

You leave a voicemail to drive them to your email. Nobody calls back — that's not the point. The voicemail puts a human voice behind the sender name.

### Template:
"Hey [name] — saw the recent [observation] and had a few ideas I wanted to share.
Sent you an email on [date] at [time]. It's titled [subject line] from [your name] at [company].
No need to call back — but promise it'll be worth 30 seconds to read it.
Have a great [day of the week]!"

### Rules:
- Lead with your observation (same one from the email)
- Give exact date, time, and subject line so they can find it
- "No need to call back" removes pressure
- Keep it under 25 seconds
- Leave one EVERY single time
`;

export function buildVoicemailPrompt(ctx: ProspectContext): string {
  return `
Draft a voicemail script for this prospect.

${VOICEMAIL_FRAMEWORK}

### Prospect Details:
- **Contact**: ${ctx.contact_name} at ${ctx.company}
- **Observation**: ${ctx.observation}
- **Product**: ${ctx.product_name}

Write the voicemail. Keep it under 25 seconds when spoken aloud. Today is ${new Date().toLocaleDateString('en-US', { weekday: 'long' })}.
`;
}

// ─── Get Framework by Name ────────────────────────────────

export function getFramework(name: string): string {
  const frameworks: Record<string, string> = {
    opps: OPPS_FRAMEWORK,
    email: OPPS_FRAMEWORK,
    linkedin: LINKEDIN_DM_FRAMEWORK,
    dm: LINKEDIN_DM_FRAMEWORK,
    call: COLD_CALL_FRAMEWORK,
    cold_call: COLD_CALL_FRAMEWORK,
    voicemail: VOICEMAIL_FRAMEWORK,
  };

  const key = name.toLowerCase().replace(/[- ]/g, '_');
  return frameworks[key] ?? `Unknown framework: "${name}". Available: opps, linkedin, call, voicemail`;
}
