// The New Product Playbook, as data. Edit this file to change steps, prompts, gates or advice.
//
// Field types:  long (multi-line) · short (one line) · choice (pick one: options, optional warnIf/warning)
//               checklist (tick any: items) · scale (1–5)
// Ids must stay stable once you have saved answers (they are the storage keys).
// store: '<step id>' keeps a moved field's answers under the step it came from.
// Gate items may carry id/store for the same reason (default: g<index> under g_<step id>).

// "How to use this playbook": two groups of short tips, shown on each idea's overview.
export const PRINCIPLES = [
  {
    title: 'Come up with problems',
    tips: [
      ['Keep a backlog', 'Write problems down the moment you notice them, in the Problem backlog.'],
      ['Look in three places', 'Everyday frustrations, groups you know from the inside, and niche passions.'],
      ['Let them age', 'Review monthly. Evaluate the ones that keep coming back.'],
    ],
  },
  {
    title: 'Come up with solutions to problems',
    tips: [
      ['Think A → B, with Z in view', 'Know where you’re headed. Solve only the next problem.'],
      ['One step at a time', 'It’s fine to go back and forth between early steps. Step 6, the conviction check, is the big gate: pass it before spending money.'],
      ['Watch for forks', 'Sales model, funding choices and building in public/private change the advice you see.'],
      ['Need a quick read?', 'Try the quick scorecard (in the Appendix) before the full steps.'],
    ],
  },
];

// Sales models. `label` is what gets saved, so never change it; `name`, `tag` and `desc` are what people see.
export const MOTIONS = [
  { id: 'sales', label: 'Sales-led (Track A)', name: 'Sales-led', tracks: ['A'], desc: 'Few, large deals. You win them through relationships, demos and pilots.' },
  { id: 'marketing', label: 'Marketing-led (Track B)', name: 'Marketing-led', tracks: ['B'], desc: 'Many small deals. Buyers find you through content, ads and your brand.' },
  { id: 'product', label: 'Product-led', name: 'Product-led', tracks: ['B'], desc: 'People try it free or cheap and upgrade on their own. The product sells itself.', note: 'Users find, try and adopt the product themselves (free trial or freemium), then upgrade. Low cost of sale, but the product must sell itself. Validate and measure like Track B, with extra focus on activation and free-to-paid conversion.' },
  { id: 'partner', label: 'Partner or channel-led', name: 'Partner or channel-led', tracks: ['A'], desc: 'Resellers, integrators or marketplaces sell it for you.', note: 'Resellers, integrators, distributors or marketplaces sell for you. Useful where buying relationships are entrenched. Validate like Track A, but with partners as your first “customers”.' },
  { id: 'hybrid', label: 'Hybrid', name: 'Hybrid', tracks: ['A', 'B'], desc: 'Start marketing- or product-led, then add a sales team for bigger accounts.', note: 'Product-led or marketing-led to get in the door, then a sales team expands into larger accounts. Common in B2B software. Use Track B to start and add Track A as accounts grow.' },
].map(m => ({ ...m, tag: m.tracks.length > 1 ? 'Tracks A + B' : `Track ${m.tracks[0]}` }));

/** How a saved sales model is shown: "Product-led (Track B)". */
export function motionDisplay(label) {
  const m = MOTIONS.find(x => x.label === label);
  return m ? `${m.name} (${m.tag})` : label || '';
}

// Funding choices: on-screen name and a one-line description. Keys are the saved values, so never change them.
export const FUNDING_INFO = {
  'Bootstrapped or customer-funded': { name: 'Bootstrapped or customer-funded', desc: 'Pre-sales, paid pilots or services revenue fund the build and prove demand. Best before product-market fit: you’ll raise on better terms later.' },
  'Angels': { name: 'Angels', desc: 'Smaller checks, more flexible, less pressure for a huge outcome.' },
  'Non-dilutive (grants, revenue-based financing, debt)': { name: 'Non-dilutive (grants, revenue-based financing, debt)', desc: 'Money without giving up equity, such as SBIR/STTR grants in the US (robotics, defense, energy, health).' },
  'Strategic investors': { name: 'Strategic investors (large companies that are partners / acquisition targets)', desc: 'Can open doors, but terms may limit who else you sell to or who can buy you.' },
  'VC': { name: 'VC', desc: 'For proven fit and revenue that money can scale, and a shot at a very large outcome. Costs: dilution, board control, pressure to grow fast.' },
  'Hybrid': { name: 'Hybrid', desc: 'Self-fund until there’s proof, then raise from a position of strength.' },
};

