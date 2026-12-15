// Generic starter templates. This file is published in a public repository, so it
// must never contain real data: every user-specific value is EMPTY. The only pre-filled
// numbers are generic, editable decision thresholds (e.g. "5 days", "+20%").

import { newDoc, newField } from './engine/model.js';

function f(key, label, type = 'text', extra = {}) {
  return { ...newField(label, key), type, ...extra };
}

export const BLANK_TEMPLATES = [
  {
    id: 'blank',
    name: 'Blank document',
    build: () => newDoc('Untitled document'),
  },
  {
    id: 'record',
    name: 'Data record (fields only)',
    build: () => {
      const d = newDoc('New record');
      d.fields = [f('name', 'Name'), f('reference', 'Reference'), f('notes', 'Notes', 'longtext')];
      d.body = '# {{name | default:"Unnamed record"}}\n\n**Reference:** {{reference}}\n\n{{notes}}\n';
      return d;
    },
  },
];

/**
 * A linked set: Client profile → Engagement letter → Invoice.
 * Returns docs with links already wired, in creation order.
 */
function buildClientKit() {
  const client = newDoc('Client profile');
  client.fields = [
    f('legal_name', 'Legal name'),
    f('short_name', 'Short name'),
    f('contact_name', 'Contact person'),
    f('contact_email', 'Contact email'),
    f('address', 'Address', 'longtext'),
    f('reference', 'Client reference'),
  ];
  client.body = `# Client profile: {{legal_name}}

| Field | Value |
|---|---|
| Legal name | {{legal_name}} |
| Short name | {{short_name | default:"—"}} |
| Contact | {{contact_name}} |
| Email | {{contact_email}} |
| Reference | {{reference}} |

**Address**
{{address}}
`;

  const engagement = newDoc('Engagement letter');
  engagement.links = [{ alias: 'client', docId: client.id }];
  engagement.fields = [
    f('client_name', 'Client name', 'text', { mode: 'linked', source: 'client.legal_name' }),
    f('contact_name', 'Addressed to', 'text', { mode: 'linked', source: 'client.contact_name' }),
    f('provider_name', 'Your business name'),
    f('start_date', 'Start date', 'date'),
    f('scope', 'Scope of work', 'longtext'),
    f('currency', 'Currency code'),
    f('hourly_rate', 'Hourly rate', 'number'),
    f('estimated_hours', 'Estimated hours', 'number'),
    f('estimated_total', 'Estimated total', 'number', { mode: 'formula', formula: 'hourly_rate * estimated_hours' }),
  ];
  engagement.body = `# Engagement letter

{{today | date}}

{{client_name}}
{{client.address}}

Dear {{contact_name}},

This letter confirms that **{{provider_name}}** will provide the services described below to **{{client_name}}**, starting on {{start_date | date}}.

## Scope of work

{{scope}}

## Fees

- Hourly rate: {{hourly_rate | currency:currency}}
- Estimated hours: {{estimated_hours}}
- **Estimated total: {{estimated_total | currency:currency}}**

{{#if client.reference}}Your reference: {{client.reference}}{{/if}}

Sincerely,

{{provider_name}}
`;

  const invoice = newDoc('Invoice');
  invoice.links = [{ alias: 'engagement', docId: engagement.id }];
  invoice.fields = [
    f('invoice_number', 'Invoice number'),
    f('invoice_date', 'Invoice date', 'date'),
    f('due_date', 'Due date', 'date'),
    f('bill_to', 'Bill to', 'text', { mode: 'linked', source: 'engagement.client.legal_name' }),
    f('currency', 'Currency', 'text', { mode: 'linked', source: 'engagement.currency' }),
    f('rate', 'Rate', 'number', { mode: 'linked', source: 'engagement.hourly_rate' }),
    f('hours', 'Hours billed', 'number'),
    f('subtotal', 'Subtotal', 'number', { mode: 'formula', formula: 'rate * hours' }),
    f('tax_rate', 'Tax rate (%)', 'number'),
    f('tax', 'Tax', 'number', { mode: 'formula', formula: 'round(subtotal * tax_rate / 100, 2)' }),
    f('total', 'Total due', 'number', { mode: 'formula', formula: 'subtotal + tax' }),
  ];
  invoice.body = `# Invoice {{invoice_number}}

**From:** {{engagement.provider_name}}
**Bill to:** {{bill_to}}
{{engagement.client.address}}

**Invoice date:** {{invoice_date | date}}
**Due date:** {{due_date | date}}

| Description | Hours | Rate | Amount |
|---|--:|--:|--:|
| Services per engagement letter of {{engagement.start_date | date}} | {{hours}} | {{rate | money}} | {{subtotal | money}} |
| Tax ({{tax_rate}}%) | | | {{tax | money}} |
| **Total due** | | | **{{total | currency:currency}}** |
`;

  return [client, engagement, invoice];
}

