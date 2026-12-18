// The New Product Playbook, as data. Edit this file to change steps, prompts, gates or advice.
//
// Field types:  long (multi-line) · short (one line) · choice (pick one: options, optional warnIf/warning)
//               checklist (tick any: items) · scale (1–5)
// Ids must stay stable once you have saved answers (they are the storage keys).

export const PRINCIPLES = [
  ['Two ways in: find or evaluate.', 'No problem in mind yet? Start in the Problem backlog: capture problems as you notice them, let them age, and review them monthly. Have one already? Evaluate it: start with the quick scorecard for a fast read, then take it through the steps.'],
  ['Think A → B, with Z in view.', 'Know your end state (Z), but solve only the next problem (A → B). When you reach B, repeat. Don’t plan A → B → C.'],
  ['Work through the steps in order.', 'Each step ends with a gate. Don’t move on until every gate item is true. If a gate fails, go back a step or kill the idea.'],
  ['Watch for forks.', 'Some steps split depending on the kind of business. Your choices (motion, funding, public vs. private) decide which advice you see.'],
  ['Want a quick and dirty analysis? Use the Product Idea Quick Scorecard.', 'If you want a fast read on an idea before working through all ten steps, answer the quick scorecard. Yes/no questions are Pass or Fail: a single fail is a serious warning, so fix it or drop the idea. The other questions are rated 1–5, and each one shows what 1 and 5 mean (5 is always the best case for you). Use the average to compare ideas, then take the promising ones through the full steps.'],
];