export const STEPS = [
  // ------------------------------------------------------------------ 1 (problem)
  {
    id: 's2', title: 'Choose the problem',
    sections: [
      {
        title: 'Purpose',
        guidance: 'Decide why you’re building before deciding what. If money is the only answer, you’ll quit when it gets hard.',
        fields: [
          { id: 'why', type: 'long', label: 'Why do you want to solve this problem, other than money?' },
          { id: 'five_years', type: 'choice', label: 'Could you see yourself working on this problem in five years?', options: ['Yes', 'Not sure', 'No'], warnIf: 'No', warning: 'The gate needs you to still want to work on this problem in five years. Look for a problem you won’t get bored of.' },
        ],
      },
      {
        title: 'The problem',
        guidance: '“Cool to build” isn’t the same as “painful enough to pay for.” Only the second builds a business.',
        fields: [
          { id: 'chosen', type: 'long', label: 'The problem you’re evaluating, in one sentence, without mentioning your solution or the technology' },
        ],
      },
      {
        title: 'Your edge on this problem',
        guidance: 'Trap: being the buyer makes you overconfident. Your exact problem may be rarer than you think, or you may be willing to pay when others aren’t. Confirm everything with real practitioners: AI surfaces hypotheses; people confirm the pain.',
        fields: [
          { id: 'lists', type: 'checklist', label: 'Which of your three lists does it come from? (Good ideas come from at least two.)', items: ['Things that frustrate me day to day', 'People I have unique connections to (a profession, community or industry I know from the inside)', 'Niche passions I have'] },
          { id: 'personal', type: 'long', label: 'Do you know this problem better than most people?' },
          { id: 'common_specific', type: 'choice', label: 'Is this problem common knowledge or specific to you?', options: ['Common knowledge (validated but crowded)', 'Specific to me (an edge, but I must confirm others have it)'] },
        ],
      },
      {
        title: 'Test the problem’s quality',
        fields: [
          { id: 'painkiller', type: 'choice', label: 'Does it require a painkiller or vitamin? If your product disappeared tomorrow, would customers scramble to replace it or barely notice?', options: ['Painkiller', 'Vitamin', 'Not sure yet'], warnIf: 'Vitamin', warning: 'The gate needs a painkiller.' },
          { id: 'root_cause', type: 'long', label: 'Root cause or symptom? Customers describe symptoms; the real problem may be upstream. Ask “why?” several times. What’s the root cause?' },
          { id: 'better', type: 'long', label: 'Is “good enough” already good enough? How much better than current workarounds would you be?' },
          { id: 'size', type: 'choice', label: 'Feature, product or company? Could an existing platform add this in a quarter?', options: ['Feature', 'Product', 'Company'], warnIf: 'Feature', warning: 'Feature-sized problems fail this step’s gate.' },
          { id: 'why_unsolved', type: 'long', label: 'Why hasn’t this been solved already? Good answers: it only recently became possible, the market was too small until now, or incumbents ignore this segment. “Nobody thought of it” is a bad answer.' },
          { id: 'defensibility', type: 'long', label: 'What stops a well-funded competitor from copying you in 18 months? (Network effects, proprietary data, switching costs, integrations, brand.)' },
          { id: 'ai_risk', type: 'long', label: 'Could AI commoditize this or let a three-person startup match you?' },
          { id: 'pricing_power', type: 'long', label: 'Will customers pay for quality, speed or outcomes, or compare on price alone?' },
          { id: 'drop_criteria', type: 'long', label: 'Guard against falling in love: what would make you drop this problem? (Write it before you validate, and actively look for that evidence.)' },
        ],
      },
    ],
    gate: [
      { text: 'You can describe the problem in one sentence without mentioning a solution.' },
      { text: 'It’s a painkiller, and it’s a root cause rather than a symptom.' },
      { text: 'It comes from at least two of your three lists.' },
      { text: 'It’s big enough to be a product, not just a feature.' },
      { text: 'You have a good answer to “why hasn’t this been solved already?”' },
      { text: 'You can name what stops a well-funded competitor from copying you in 18 months.' },
      { text: 'You wrote down what would make you drop it.' },
      { text: 'Your reason for solving this problem goes beyond money.' },
      { text: 'You could see yourself working on this problem in five years.' },
    ],
  },

  // ------------------------------------------------------------------ 2 (industry)
  {
    id: 's1', title: 'Check the industry',
    sections: [
      {
        title: 'Your industry',
        guidance: 'The more specific your answer (subsectors or sub-industries), the better. If you can only give a vague answer, you haven’t done enough research yet.',
        jump: { label: 'Jump to the 10-day learning sprint ↓', to: 'The 10-day learning sprint' },
        fields: [
          { id: 'industry', type: 'long', label: 'What is the industry or sector you are selling this solution into?' },
        ],
      },
      {
        title: 'Staying power',
        guidance: 'Your problem decides the industry. Now check that the industry around it is worth years of your life: you’ll live with its customers, events, jargon and economics.',
        fields: [
          { id: 'five_years', type: 'choice', label: 'Could you see yourself working in this industry for five years without getting bored?', options: ['Yes', 'Not sure', 'No'], warnIf: 'No', warning: 'The gate needs you to still want this industry in five years. Consider a different one.' },
        ],
      },
      {
        title: 'Growth (the key filter)',
        guidance: 'Is this industry growing? This is the most important question.',
        fields: [
          { id: 'growing', type: 'choice', label: 'Is this industry growing?', options: ['Yes', 'Unclear', 'No'], warnIf: 'No', warning: 'Growth is the key filter. A shrinking industry fails this step’s gate.' },
          { id: 'growth_evidence', type: 'long', label: 'Evidence: are customer budgets for this category rising? Is capital moving in (funding, M&A)? Is hiring increasing?' },
          { id: 'tailwinds', type: 'long', label: 'What structural tailwinds exist (technology, regulation, demographics, cost curves)?' },
          { id: 'why_now', type: 'long', label: 'Why now? What changed in the last 2–3 years that makes this possible?' },
          { id: 'cyclical', type: 'long', label: 'Does the industry boom and bust with interest rates, commodity prices or government budgets?' },
        ],
      },
      {
        title: 'Regulation',
        guidance: 'Regulation cuts both ways: if you solve it, you have a moat.',
        fields: [
          { id: 'regulation', type: 'long', label: 'Are there regulatory issues that would make building difficult?' },
          { id: 'compliance_cost', type: 'long', label: 'What does compliance cost in time and money? Can you absorb 12–24 months of it?' },
          { id: 'reg_stability', type: 'long', label: 'Is the regulation stable or shifting? Do you already operate under similar rules?' },
        ],
      },
      {
        title: 'Market structure and economics',
        fields: [
          { id: 'structure', type: 'choice', label: 'Is the market fragmented or dominated by a few incumbents?', options: ['Fragmented (easier to enter)', 'Mixed', 'Dominated by a few incumbents'] },
          { id: 'fighters', type: 'long', label: 'Who would fight you?' },
          { id: 'cycles_margins', type: 'long', label: 'What sales cycles and margins are typical? Do 18-month sales cycles or thin margins fit your cash and patience?' },
        ],
      },
      {
        title: 'Skills, talent and ecosystem',
        fields: [
          { id: 'skills', type: 'long', label: 'What skills do you have? Do they apply to this industry?' },
          { id: 'talent', type: 'long', label: 'Can you attract people with deep industry experience? (Some talent pools are small and tight-knit.)' },
          { id: 'partners', type: 'long', label: 'Which partners, integrators, distributors or associations will you need? Are they open to newcomers?' },
          { id: 'ai_access', type: 'long', label: 'Does AI make this industry newly accessible to you?' },
        ],
      },
      {
        title: 'The 10-day learning sprint',
        badge: 'Extra credit',
        guidance: 'Are you a little hazy on this section? That’s not surprising if you’re new to the space or don’t understand it fully. Do a 10-day learning sprint with AI to fill in the details. Goal: hold a high-level conversation with an expert.',
        fields: [
          {
            id: 'sprint', type: 'checklist', label: 'Sprint progress', items: [
              'Days 1–2: Used AI to map the industry: value chain, major players, how money flows, key jargon, regulators',
              'Days 3–4: Read 3–5 public company filings or investor decks and 2–3 industry reports',
              'Days 5–6: Had AI role-play a buyer, operator and regulator, and quiz me',
              'Days 7–9: Talked to 5–10 practitioners (AI gets you fluent; only people tell you what hurts)',
              'Day 10: Wrote the one-page brief',
            ],
          },
          { id: 'sprint_notes', type: 'long', label: 'Practitioner conversation notes' },
          { id: 'brief', type: 'long', rows: 8, label: 'One-page brief: the problem, the buyer, their budget, the competition, and why you' },
        ],
      },
    ],
    gate: [
      { text: 'The industry is growing, and you can explain why now.' },
      { text: 'You’d still want to work in this industry in five years.' },
      { text: 'You can afford the regulatory burden, or it becomes your moat.' },
      { text: 'You can talk credibly with an industry expert (the 10-day sprint is the fastest way there if the industry is new to you).' },
      { text: 'You know whether the market is fragmented or concentrated, and who would fight you.' },
    ],
  },

  // ------------------------------------------------------------------ 3
  {
    id: 's3', title: 'Define your customer and how you’ll sell to them', fork: 'motion',
    sections: [
      {
        title: 'Your sales model',
        guidance: 'Let deal size decide. One buyer with a credit card: marketing-led. A buying committee: sales-led.',
        compare: true,
        adviceAfter: true,
        fields: [
          { id: 'motion', store: 's5', type: 'choice', label: 'Your sales model', options: MOTIONS.map(m => m.label), optionInfo: Object.fromEntries(MOTIONS.map(m => [m.label, { name: m.name, tag: m.tag, desc: m.desc }])) },
        ],
      },
      {
        title: 'Customer, user and buyer',
        fields: [
          { id: 'customer', type: 'long', label: 'The specific customer: role, company size, industry, situation and purchase trigger event. (“Small businesses” or “healthcare” is too broad.)' },
          { id: 'user_buyer', type: 'long', label: 'Who experiences the problem (user)? Who has the budget and authority to buy (buyer)? Does the buyer care as much as the user?' },
          { id: 'pain_budget', type: 'long', label: 'Is the problem urgent, and does someone own a budget to fix it?' },
        ],
      },
      {
        title: 'Distribution test',
        guidance: 'If you can’t say exactly how you’ll reach these customers, distribution will be your hardest problem. Sales-led: names are what count. Marketing-led: specific channels are enough.',
        fields: [
          { id: 'names', type: 'long', rows: 8, label: 'List 20–30 named people who’d take your call (sales-led), or the specific places these buyers gather that you can reach cheaply (marketing-led)' },
        ],
      },
    ],
    gate: [
      { id: 'g0', text: 'You can describe your customer precisely, and you know who the buyer is.' },
      { id: 'g1', text: 'You know exactly how you’ll reach these customers: 20–30 names, or specific channels where they gather.' },
      { id: 'g4', text: 'You’ve chosen a sales model that fits how these buyers purchase.' },
    ],
  },

  // ------------------------------------------------------------------ 4
  {
    id: 's4', title: 'Decide the business and funding model',
    sections: [
      {
        title: 'What kind of business is this?',
        fields: [
          { id: 'market_size', type: 'long', label: 'Market size and outcome potential. (VC needs the chance of a very large outcome. A business that could reach tens of millions in revenue is often a poor VC fit but an excellent bootstrapped one.)' },
          { id: 'capital', type: 'long', label: 'Capital intensity: how much money is needed before revenue? (Hardware, robotics, biotech and regulated products often need a lot; pure software usually doesn’t.)' },
          { id: 'winner_take_all', type: 'choice', label: 'Winner-take-all dynamics: does the fastest scaler win (network effects, land grabs)?', options: ['Yes, outside capital may be necessary', 'No, I can grow at my own pace', 'Not sure'] },
          { id: 'goals', type: 'long', label: 'Your goals: control, ownership, exit plans, lifestyle and timeline' },
        ],
      },
      {
        title: 'What funding fits, and what does it cost you?',
        guidance: 'Default rule: unless you need VC money, don’t take it.',
        fields: [
          { id: 'funding', type: 'choice', label: 'Funding path', options: ['Bootstrapped or customer-funded', 'Angels', 'Non-dilutive (grants, revenue-based financing, debt)', 'Strategic investors', 'VC', 'Hybrid'], optionInfo: FUNDING_INFO },
          { id: 'funding_costs', type: 'long', label: 'What it costs you: dilution, control, growth pressure, timeline to exit' },
        ],
      },
      {
        title: 'Build in public or in private?',
        adviceBefore: 'motion',
        guidance: 'Decide this now and apply it consistently. Does building in public help you find more customers or investors? If not, build in private. A good middle ground: share the problem and lessons openly, and keep your specific approach, data and roadmap closer. Copying an idea is easy with AI; copying distribution, relationships, data and execution speed is hard.',
        fields: [
          { id: 'visibility', type: 'choice', label: 'Your choice', options: ['Build in public', 'Build in private', 'Middle ground (share the problem and lessons, keep the approach private)'] },
          { id: 'share_plan', type: 'long', label: 'What you’ll share, and what you’ll keep close' },
        ],
      },
    ],
    gate: [
      { text: 'You know what kind of business this is (size, capital needs, speed dynamics).' },
      { text: 'You’ve chosen a funding path and accept its costs.' },
      { text: 'You’ve decided public vs. private and written down what you’ll share.' },
    ],
  },

  // ------------------------------------------------------------------ 5
  {
    id: 's5', title: 'Shape the solution and size up the competition', fork: 'motion', mainFork: true,
    sections: [
      {
        title: 'Shape your solution',
        guidance: 'Learn the problem from customers; design the solution yourself.',
        fields: [
          { id: 'design', type: 'long', label: 'Your solution: how does it solve the problem you chose in Step 1?' },
          { id: 'form', type: 'choice', label: 'What form does the solution take? (Each has very different margins, capital needs and speed. Starting as a service can be a cheap way to learn before automating.)', options: ['Software', 'Hardware', 'Service', 'Tech-enabled service'] },
          { id: 'workflow_fit', type: 'long', label: 'Workflow fit: does it plug into existing tools, or require customers to change how they work?' },
          { id: 'pricing_model', type: 'choice', label: 'Pricing model', options: ['Subscription', 'Usage-based', 'Per seat', 'Per outcome', 'One-time license', 'Services'] },
          { id: 'exciting', type: 'long', label: 'The version that excites you. (Weird is good when it makes the product dramatically better for the customer, not just novel.)' },
          { id: 'outside', type: 'long', label: 'What will you borrow from outside your industry? (Pricing models, onboarding flows, business models, distribution tactics.)' },
          { id: 'end_state', type: 'long', label: 'End state: picture the most extreme version and point every decision toward it' },
          { id: 'wedge', type: 'long', label: 'First-release wedge: the smallest version that’s clearly on that path, and bold, not safe' },
          { id: 'build_buy', type: 'choice', label: 'Build, buy or partner?', options: ['Build', 'Buy (acquire a small player)', 'Partner (with an incumbent)'] },
          { id: 'money_time', type: 'long', label: 'Money and time: how much will it take to reach meaningful revenue? Can you afford it?' },
        ],
      },
      {
        title: 'Check your sales model',
        guidance: 'You chose your sales model in Step 3. Now that the solution is taking shape, check that the deal size still supports the cost of selling. If it doesn’t, change your sales model.',
        link: { label: 'Change it in Step 3', step: 's3' },
        fields: [
          { id: 'deal_size', type: 'long', label: 'Typical deal size and cost of sale. Does the deal size support the cost of selling?' },
        ],
      },
      {
        title: 'Know the competition',
        guidance: '“No competitors” is a warning sign, not a win. Either there’s no market or you haven’t looked hard enough. A crowded market is fine if you have a clear wedge or a distribution edge.',
        fields: [
          { id: 'alternatives', type: 'long', label: 'Every alternative: direct competitors, indirect substitutes, in-house builds and the status quo (spreadsheets, consultants, doing nothing). The status quo is usually the strongest competitor.' },
          { id: 'top_competitors', type: 'long', rows: 7, label: 'Top 3–5: who they sell to, what they charge, what customers praise and complain about' },
          { id: 'switch', type: 'long', label: 'Why would a customer switch? The one thing you do several times better, and the switching cost you must overcome. One sentence per alternative.' },
          { id: 'weak_spots', type: 'long', label: 'Where are they weak or uninterested? (A segment they ignore, deals too small for them, a workflow they don’t fit. This is often your wedge.)' },
          { id: 'response', type: 'long', label: 'If you start winning, how will they respond: copy, bundle or cut price?' },
        ],
      },
    ],
    gate: [
      { text: 'Deal size supports the cost of selling for your sales model.' },
      { text: 'You’ve defined the end state and the first-release wedge.' },
      { text: 'You’ve chosen build, buy or partner.' },
      { id: 'g4', text: 'You’ve mapped direct competitors, substitutes and the status quo, and can say in one sentence why a customer would switch from each.' },
      { id: 'g5', text: 'You can afford the time and money to reach meaningful revenue.' },
    ],
  },

  // ------------------------------------------------------------------ 6
  {
    id: 's6', title: 'Conviction check', bigGate: true,
    sections: [
      {
        title: 'The 5–7 day test',
        guidance: 'An idea might sound great today. Does it still sound great 5–7 days from now? If not, drop it before spending money. Use excitement to choose and build; use data to judge.',
        fields: [
          { id: 'first_date', type: 'short', label: 'Date you first wrote the idea down' },
          { id: 'recheck', type: 'choice', label: 'After 5–7 days, how does it sound?', options: ['Still great', 'Not 5 days yet', 'It faded'], warnIf: 'It faded', warning: 'Drop it before spending money, and pick the next problem from your backlog.' },
          { id: 'if_win', type: 'long', label: 'What if you win? Do you like where you end up?' },
        ],
      },
    ],
    gate: [
      { text: 'The idea passed the 5–7 day test.' },
    ],
  },

  // ------------------------------------------------------------------ 7
  {
    id: 's7', title: 'Validate before you build', fork: 'motion',
    sections: [
      {
        title: 'How to validate, step by step',
        guidance: 'Test demand before you build anything.',
        howto: [
          'Write a one-line offer: who it’s for, the problem, the result and the price.',
          'Build a simple landing page with one action: book a call, join a waitlist or pre-order.',
          'Reach your buyers. Your track’s advice above says how.',
          'Talk to everyone who responds.',
          'Ask for a commitment.',
          'Compare the results with your thresholds, then decide.',
        ],
        fields: [],
      },
      {
        title: 'Run the test and decide',
        trackAdvice: { key: 's6', suffix: ' (example targets)' },
        guidance: 'Before you start, write your thresholds, kill criteria and stop date so you can’t rationalize the result. In interviews, ask about past behavior, not hypotheticals: “When did this last happen? What did you do?” beats “Would you use this?”. Don’t pitch; once you pitch, you stop learning. If results are weak, try a different message, audience or channel before killing the idea.',
        fields: [
          { id: 'thresholds', store: 's6', type: 'long', label: 'Success thresholds: what result means double down, iterate or kill?' },
          { id: 'kill_criteria', store: 's6', type: 'long', label: 'Kill criteria' },
          { id: 'milestones', store: 's6', type: 'long', label: 'Milestones' },
          { id: 'stop_date', store: 's6', type: 'short', label: 'Stop date' },
          { id: 'interviews', store: 's3', type: 'long', rows: 8, label: 'Interview summary (aim for 15–20 real conversations): who, when, what they said about the pain and budget' },
          { id: 'results', type: 'long', rows: 6, label: 'Results, compared with your thresholds' },
          { id: 'commitments', store: 's3', type: 'long', label: 'Commitments received (a pilot, letter of intent, pre-order or paid design-partner deal; compliments don’t count)' },
          { id: 'angles', type: 'long', label: 'Angles tried before judging (message, audience, channel)' },
          { id: 'decision', type: 'choice', label: 'Decision', options: ['Double down', 'Iterate', 'Kill'] },
        ],
      },
    ],
    gate: [
      { store: 'g_s6', id: 'g1', text: 'Success thresholds, kill criteria and a stop date are written down.' },
      { id: 'g0', text: 'You hit the success thresholds you set above.' },
      { id: 'g1', text: 'You’ve talked to people who responded and understand why.' },
      { id: 'g2', text: 'You’ve ruled out false negatives before deciding.' },
      // Moved from Step 3; their ticks are still stored under Step 3.
      { store: 'g_s3', id: 'g2', text: 'You’ve had 15–20 real conversations, and they confirmed the pain and budget.' },
      { store: 'g_s3', id: 'g3', text: 'Several people committed something real.' },
    ],
  },

  // ------------------------------------------------------------------ 8
  {
    id: 's8', title: 'Build the first version and win the first customers', fork: 'motion',
    sections: [
      {
        title: 'Build fast, without skipping basics',
        guidance: 'With AI, simple software can be built in about a week. Hardware, regulated products and complex integrations take longer; adjust the timeline to the product type.',
        fields: [
          { id: 'version', type: 'long', label: 'First version: what it does and where it lives' },
          { id: 'basics', type: 'checklist', label: 'Basics covered (especially if you collect customer data or payments)', items: ['Security', 'Data privacy', 'Terms of service'] },
        ],
      },
      {
        title: 'Close the first customers yourself',
        guidance: 'Call people, email people and talk about the product to everyone you meet. This proves you can make sales and teaches you what makes people buy.',
        fields: [
          { id: 'customers', type: 'long', rows: 7, label: 'First customers you closed (who, when, how)' },
          { id: 'customer_count', type: 'short', label: 'Paying customers so far' },
          { id: 'why_bought', type: 'long', label: 'Why they bought' },
        ],
      },
    ],
    gate: [
      { text: 'A first version is live.' },
      { text: 'You personally closed your first customers.' },
      { text: 'You know why they bought.' },
    ],
  },

  // ------------------------------------------------------------------ 9
  {
    id: 's9', title: 'Measure, then kill or double down', fork: 'motion',
    sections: [
      {
        title: 'The numbers',
        guidance: 'Kill the idea when the data says so, even if you love it. If users leave and never come back, don’t add features. Kill it and move on; it’s cheaper.',
        fields: [
          { id: 'activation', type: 'long', label: 'Activation: do new users reach the moment where they get value?' },
          { id: 'retention', type: 'long', label: 'Retention: % still active after one week, one month, three months' },
          { id: 'retention_trend', type: 'choice', label: 'Retention trend', options: ['Flat or improving', 'Dropping toward zero', 'Too early to tell'], warnIf: 'Dropping toward zero', warning: 'Retention that keeps dropping toward zero is a kill signal.' },
          { id: 'unit_econ', type: 'long', label: 'Unit economics: does the cost to acquire a customer stay well below what they’re worth over time?' },
          { id: 'track_metrics', type: 'long', label: 'Your track’s leading metrics (see the advice above)' },
          { id: 'decision', type: 'choice', label: 'Decision', options: ['Double down', 'Kill'] },
        ],
      },
    ],
    gate: [
      { text: 'Retention is flat or improving.' },
      { text: 'Unit economics work, or there’s a clear path to making them work.' },
      { text: 'You’re within your kill criteria and stop date.' },
    ],
  },

  // ------------------------------------------------------------------ 10
  {
    id: 's10', title: 'Grow',
    sections: [
      {
        title: 'When retention shows up, go all in',
        guidance: 'Move to where the capital and community are, and be as loud as possible with your marketing. Have the vision for a billion users, but focus on the next milestone: 100 first, then 1,000, and so on. The only thing you control is the work you put in.',
        fields: [
          { id: 'next_milestone', type: 'short', label: 'Next milestone (100, then 1,000…)' },
          { id: 'capital_community', type: 'long', label: 'Where are the capital or community, and how will you get closer?' },
          { id: 'marketing', type: 'long', label: 'Marketing plan (put as much energy into marketing as into the product)' },
          { id: 'beachhead', type: 'long', label: 'Beachhead won, and the next adjacent segment or geography' },
        ],
      },
    ],
    gate: [],
  },
];