// ---------------------------------------------------------------------------
// Product idea evaluation: a gated workflow from "why" to scale-or-kill.
//
//   Idea brief ──► Pressure test ─────────────┐
//        │                                    │
//        ├──────► Validation ──► Traction ────┼──► Go / no-go decision
//        │                                    │
//        └──────► Pricing ────────────────────┘
// ---------------------------------------------------------------------------
function buildIdeaKit() {
  const brief = newDoc('1 · Idea brief');
  brief.fields = [
    f('idea_name', 'Idea name'),
    f('one_liner', 'One-line description'),
    f('why_building', 'Why I am building this (besides money)', 'longtext'),
    f('firsthand_problem', 'Problem I have dealt with firsthand', 'longtext'),
    f('unfair_insight', 'Why I know this pain better than most', 'longtext'),
    f('what_i_want_to_exist', 'What I would want to exist (not what people ask for)', 'longtext'),
    f('weird_version', 'The boldest / weirdest version that excites me', 'longtext'),
    f('outside_inspiration', 'Product from another category to borrow from', 'longtext'),
    f('end_state', 'End-state vision (most extreme version)', 'longtext'),
    f('decision_maker', 'Final decision maker'),
  ];
  brief.body = `# {{idea_name}}

> {{one_liner}}

## Why I am building this
{{why_building}}

{{#unless why_building}}*If money is the only reason, expect to quit when it gets hard. Only shortlist ideas you could work on for years without getting bored.*{{/unless}}

## The problem (firsthand)
{{firsthand_problem}}

**Why I know this pain better than most:** {{unfair_insight}}

## What should exist
{{what_i_want_to_exist}}

**Boldest version:** {{weird_version}}

**Borrowed from outside the industry:** {{outside_inspiration}}

## End state
{{end_state}}

**Final call belongs to:** {{decision_maker}}
`;

  const pressure = newDoc('2 · Pressure test (5–7 days)');
  pressure.links = [{ alias: 'idea', docId: brief.id }];
  pressure.fields = [
    f('idea_name', 'Idea', 'text', { mode: 'linked', source: 'idea.idea_name' }),
    f('start_date', 'Test started', 'date'),
    f('days_tracked', 'Days tracked so far', 'number'),
    f('days_still_excited', 'Days I still thought it was good', 'number'),
    f('min_days', 'Days needed to pass', 'number', { value: '5' }),
    f('five_year_commitment', 'Would I give this 5 years? (1 = yes, 0 = no)', 'number'),
    f('daily_notes', 'Daily notes', 'longtext'),
    f('pressure_pass', 'Passed pressure test', 'number', {
      mode: 'formula', formula: 'and(days_still_excited >= min_days, five_year_commitment == 1)',
    }),
  ];
  pressure.body = `# Pressure test: {{idea_name}}

Started {{start_date | date}}. Tracked {{days_tracked}} days.

| Check | Result |
|---|---|
| Still thought it was good | {{days_still_excited}} of {{days_tracked}} days (need {{min_days}}) |
| Willing to give it 5 years | {{five_year_commitment | yesno:"Yes|No"}} |
| **Verdict** | **{{pressure_pass | yesno:"Build it|Drop it or keep waiting"}}** |

## Daily notes
{{daily_notes}}
`;

  const validation = newDoc('3 · Validation test');
  validation.links = [{ alias: 'idea', docId: brief.id }];
  validation.fields = [
    f('idea_name', 'Idea', 'text', { mode: 'linked', source: 'idea.idea_name' }),
    f('landing_page', 'Landing page / waitlist location'),
    f('form_tool', 'Form or survey tool used'),
    f('daily_ad_budget', 'Daily ad budget', 'number', { value: '50' }),
    f('test_hours', 'Test length (hours)', 'number', { value: '72' }),
    f('visitors', 'Landing page visitors', 'number'),
    f('signups', 'Waitlist signups', 'number'),
    f('form_completions', 'Forms completed by strangers', 'number'),
    f('min_signups', 'Signups needed to pass', 'number'),
    f('ad_spend', 'Total ad spend', 'number', { mode: 'formula', formula: 'round(daily_ad_budget * test_hours / 24, 2)' }),
    f('signup_rate', 'Signup rate (%)', 'number', { mode: 'formula', formula: 'round(signups / visitors * 100, 1)' }),
    f('cost_per_signup', 'Cost per signup', 'number', { mode: 'formula', formula: 'round(ad_spend / signups, 2)' }),
    f('validation_pass', 'Passed validation', 'number', {
      mode: 'formula', formula: 'and(signups >= min_signups, form_completions >= 1)',
    }),
    f('learnings', 'What the data says', 'longtext'),
  ];
  validation.body = `# Validation: {{idea_name}}

Landing page and waitlist at {{landing_page}}, with a form in {{form_tool}}. Paid ads ran at {{daily_ad_budget | money}}/day for {{test_hours}} hours.

| Metric | Value |
|---|--:|
| Visitors | {{visitors}} |
| Waitlist signups | {{signups}} |
| Forms completed | {{form_completions}} |
| Signup rate | {{signup_rate}}% |
| Ad spend | {{ad_spend | money}} |
| Cost per signup | {{cost_per_signup | money}} |

**Verdict:** {{validation_pass | yesno:"Validated: build it within a week and keep ads running|Not validated: if strangers will not fill out the form, rethink the idea"}}

## What the data says
{{learnings}}
`;

  const traction = newDoc('4 · First customers & signals');
  traction.links = [{ alias: 'validation', docId: validation.id }];
  traction.fields = [
    f('idea_name', 'Idea', 'text', { mode: 'linked', source: 'validation.idea.idea_name' }),
    f('outreach_log', 'Outreach (calls, messages, past users, friends)', 'longtext'),
    f('paying_customers', 'Paying customers', 'number'),
    f('retained_3_months', 'Customers still paying after 3 months', 'number'),
    f('pmf_threshold', 'Retained customers that signal PMF', 'number', { value: '100' }),
    f('on_track_threshold', 'Customers that mean "on track"', 'number', { value: '10' }),
    f('kill_retention_pct', 'Kill if 3-month retention is below (%)', 'number'),
    f('time_to_wow', 'Minutes until a new user hits the “wow” moment', 'number'),
    f('onboarding_fix', 'Next onboarding fix', 'longtext'),
    f('retention_pct', '3-month retention (%)', 'number', { mode: 'formula', formula: 'round(retained_3_months / paying_customers * 100, 1)' }),
    f('started', 'Has first customer', 'number', { mode: 'formula', formula: 'paying_customers >= 1' }),
    f('on_track', 'On track', 'number', { mode: 'formula', formula: 'paying_customers >= on_track_threshold' }),
    f('pmf', 'Product-market fit', 'number', { mode: 'formula', formula: 'retained_3_months >= pmf_threshold' }),
    f('kill_signal', 'Kill signal', 'number', { mode: 'formula', formula: 'retention_pct < kill_retention_pct' }),
  ];
  traction.body = `# First customers & signals: {{idea_name}}

Close the first customers yourself. Don't hire this out.

## Outreach
{{outreach_log}}

## Signals
| Signal | Status |
|---|---|
| First paying customer | {{started | yesno:"✔ Started|Not yet"}} |
| {{on_track_threshold}}+ customers | {{on_track | yesno:"✔ On track|Not yet"}} |
| {{pmf_threshold}}+ still paying after 3 months | {{pmf | yesno:"✔ Product-market fit|Not yet"}} |
| 3-month retention | {{retention_pct}}% |
| Kill signal (retention below {{kill_retention_pct}}%) | {{kill_signal | yesno:"⚠ Yes: stop adding features, consider killing it|No"}} |

## Fix the product before scaling
Time to the “wow” moment: {{time_to_wow}} minutes.

**Next onboarding fix:** {{onboarding_fix}}
`;

  const pricing = newDoc('5 · Pricing');
  pricing.links = [{ alias: 'idea', docId: brief.id }];
  pricing.fields = [
    f('idea_name', 'Idea', 'text', { mode: 'linked', source: 'idea.idea_name' }),
    f('currency', 'Currency code (e.g. USD)'),
    f('infra_cost', 'Hosting/infrastructure per customer / month', 'number'),
    f('ai_cost', 'AI/model cost per customer / month', 'number'),
    f('support_cost', 'Support cost per customer / month', 'number'),
    f('other_cost', 'Other cost per customer / month', 'number'),
    f('markup_pct', 'Markup over cost (%)', 'number', { value: '20' }),
    f('oss_ai_cost', 'AI cost with open-source models / month', 'number'),
    f('cost_per_customer', 'Cost per customer / month', 'number', { mode: 'formula', formula: 'infra_cost + ai_cost + support_cost + other_cost' }),
    f('price', 'Suggested monthly price', 'number', { mode: 'formula', formula: 'round(cost_per_customer * (1 + markup_pct / 100), 2)' }),
    f('margin', 'Margin per customer / month', 'number', { mode: 'formula', formula: 'price - cost_per_customer' }),
    f('cost_with_oss', 'Cost per customer with open-source AI', 'number', { mode: 'formula', formula: 'infra_cost + oss_ai_cost + support_cost + other_cost' }),
    f('oss_saving', 'Monthly saving per customer from open-source AI', 'number', { mode: 'formula', formula: 'cost_per_customer - cost_with_oss' }),
    f('free_tier_notes', 'Free tier idea (once costs are down)', 'longtext'),
  ];
  pricing.body = `# Pricing: {{idea_name}}

Price to profit: add up what one customer costs, then add a margin.

| Cost per customer / month | Amount |
|---|--:|
| Infrastructure | {{infra_cost | money}} |
| AI / models | {{ai_cost | money}} |
| Support | {{support_cost | money}} |
| Other | {{other_cost | money}} |
| **Total cost** | **{{cost_per_customer | currency:currency}}** |
| Markup | {{markup_pct}}% |
| **Suggested price** | **{{price | currency:currency}} / month** |
| Margin | {{margin | currency:currency}} |

## Cutting AI costs
With open-source models, cost per customer drops to {{cost_with_oss | currency:currency}}, saving {{oss_saving | currency:currency}} per customer each month.

**Free tier:** {{free_tier_notes}}
`;

  const decision = newDoc('6 · Go / no-go decision');
  decision.links = [
    { alias: 'pressure', docId: pressure.id },
    { alias: 'validation', docId: validation.id },
    { alias: 'traction', docId: traction.id },
    { alias: 'pricing', docId: pricing.id },
  ];
  decision.fields = [
    f('idea_name', 'Idea', 'text', { mode: 'linked', source: 'pressure.idea.idea_name' }),
    f('decision_maker', 'Decision maker', 'text', { mode: 'linked', source: 'pressure.idea.decision_maker' }),
    f('decision_date', 'Decision date', 'date'),
    f('gates_passed', 'Gates passed (of 4)', 'number', {
      mode: 'formula', formula: 'pressure.pressure_pass + validation.validation_pass + traction.on_track + traction.pmf',
    }),
    f('scale_now', 'Ready to scale (PMF reached)', 'number', { mode: 'formula', formula: 'traction.pmf' }),
    f('focus_1', 'Focus #1 (the thing that moves the needle)'),
    f('focus_2', 'Focus #2'),
    f('focus_3', 'Focus #3'),
    f('decision', 'Decision and reasoning', 'longtext'),
  ];
  decision.body = `# Go / no-go: {{idea_name}}

Decided by **{{decision_maker}}** on {{decision_date | date}}.

| Gate | Result |
|---|---|
| 1. Pressure test | {{pressure.pressure_pass | yesno:"✔ Pass|✘ Fail"}} |
| 2. Validation | {{validation.validation_pass | yesno:"✔ Pass|✘ Fail"}} ({{validation.signups}} signups at {{validation.cost_per_signup | currency:pricing.currency}} each) |
| 3. On track ({{traction.on_track_threshold}}+ customers) | {{traction.on_track | yesno:"✔ Pass|✘ Not yet"}} ({{traction.paying_customers}} paying) |
| 4. Product-market fit | {{traction.pmf | yesno:"✔ Pass|✘ Not yet"}} ({{traction.retained_3_months}} retained, {{traction.retention_pct}}%) |
| **Gates passed** | **{{gates_passed}} of 4** |

**Unit economics:** {{pricing.price | currency:pricing.currency}}/month price on {{pricing.cost_per_customer | currency:pricing.currency}} cost.

{{#if traction.kill_signal}}> ⚠ **Kill signal:** customers are leaving and not coming back. Don't add features. Kill it and move on; it is cheaper.{{/if}}

## Channel strategy
{{scale_now | yesno:"Retention is proven. Go paid on every channel and make the brand impossible to miss.|No PMF yet. Stay organic, close customers yourself, and fix onboarding before spending on growth."}}

## Focus (only 1–3 things move the needle)
1. {{focus_1}}
2. {{focus_2 | default:"—"}}
3. {{focus_3 | default:"—"}}

## Decision
{{decision}}
`;

  return [brief, pressure, validation, traction, pricing, decision];
}

export const STARTER_KITS = [
  {
    id: 'idea-eval',
    name: 'Product idea evaluation',
    description: 'Idea brief → pressure test → validation → first customers → pricing → go/no-go',
    hint: 'Added the idea evaluation set. Start with “1 · Idea brief”; the name and answers flow into every later stage.',
    build: buildIdeaKit,
  },
  {
    id: 'client',
    name: 'Client → Engagement → Invoice',
    description: 'Client profile feeds an engagement letter, which feeds an invoice',
    hint: 'Added the client set. Fill in the Client profile and watch the other documents update.',
    build: buildClientKit,
  },
];