export const MOTIONS = [
  { id: 'sales', label: 'Sales-led (Track A)', track: 'A' },
  { id: 'marketing', label: 'Marketing-led (Track B)', track: 'B' },
  { id: 'product', label: 'Product-led', track: 'B', note: 'Users find, try and adopt the product themselves (free trial or freemium), then upgrade. Low cost of sale, but the product must sell itself. Validate and measure like Track B, with extra focus on activation and free-to-paid conversion.' },
  { id: 'partner', label: 'Partner or channel-led', track: 'A', note: 'Resellers, integrators, distributors or marketplaces sell for you. Useful where buying relationships are entrenched. Validate like Track A, but with partners as your first “customers”.' },
  { id: 'hybrid', label: 'Hybrid', track: 'B', note: 'Product-led or marketing-led to get in the door, then a sales team expands into larger accounts. Common in B2B software. Use Track B to start and add Track A as accounts grow.' },
];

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
        guidance: 'Especially for engineers: stop pursuing things because they’re cool to build. “Interesting to build” and “painful enough to pay for” are different questions. Only the second one builds a business. (Still hunting for a problem? Use the Problem backlog.)',
        fields: [
          { id: 'chosen', type: 'long', label: 'The problem you’re evaluating, in one sentence, without mentioning your solution or the technology' },
        ],
      },
      {
        title: 'Your edge on this problem',
        guidance: 'Trap: being the buyer makes you overconfident. Your exact problem may be rarer than you think, or you may be willing to pay when others aren’t. Confirm everything with real practitioners: AI surfaces hypotheses; people confirm the pain.',
        fields: [
          { id: 'lists', type: 'checklist', label: 'Which of your three lists does it come from? (Good ideas come from at least two.)', items: ['Things that frustrate me day to day', 'People I have unique connections to (a profession, community or industry I know from the inside)', 'Niche passions I have'] },
          { id: 'personal', type: 'long', label: 'Do you know this problem better than most people? Past jobs and projects: what did you complain about, what workarounds did you build, what did you wish someone would sell you?' },
          { id: 'common_specific', type: 'choice', label: 'Is this common knowledge or specific to you?', options: ['Common knowledge (validated but crowded)', 'Specific to me (an edge, but I must confirm others have it)'] },
        ],
      },
      {
        title: 'Test the problem’s quality',
        fields: [
          { id: 'painkiller', type: 'choice', label: 'Painkiller or vitamin? If your product disappeared tomorrow, would customers scramble to replace it or barely notice?', options: ['Painkiller', 'Vitamin', 'Not sure yet'], warnIf: 'Vitamin', warning: 'The gate needs a painkiller.' },
          { id: 'root_cause', type: 'long', label: 'Root cause or symptom? Customers describe symptoms; the real problem may be upstream. Ask “why?” several times. What’s the root cause?' },
          { id: 'better', type: 'long', label: 'Is “good enough” already good enough? How much better than the current workaround would you be? (Often several times better, to overcome switching costs.)' },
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
        guidance: 'Optional, but especially useful when the industry is new to you. Goal: hold a high-level conversation with an expert.',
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
    id: 's3', title: 'Define the customer and buyer', fork: 'motion',
    sections: [
      {
        title: 'Customer, user and buyer',
        fields: [
          { id: 'customer', type: 'long', label: 'The specific customer: role, company size, industry, situation and trigger event. (“Small businesses” or “healthcare” is too broad.)' },
          { id: 'user_buyer', type: 'long', label: 'Who experiences the problem (user)? Who has the budget and authority to buy (buyer)? Does the buyer care as much as the user?' },
          { id: 'pain_budget', type: 'long', label: 'Is the problem urgent, and does someone own a budget to fix it?' },
        ],
      },
      {
        title: 'Distribution test',
        guidance: 'If you can’t list 20–30 real names of people who have this problem and would take your call, distribution will be your hardest problem.',
        fields: [
          { id: 'names', type: 'long', rows: 8, label: '20–30 named people with this problem who would take your call' },
        ],
      },
      {
        title: 'Interview the right way',
        guidance: 'People are polite and will say your idea is great, so ask about past behavior, not hypotheticals. Ask “When did this last happen? What did you do?” instead of “Would you use this?”, and “What have you tried? What did it cost?” instead of “Would you pay for this?”. Don’t pitch during discovery: once you pitch, you stop learning. Talk to people who don’t have the problem too; they show you the edges of the market.',
        fields: [
          { id: 'interviews', type: 'long', rows: 8, label: 'Interview log (aim for 15–20 real conversations): who, when, what they said about the pain and budget' },
        ],
      },
      {
        title: 'Ask for a commitment',
        guidance: 'A pilot, letter of intent, pre-order or paid design-partner arrangement. Compliments don’t count.',
        fields: [
          { id: 'commitments', type: 'long', label: 'Commitments received' },
        ],
      },
    ],
    gate: [
      { text: 'You can describe your customer precisely, and you know who the buyer is.' },
      { text: 'You’ve listed 20–30 named people with this problem.' },
      { text: 'You’ve had 15–20 real conversations, and they confirmed the pain and budget.' },
      { text: 'Several people committed something real.' },
    ],
  },

  // ------------------------------------------------------------------ 4
  {
    id: 's4', title: 'Decide the business and funding model', fork: 'funding',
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
          { id: 'funding', type: 'choice', label: 'Funding path', options: ['Bootstrapped or customer-funded', 'Angels', 'Non-dilutive (grants, revenue-based financing, debt)', 'Strategic investors', 'VC', 'Hybrid'] },
          { id: 'funding_costs', type: 'long', label: 'What it costs you: dilution, control, growth pressure, timeline to exit' },
        ],
      },
      {
        title: 'Build in public or in private?',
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
    id: 's5', title: 'Shape the solution and go-to-market motion', fork: 'motion', mainFork: true,
    sections: [
      {
        title: 'Main fork: sales-led vs. marketing-led',
        guidance: 'Deal size sets the motion, not preference. Months of meetings only work with large contracts; small deals need low-touch motions.',
        compare: true,
        fields: [
          { id: 'motion', type: 'choice', label: 'Your go-to-market motion', options: MOTIONS.map(m => m.label) },
          { id: 'deal_size', type: 'long', label: 'Typical deal size and cost of sale. Does the deal size support the cost of selling?' },
        ],
      },
      {
        title: 'Questions for every motion',
        fields: [
          { id: 'form', type: 'choice', label: 'What form does the solution take? (Each has very different margins, capital needs and speed. Starting as a service can be a cheap way to learn before automating.)', options: ['Software', 'Hardware', 'Service', 'Tech-enabled service'] },
          { id: 'workflow_fit', type: 'long', label: 'Workflow fit: does it plug into existing tools, or require customers to change how they work?' },
          { id: 'pricing_model', type: 'choice', label: 'Pricing model', options: ['Subscription', 'Usage-based', 'Per seat', 'Per outcome', 'One-time license', 'Services'] },
          { id: 'design', type: 'long', label: 'Your solution. (Learn the problem from customers; design the solution yourself. People describe tools that already exist.)' },
          { id: 'exciting', type: 'long', label: 'The version that excites you. (Weird is good when it makes the product dramatically better for the customer, not just novel.)' },
          { id: 'outside', type: 'long', label: 'What will you borrow from outside your industry? (Pricing models, onboarding flows, business models, distribution tactics.)' },
          { id: 'end_state', type: 'long', label: 'End state: picture the most extreme version and point every decision toward it' },
          { id: 'wedge', type: 'long', label: 'First-release wedge: the smallest version that’s clearly on that path, and bold, not safe' },
          { id: 'decision_maker', type: 'short', label: 'The one decision maker (stays close to customers; the team disagrees and commits)' },
          { id: 'build_buy', type: 'choice', label: 'Build, buy or partner?', options: ['Build', 'Buy (acquire a small player)', 'Partner (with an incumbent)'] },
          { id: 'money_time', type: 'long', label: 'Money and time: how much will it take to reach meaningful revenue? Can you afford it?' },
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
      { text: 'You’ve chosen a motion, and deal size supports its cost of sale.' },
      { text: 'You’ve defined the end state and the first-release wedge.' },
      { text: 'You’ve chosen build, buy or partner.' },
      { text: 'One decision maker is named.' },
      { text: 'You’ve mapped direct competitors, substitutes and the status quo, and can say in one sentence why a customer would switch from each.' },
      { text: 'You can afford the time and money to reach meaningful revenue.' },
    ],
  },

  // ------------------------------------------------------------------ 6
  {
    id: 's6', title: 'Conviction check and kill criteria',
    sections: [
      {
        title: 'The 5–7 day test',
        guidance: 'An idea might sound great today. Does it still sound great 5–7 days from now? If not, drop it before spending money. Use excitement to choose and build; use data to judge.',
        fields: [
          { id: 'first_date', type: 'short', label: 'Date you first wrote the idea down' },
          { id: 'recheck', type: 'choice', label: 'After 5–7 days, how does it sound?', options: ['Still great', 'Not 5 days yet', 'It faded'], warnIf: 'It faded', warning: 'Drop it before spending money, and pick the next problem from your backlog.' },
        ],
      },
      {
        title: 'Thresholds, kill criteria and a stop date',
        guidance: 'Decide in advance what result means double down, iterate or kill. Otherwise you’ll rationalize any result. From here on, keep emotions out of decisions.',
        fields: [
          { id: 'thresholds', type: 'long', label: 'Success thresholds: what result means double down, iterate or kill?' },
          { id: 'kill_criteria', type: 'long', label: 'Kill criteria' },
          { id: 'milestones', type: 'long', label: 'Milestones' },
          { id: 'stop_date', type: 'short', label: 'Stop date' },
        ],
      },
    ],
    gate: [
      { text: 'The idea passed the 5–7 day test.' },
      { text: 'Success thresholds, kill criteria and a stop date are written down.' },
    ],
  },

  // ------------------------------------------------------------------ 7
  {
    id: 's7', title: 'Validate before you build', fork: 'motion',
    sections: [
      {
        title: 'Run the test',
        fields: [
          { id: 'plan', type: 'long', label: 'Your validation plan (see your track’s advice above)' },
          { id: 'results', type: 'long', rows: 6, label: 'Results, compared with the thresholds you set in Step 6' },
        ],
      },
      {
        title: 'Applies to both tracks',
        guidance: 'Data tells you what happened; conversations tell you why. A failed test may mean the message, audience or channel was wrong, not the idea, so try a few angles before killing it.',
        fields: [
          { id: 'conversations', type: 'long', label: 'What respondents told you: what made them interested, what they use today, what they’d pay (this starts your first-customer list)' },
          { id: 'angles', type: 'long', label: 'Angles tried before judging (message, audience, channel)' },
          { id: 'decision', type: 'choice', label: 'Decision', options: ['Double down', 'Iterate', 'Kill'] },
        ],
      },
    ],
    gate: [
      { text: 'You hit the success thresholds you set in Step 6.' },
      { text: 'You’ve talked to people who responded and understand why.' },
      { text: 'You’ve ruled out false negatives before deciding.' },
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
          { id: 'capital_community', type: 'long', label: 'Where are the capital and community, and how will you get closer?' },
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
    s3: ['Commitments that count: letters of intent and paid pilots from a few buyers.'],
    s4: ['Default to building in private. Buyers come through relationships, not social media. Share expertise and lessons where it builds credibility with buyers.'],
    s5: [
      'Reputation: enterprise buyers look you up before meetings. You need case studies, references, a clear website and people who know the industry.',
      'Use design partners: 2–5 early customers who give feedback during the build. You keep final say on the vision.',
      'Don’t save customer opinions for after launch. Enterprise buyers expect to shape the product, and a wrong first version can burn the few relationships you have.',
      'Consider starting as a service or tech-enabled service to learn the problem before automating.',
      'Money and time: long sales cycles need more runway. Budget for months between first meeting and signed contract.',
    ],
    s7: [
      '15–20 discovery conversations with target buyers.',
      'Letters of intent or signed pilot agreements.',
      'Paid pilots or design-partner fees.',
      'A few deals moving through real procurement steps.',
      'Ignore ad-driven signups; enterprise buyers rarely come from ads, and a few signups tell you almost nothing.',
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
    s3: ['Commitments that count: many small signals, such as pre-orders and deposits.'],
    s4: ['Building in public usually helps. Share what you’re building and what’s working, and make people remember your name. Keep your specific approach and data closer.'],
    s5: ['Pick the weirdest version that excites you and launch it. Launching is cheap, so learn from usage and save user opinions for after launch.'],
    s7: [
      'Use AI to build a simple landing page with an email waitlist and a short form.',
      'Run ads to it for about $50/day. If you hit your thresholds within 72 hours, double down.',
      'Set thresholds in advance: target cost per signup, landing page conversion rate, percentage of signups who complete the form, and what result means double down, iterate or kill.',
      'Test willingness to pay, not just interest. Show a price, offer a refundable pre-order or deposit, or add a “Buy” button that leads to the waitlist, and follow up with people who click.',
      'Pick the right channel. Meta works for consumers and some small businesses. For B2B, LinkedIn ads, Google search ads or targeted outreach often work better.',
      'Check sample size. About $150 over 72 hours may produce only a few signups: enough to spot a strong signal but not to trust a weak one. Treat it as a first filter.',
    ],
    s8: ['Build within about a week using AI, notify the waitlist, and keep the ads running.', 'Aim for closer to 100 customers to see real patterns.'],
    s9: ['Cost per signup and landing page conversion.', 'Activation rate.', 'Retention by weekly or monthly cohort.', 'Customer acquisition cost vs. lifetime value.'],
  },
};

export const FUNDING_TRACKS = {
  bootstrap: {
    name: 'Bootstrapped or customer-funded',
    points: [
      'Unless you need VC money, don’t take it.',
      'Use when you don’t yet have product-market fit or can scale without outside capital. You’ll raise on much better terms after you find fit.',
      'Customer-funded: pre-sales, paid pilots, design-partner fees or services revenue pay for development and prove demand.',
      'Angels: smaller checks, more flexible, less pressure for huge outcomes.',
      'Non-dilutive capital: government grants and contracts (for example SBIR/STTR in the US, relevant to robotics, defense, energy and health), revenue-based financing, venture debt or equipment financing.',
      'Hybrid path: self-fund until there’s proof, then raise from a position of strength.',
    ],
  },
  vc: {
    name: 'VC-funded',
    points: [
      'Fits when you have proven product-market fit and revenue, and need money to scale efficiently (for example, $1 invested becomes $2 in revenue). Investors also look at growth rate, retention, margins and market size.',
      'Or when you have enough reputation to raise (prestigious degree, investor connections, industry standing).',
      'Requires the chance of a very large outcome. A great business with a modest ceiling is usually a poor fit.',
      'Funding is widely seen as binary right now: big money or nothing. Check that against your specific sector and stage.',
      'Location matters less than network and investor access, but being near capital and community still helps.',
      'Costs: dilution, board control, pressure to grow fast and a timeline to exit.',
    ],
  },
};

/** Which funding-track advice applies to a Step 4 funding choice. */
export function fundingTrackFor(choice) {
  if (!choice) return null;
  if (choice === 'VC' || choice === 'Strategic investors') return 'vc';
  return 'bootstrap';
}

// ---------------------------------------------------------------- product idea quick scorecard
// [id, category, question, type, low, high]
// type 'gate' = Pass / Fail (Pass means "yes"). type 'scored' = 1–5, where 5 is always best for you.
// The id is how saved answers are stored: never reuse or renumber an id. New questions get a new id (next free: q44).
export const SCORECARD = [
  ['q1', 'Purpose', 'Can you describe the customer problem you’re solving in one sentence?', 'gate'],
  ['q2', 'Purpose', 'How much do you care about this problem beyond revenue?', 'scored', 'Only for the money', 'Would work on it unpaid'],
  ['q3', 'Purpose', 'How likely are you to still care about this in five years?', 'scored', 'I’d get bored', 'Still excited'],
  ['q37', 'Problem', 'How good is your answer to “why hasn’t this been solved already?”', 'scored', 'Nobody thought of it', 'Only recently possible, or incumbents ignore this segment'],
  ['q38', 'Problem', 'How big is this problem: a feature, a product or a company?', 'scored', 'A feature an existing platform could add in a quarter', 'Big enough to build a company on'],
  ['q39', 'Problem', 'How well do you know this problem firsthand?', 'scored', 'Outsider', 'I’ve lived it, or know the people who do'],
  ['q4', 'Growth', 'Is the industry growing?', 'gate'],
  ['q5', 'Growth', 'How fast are customer budgets for this category rising?', 'scored', 'Shrinking', 'Rising fast'],
  ['q6', 'Growth', 'How much venture or corporate capital is moving in (funding, M&A)?', 'scored', 'None', 'A lot'],
  ['q7', 'Growth', 'How fast is hiring in the industry increasing?', 'scored', 'Falling', 'Growing fast'],
  ['q8', 'Growth', 'How strong are the structural tailwinds (technology, regulation, demographics, cost curves)?', 'scored', 'None', 'Very strong'],
  ['q9', 'Growth', 'Can you explain why now: what changed in the last 2–3 years that makes this possible?', 'gate'],
  ['q10', 'Growth', 'How steady is the industry through economic cycles (interest rates, commodity prices, government budgets)?', 'scored', 'Booms and busts', 'Steady'],
  ['q11', 'Customer', 'How urgent is the problem for customers?', 'scored', 'Nice-to-have', 'Urgent'],
  ['q41', 'Customer', 'How big could this business get?', 'scored', 'A small niche', 'A very large market'],
  ['q12', 'Customer', 'Can you name who owns the budget to solve it, and roughly how big it is?', 'gate'],
  ['q13', 'Customer', 'Will customers pay for quality and outcomes, or compare on price alone?', 'scored', 'Price alone', 'Pay for quality'],
  ['q14', 'Customer', 'How well can you afford the typical sales cycle?', 'scored', 'Too long to afford', 'Short or easily affordable'],
  ['q42', 'Customer', 'Does the likely price pay for the way you’d have to sell it?', 'scored', 'Small deals that need long sales cycles', 'Deal size easily covers the cost of selling'],
  ['q15', 'Customer', 'How much real evidence do you have that customers feel this pain?', 'scored', 'Just my hunch', 'Confirmed by real buyers (15–20 conversations, or signups and pre-orders)'],
  ['q40', 'Customer', 'How easily can you reach these customers?', 'scored', 'No idea where they are', 'I can name 20–30 who’d take my call, or they gather where I can reach them'],
  ['q16', 'Regulation', 'How light is the regulatory burden, in time and money?', 'scored', 'Heavy and costly', 'Light or none'],
  ['q17', 'Regulation', 'Can you afford 12–24 months of compliance work (or is none needed)?', 'gate'],
  ['q20', 'Regulation', 'If you solve compliance, how strong a moat does it give you?', 'scored', 'No moat', 'Strong moat'],
  ['q21', 'Skills', 'Could you hold a high-level conversation with an industry expert in this product category or industry?', 'gate'],
  ['q22', 'Talent', 'How easily can you hire people with deep industry experience?', 'scored', 'Very hard', 'Easy'],
  ['q23', 'Competition', 'How open is the market to a newcomer?', 'scored', 'Dominated by a few incumbents', 'Fragmented'],
  ['q24', 'Competition', 'How little resistance would you face from competitors?', 'scored', 'Strong players would fight hard', 'No one strong would fight'],
  ['q25', 'Competition', 'Can you say why customers would switch from their current alternative, including the status quo?', 'gate'],
  ['q26', 'Defensibility', 'How hard would it be for a well-funded competitor to copy you within 18 months?', 'scored', 'Easy to copy', 'Very hard to copy'],
  ['q27', 'Defensibility', 'How strong are your network effects, proprietary data, switching costs or integrations?', 'scored', 'None', 'Strong'],
  ['q28', 'Defensibility', 'How safe is this from AI commoditizing it, or a tiny startup matching you?', 'scored', 'Easily matched', 'Hard to match'],
  ['q29', 'Defensibility', 'How much does AI make this industry newly accessible to you?', 'scored', 'Not at all', 'Opens it right up'],
  ['q30', 'Expansion', 'How clear is the narrow beachhead segment you could win first?', 'scored', 'No clear segment', 'Clear and winnable'],
  ['q31', 'Expansion', 'How much room is there to grow into adjacent segments afterward?', 'scored', 'None', 'Lots'],
  ['q33', 'Execution', 'How clear is the right way in: build, buy or partner?', 'scored', 'Unclear', 'Clear'],
  ['q34', 'Execution', 'Do you have the capital and patience to reach meaningful revenue?', 'gate'],
  ['q35', 'Ecosystem', 'How open are the partners, integrators or distributors you’d need?', 'scored', 'Closed to newcomers', 'Open, or none needed'],
  ['q43', 'Conviction', 'Does the idea still excite you after 5–7 days?', 'gate'],
].map(([id, category, question, type, low, high], i) => ({ id, n: i + 1, category, question, type, low, high }));

export const TRUISMS = [
  'Commit to one idea at a time.',
  'Protect your focus at all costs. There are always a million things to do, but only 1–3 that move the needle at any given time.',
  'Protect your ambition at all costs. People, including friends and family, will try to “bring you back to reality.” This is a test of how badly you want it.',
  'Life is going to punch you in the face, kick you while you’re down, and then pick you back up just so it can body slam you. It will happen. Get back up and keep going.',
  'Most everything you build will die. Every failure is tuition, and nothing is wasted as long as you’re honest enough to learn from it and bold enough to build again.',
];