// ---------------------------------------------------------------- fork advice
export const TRACKS = {
  A: {
    name: 'Track A: Sales-led',
    profile: 'Low volume, large deals, requires connections. Benefits from inside deals. Doesn’t need a big public persona, but does need someone with specific, sellable skills and industry credibility.',
    s4: ['Default to building in private. Buyers come through relationships, not social media. Share expertise and lessons where it builds credibility with buyers.'],
    s5: [
      'Reputation: enterprise buyers look you up before meetings. You need case studies, references, a clear website and people who know the industry.',
      'Use design partners: 2–5 early customers who give feedback during the build. You keep final say on the vision.',
      'Don’t save customer opinions for after launch. Enterprise buyers expect to shape the product, and a wrong first version can burn the few relationships you have.',
      'Consider starting as a service or tech-enabled service to learn the problem before automating.',
      'Money and time: long sales cycles need more runway. Budget for months between first meeting and signed contract.',
    ],
    s6: [
      'Reply rate: 10+ calls booked from 30 LinkedIn and email messages.',
      'Pain confirmed: 7 of 10 buyers call it a top-3 problem and have a budget for it.',
      'Commitments: 2–3 letters of intent or 1 paid pilot after 15–20 conversations.',
      'Kill if: under 5 calls from 30 messages after two rewrites, or no commitments after 15 conversations.',
      'Stop date: about 6–8 weeks. Enterprise calls take time to book.',
    ],
    s7: [
      'Reach out on LinkedIn and email to your 20–30 named people. Ask for a 20-minute call.',
      'Aim for 15–20 conversations with real buyers.',
      'Commitments that count: letters of intent, paid pilots and design-partner fees.',
      'Skip ads. Enterprise buyers rarely come from them.',
    ],
    s8: [
      'About 10 customers may be enough to prove the model, since each deal is large.',
      'Channels: personal network, warm introductions, existing customers, industry events and associations, partners.',
    ],
    s9: ['Pipeline value and number of qualified opportunities.', 'Pilot-to-contract conversion.', 'Win rate and sales cycle length.', 'Customer expansion and renewal.', 'Who you lose to and why (competitor, status quo or no decision).'],
  },
  B: {
    name: 'Track B: Marketing-led',
    profile: 'High volume, smaller deals, more anonymous buyers. Benefits from a public persona that builds trust: a personal brand, a company brand, a community, content or a strong product. A personal persona works well but creates key-person risk.',
    s4: ['Building in public usually helps. Share what you’re building and what’s working, and make people remember your name. Keep your specific approach and data closer.'],
    s5: [
      'Pick the weirdest version that excites you and launch it. Launching is cheap, so learn from usage and save user opinions for after launch.',
      'Keep it narrow and self-serve: one job for one type of buyer, which people can try and pay for without talking to you.',
      'Get new users to their first win within minutes. That moment matters more than any feature.',
      'Check the math: small deals only work if customers are cheap to win. If each one needs a sales call, rethink the price or the model.',
    ],
    s6: [
      'Landing page conversion: 10%+ of visitors sign up.',
      'Willingness to pay: 2–5% of signups pre-order, pay a deposit or click “Buy”.',
      'Kill if: cost per signup stays above 2× target after trying 3 angles (message, audience, channel).',
      'Stop date: about 2–4 weeks. Ad tests answer quickly.',
    ],
    s7: [
      'Run small, targeted ads to your landing page: Meta for consumers, Google or LinkedIn for B2B. Post where your buyers gather too.',
      'Spend about $50/day for 72 hours. Set targets first: cost per signup and conversion rate.',
      'Test willingness to pay: show a price, or take a refundable pre-order or deposit.',
      'A few signups is a first filter, not proof. If the signal is weak, try another angle before killing it.',
    ],
    s8: ['Build within about a week using AI, notify the waitlist, and keep the ads running.', 'Aim for closer to 100 customers to see real patterns.'],
    s9: ['Cost per signup and landing page conversion.', 'Activation rate.', 'Retention by weekly or monthly cohort.', 'Customer acquisition cost vs. lifetime value.'],
  },
};


/** Display text for a saved funding choice (saved values never change, so old ideas keep their selection). */
export function fundingDisplay(choice) { return FUNDING_INFO[choice]?.name || choice || ''; }


// ---------------------------------------------------------------- product idea quick scorecard
// [id, category, question, type, low, high]
// type 'gate' = Pass / Fail (Pass means "yes"). type 'scored' = 1–5, where 5 is always best for you.
// The id is how saved answers are stored: never reuse or renumber an id. New questions get a new id (next free: q44).
export const SCORECARD = [
  // Grouped and ordered to follow Steps 1–7. Ids are fixed (saved answers key off them); next free id: q45.
  ['q1', '1. Problem', 'Can you describe the customer problem you’re solving in one sentence?', 'gate'],
  ['q2', '1. Problem', 'How much do you care about this problem beyond revenue?', 'scored', 'Only for the money', 'Would work on it unpaid'],
  ['q3', '1. Problem', 'How likely are you to still care about this in five years?', 'scored', 'I’d get bored', 'Still excited'],
  ['q37', '1. Problem', 'How good is your answer to “why hasn’t this been solved already?”', 'scored', 'Nobody thought of it', 'Only recently possible, or incumbents ignore this segment'],
  ['q38', '1. Problem', 'How big is this problem: a feature, a product or a company?', 'scored', 'A feature an existing platform could add in a quarter', 'Big enough to build a company on'],
  ['q39', '1. Problem', 'How well do you know this problem firsthand?', 'scored', 'Outsider', 'I’ve lived it, or know the people who do'],
  ['q11', '1. Problem', 'How urgent is the problem for customers?', 'scored', 'Nice-to-have', 'Urgent'],
  ['q4', '2. Industry', 'Is the industry growing?', 'gate'],
  ['q5', '2. Industry', 'How fast are customer budgets for this category rising?', 'scored', 'Shrinking', 'Rising fast'],
  ['q6', '2. Industry', 'How much venture or corporate capital is moving in (funding, M&A)?', 'scored', 'None', 'A lot'],
  ['q7', '2. Industry', 'How fast is hiring in the industry increasing?', 'scored', 'Falling', 'Growing fast'],
  ['q8', '2. Industry', 'How strong are the structural tailwinds (technology, regulation, demographics, cost curves)?', 'scored', 'None', 'Very strong'],
  ['q9', '2. Industry', 'Can you explain why now: what changed in the last 2–3 years that makes this possible?', 'gate'],
  ['q10', '2. Industry', 'How steady is the industry through economic cycles (interest rates, commodity prices, government budgets)?', 'scored', 'Booms and busts', 'Steady'],
  ['q16', '2. Industry', 'How light is the regulatory burden, in time and money?', 'scored', 'Heavy and costly', 'Light or none'],
  ['q17', '2. Industry', 'Can you afford 12–24 months of compliance work (or is none needed)?', 'gate'],
  ['q20', '2. Industry', 'If you solve compliance, how strong a moat does it give you?', 'scored', 'No moat', 'Strong moat'],
  ['q21', '2. Industry', 'Could you hold a high-level conversation with an industry expert in this product category or industry?', 'gate'],
  ['q22', '2. Industry', 'How easily can you hire people with deep industry experience?', 'scored', 'Very hard', 'Easy'],
  ['q35', '2. Industry', 'How open are the partners, integrators or distributors you’d need?', 'scored', 'Closed to newcomers', 'Open, or none needed'],
  ['q12', '3. Customer and sales', 'Can you name who owns the budget to solve it, and roughly how big it is?', 'gate'],
  ['q13', '3. Customer and sales', 'Will customers pay for quality and outcomes, or compare on price alone?', 'scored', 'Price alone', 'Pay for quality'],
  ['q40', '3. Customer and sales', 'How easily can you reach these customers?', 'scored', 'No idea where they are', 'I can name 20–30 who’d take my call, or they gather where I can reach them'],
  ['q41', '4. Business and funding', 'How big could this business get?', 'scored', 'A small niche', 'A very large market'],
  ['q34', '4. Business and funding', 'Do you have the capital and patience to reach meaningful revenue?', 'gate'],
  ['q30', '5. Solution and competition', 'How clear is the narrow beachhead segment you could win first?', 'scored', 'No clear segment', 'Clear and winnable'],
  ['q31', '5. Solution and competition', 'How much room is there to grow into adjacent segments afterward?', 'scored', 'None', 'Lots'],
  ['q33', '5. Solution and competition', 'How clear is the right way in: build, buy or partner?', 'scored', 'Unclear', 'Clear'],
  ['q14', '5. Solution and competition', 'How well can you afford the typical sales cycle?', 'scored', 'Too long to afford', 'Short or easily affordable'],
  ['q42', '5. Solution and competition', 'Does the likely price pay for the way you’d have to sell it?', 'scored', 'Small deals that need long sales cycles', 'Deal size easily covers the cost of selling'],
  ['q23', '5. Solution and competition', 'How open is the market to a newcomer?', 'scored', 'Dominated by a few incumbents', 'Fragmented'],
  ['q24', '5. Solution and competition', 'How little resistance would you face from competitors?', 'scored', 'Strong players would fight hard', 'No one strong would fight'],
  ['q25', '5. Solution and competition', 'Can you say why customers would switch from their current alternative, including the status quo?', 'gate'],
  ['q26', '5. Solution and competition', 'How hard would it be for a well-funded competitor to copy you within 18 months?', 'scored', 'Easy to copy', 'Very hard to copy'],
  ['q27', '5. Solution and competition', 'How strong are your network effects, proprietary data, switching costs or integrations?', 'scored', 'None', 'Strong'],
  ['q28', '5. Solution and competition', 'How safe is this from AI commoditizing it, or a tiny startup matching you?', 'scored', 'Easily matched', 'Hard to match'],
  ['q29', '5. Solution and competition', 'How much does AI make this industry newly accessible to you?', 'scored', 'Not at all', 'Opens it right up'],
  ['q43', '6. Conviction', 'Does the idea still excite you after 5–7 days?', 'gate'],
  ['q44', '6. Conviction', 'Would you like where you end up if it wins?', 'scored', 'I’d rather not', 'It’s exactly where I want to be'],
  ['q15', '7. Validation', 'How much real evidence do you have that customers feel this pain?', 'scored', 'Just my hunch', 'Confirmed by real buyers (15–20 conversations, or signups and pre-orders)'],
].map(([id, category, question, type, low, high], i) => ({ id, n: i + 1, category, question, type, low, high }));

export const TRUISMS = [
  'Commit to one idea at a time.',
  'Protect your focus at all costs. There are always a million things to do, but only 1–3 that move the needle at any given time.',
  'Protect your ambition at all costs. People, including friends and family, will try to “bring you back to reality.” This is a test of how badly you want it.',
  'Life is going to punch you in the face, kick you while you’re down, and then pick you back up just so it can body slam you. It will happen. Get back up and keep going.',
  'Most everything you build will die. Every failure is tuition, and nothing is wasted as long as you’re honest enough to learn from it and bold enough to build again.',
  'Whether you think you can or you think you can’t: you’re right.',
  'I never did a day’s work in my life, it was all fun.',
];
