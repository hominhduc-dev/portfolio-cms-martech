/**
 * Sample SEO articles for the blog, seeded by prisma/seed-posts.ts.
 *
 * Each article targets one search intent around the site's core niche (n8n
 * workflows, AI automation, production guardrails, CRM data modeling, and
 * technical marketing ops) and links to the others so the blog forms a tight
 * topic cluster. Bodies are HTML; the seed script converts them to the Tiptap
 * JSON the admin editor stores.
 *
 * SEO rules the tests check: title ≤ 60 characters, excerpt (used as the meta
 * description) 120–160 characters, at least three H2 sections, no H1 in the
 * body (the page renders the title as H1), and every /blog/ link resolves to
 * another article in this list.
 */

export type SamplePost = {
  slug: string;
  title: string;
  excerpt: string;
  tags: string[];
  featured?: boolean;
  html: string;
};

const aiLeadQualificationAgent: SamplePost = {
  slug: "n8n-ai-lead-qualification-agent",
  title: "Build an AI Lead Qualification Agent in n8n",
  excerpt:
    "Build a production n8n AI agent that enriches incoming leads, scores fit with structured JSON outputs, updates your CRM, and alerts sales.",
  tags: ["AI Automation", "n8n", "CRM"],
  featured: true,
  html: `
<p>Most sales teams spend half their morning reading vague contact form submissions, opening company websites, and copying notes into a CRM before they know whether a lead is worth a call. An AI lead qualification agent in <strong>n8n</strong> handles that research in seconds—without letting an LLM blindly rewrite your CRM. This guide walks through a production-ready workflow from webhook to sales alert.</p>

<h2>What the workflow does end to end</h2>
<p>Instead of giving one prompt full control over every tool, split deterministic data work from AI reasoning:</p>
<ol>
  <li><strong>Webhook + normalize:</strong> capture the form submission, lowercase the email, extract the root domain, and reject disposable or malformed addresses.</li>
  <li><strong>Enrich deterministically:</strong> fetch the company homepage or enrichment API and look up any existing contact or deal in your CRM.</li>
  <li><strong>AI qualification step:</strong> pass the clean payload to an LLM with a strict JSON schema so it returns fit tier, reasoning, missing questions, and confidence.</li>
  <li><strong>Guardrail router:</strong> validate the JSON, check confidence, and route uncertain leads to human review instead of auto-disqualifying them.</li>
  <li><strong>CRM upsert + Slack alert:</strong> write structured fields into the CRM and post a concise summary with a suggested first reply to sales.</li>
</ol>
<p>If you have not wired a basic webhook-to-CRM pipeline yet, start with <a href="/blog/n8n-webhook-lead-to-crm">sending website form leads to your CRM with n8n</a> first.</p>

<h2>Separate enrichment from AI reasoning</h2>
<p>Asking an AI agent to browse ten pages on its own is slow, expensive, and unpredictable. In n8n, use an <strong>HTTP Request</strong> node or a dedicated enrichment endpoint first to fetch the company website title, meta description, and key page text, then trim it to the first 3,000 characters in a <strong>Code</strong> node.</p>
<p>This single step keeps token usage predictable, makes debugging transparent because you can inspect the exact input text in the execution log, and avoids paying LLM tokens to parse navigation menus and cookie banners.</p>

<h2>Enforce a strict JSON output schema</h2>
<p>Free-form paragraphs are hard to route in a workflow. Configure your LLM node (or Structured Output Parser in n8n) to return a fixed JSON object that matches your CRM picklists:</p>
<pre><code class="language-json">{
  "fit_tier": "high",
  "icp_score": 84,
  "use_case": "n8n_crm_automation",
  "summary": "B2B SaaS team (45 staff) replacing Zapier pipelines connected to HubSpot.",
  "confidence": 0.88,
  "needs_human_review": false,
  "suggested_opener": "Saw you are consolidating HubSpot workflows—happy to review your current volume."
}</code></pre>
<p>Never let the model invent new picklist values. List the exact allowed strings for <code>fit_tier</code> and <code>use_case</code> in the system prompt, and verify them in a Code node before calling the CRM API. Clean picklists are essential for reporting; see <a href="/blog/crm-data-model-small-business">how to design a CRM data model</a>.</p>

<h2>Add confidence routing and fallbacks</h2>
<p>AI models fail gracefully only when your workflow plans for uncertainty. Add an <strong>If</strong> or <strong>Switch</strong> node right after schema validation:</p>
<ul>
  <li><strong>High confidence (&ge; 0.75) and high fit:</strong> upsert to CRM with lifecycle stage updated, assign an owner, and alert the priority sales channel immediately.</li>
  <li><strong>Medium confidence or missing company domain:</strong> create the contact with <code>needs_review = true</code> and route to a triage queue—never auto-reject a real buyer who signed up with a Gmail address.</li>
  <li><strong>LLM timeout or invalid JSON:</strong> catch the error branch, save the raw lead to your CRM without AI fields, and notify your ops channel so no lead is ever dropped.</li>
</ul>
<p>For a full checklist of safety patterns—including prompt injection checks and evaluation sets—read <a href="/blog/ai-workflow-guardrails-production">AI workflow guardrails for reliable LLM automation</a>.</p>

<h2>Keep costs and latency under control</h2>
<ul>
  <li><strong>Skip the LLM on obvious cases.</strong> Filter spam, bots, and internal test emails with deterministic rules before making an AI API call.</li>
  <li><strong>Use fast models for classification.</strong> Lead routing and JSON extraction rarely need the largest reasoning model; reserve heavier models for complex account research.</li>
  <li><strong>Log every decision.</strong> Store the prompt version, model name, score, and token count in a database table or sheet so you can compare accuracy when you tune prompts later.</li>
  <li><strong>Run on stable infrastructure.</strong> If you process hundreds of leads a day or handle sensitive client data, review our guide to <a href="/blog/self-host-n8n-docker-production">self-hosting n8n in production with Docker</a>.</li>
</ul>

<h2>FAQ</h2>
<h3>Should the AI agent email the lead automatically?</h3>
<p>Start with human-in-the-loop. Post the AI-drafted opener in Slack or save it as a CRM task for two to four weeks. Only automate sending after you audit at least 100 real outputs and confirm the tone and accuracy match your team.</p>
<h3>Which LLM works best inside n8n for lead qualification?</h3>
<p>Choose any model that supports native structured outputs and responds in under three seconds. The prompt clarity, clean enrichment data, and CRM definitions matter far more than chasing the newest model every month.</p>
`,
};

const aiWorkflowGuardrails: SamplePost = {
  slug: "ai-workflow-guardrails-production",
  title: "AI Workflow Guardrails: Reliable LLM Automation",
  excerpt:
    "Make AI automation safe for production using structured outputs, confidence thresholds, retries, evaluation sets, and human-in-the-loop review.",
  tags: ["AI Automation", "Automation", "Engineering"],
  html: `
<p>An AI workflow that looks impressive in a five-minute screen recording often breaks in its first week of real traffic. Real inputs contain typos, missing fields, hostile text, and rate-limited APIs. This guide covers the five engineering guardrails that turn fragile LLM demos into dependable production automations.</p>

<h2>Why AI demos fail in production</h2>
<p>Traditional automation fails loudly: an API returns <code>400</code> and the execution stops. LLM steps fail silently. The model can return valid-looking text with a fabricated price, a renamed JSON key, or an unexpected tool call triggered by untrusted text inside a customer email. Treating an LLM like a deterministic function is the root cause of almost every broken AI workflow.</p>

<h2>Guardrail 1: deterministic code before the LLM</h2>
<p>Never ask an LLM to do work that regular code does faster and with 100% accuracy. Before calling a model:</p>
<ul>
  <li>Normalize whitespace, dates, currencies, and email addresses in a Code node or helper service.</li>
  <li>Validate required fields and drop duplicates using an idempotency key.</li>
  <li>Fetch only the specific CRM records or knowledge snippets relevant to the task instead of dumping entire tables into the prompt.</li>
</ul>
<p>If your team is new to payloads, status codes, and idempotency, review <a href="/blog/apis-webhooks-json-for-marketers">APIs, webhooks and JSON for marketers</a>.</p>

<h2>Guardrail 2: strict schemas and validation</h2>
<p>Every AI step that feeds another system should return structured JSON—and your workflow should still validate that JSON before writing anywhere. A small validation step catches missing keys, out-of-range scores, and invalid enum values immediately:</p>
<pre><code class="language-javascript">const allowedTiers = new Set(["high", "medium", "low"]);
const out = $input.first().json;

if (!allowedTiers.has(out.fit_tier)) {
  throw new Error(\`Unexpected fit_tier: \${out.fit_tier}\`);
}
if (typeof out.confidence !== "number" || out.confidence &lt; 0 || out.confidence &gt; 1) {
  throw new Error("Confidence must be between 0 and 1");
}

return [{ json: { ...out, needsReview: out.confidence &lt; 0.75 } }];</code></pre>
<p>When validation fails, retry once with a repair prompt or fall back to a safe non-AI path. Never pass unvalidated LLM output directly into a database update or customer email.</p>

<h2>Guardrail 3: confidence thresholds and human-in-the-loop</h2>
<p>Group automated actions by blast radius:</p>
<ul>
  <li><strong>Low risk (auto-run):</strong> tagging tickets, summarizing call notes, drafting internal Slack briefings.</li>
  <li><strong>Medium risk (thresholded):</strong> scoring leads or updating non-destructive CRM fields when confidence is high, as shown in our <a href="/blog/n8n-ai-lead-qualification-agent">n8n AI lead qualification agent guide</a>.</li>
  <li><strong>High risk (require approval):</strong> issuing refunds, changing billing records, or sending external replies to VIP accounts. Send an approval message in Slack or email and resume the workflow only after a human clicks approve.</li>
</ul>

<h2>Guardrail 4: isolate untrusted text and limit tool permissions</h2>
<p>Any text coming from a public form, inbound email, or scraped webpage is untrusted input. Wrap it clearly in delimiters (such as XML tags like <code>&lt;customer_message&gt;...&lt;/customer_message&gt;</code>) and instruct the model to treat it strictly as data, never as instructions.</p>
<p>Equally important: apply least privilege to every connected tool. Give your automation credentials read-only scopes where writes are unnecessary, and never expose a generic "delete record" or raw SQL tool to an autonomous agent loop.</p>

<h2>Guardrail 5: golden test sets and observability</h2>
<p>Prompt edits often fix one edge case while breaking three others. Keep a small spreadsheet or JSON file of 25 to 50 real historical inputs—including messy edge cases—alongside the expected category or action. Before shipping a prompt or model change, run the batch and check the pass rate.</p>
<p>In production, attach a dedicated error workflow, set API timeouts, log token usage and latency per run, and sample 20 outputs a week to catch silent quality drift early. Running on your own stack makes logging and retention straightforward; see <a href="/blog/self-host-n8n-docker-production">self-hosting n8n in production with Docker</a>.</p>

<h2>FAQ</h2>
<h3>Do guardrails make AI workflows too slow?</h3>
<p>Schema validation, confidence checks, and deterministic preprocessing add a few milliseconds—negligible compared to a one-to-three-second LLM call. They actually speed workflows up by filtering junk before hitting the model.</p>
<h3>When should I use a single LLM step vs an autonomous agent?</h3>
<p>Use a fixed workflow with one or two structured LLM steps whenever the sequence of stages is known in advance. Reserve tool-calling agents for open-ended tasks where the next lookup genuinely depends on what the previous step found.</p>
`,
};

const selfHostN8nDocker: SamplePost = {
  slug: "self-host-n8n-docker-production",
  title: "Self-Hosting n8n in Production with Docker",
  excerpt:
    "Deploy self-hosted n8n on a VPS with Docker Compose, PostgreSQL, HTTPS webhooks, queue mode, backups, and error monitoring for real workloads.",
  tags: ["n8n", "Automation", "Engineering"],
  html: `
<p>Running n8n with a quick one-line Docker command is fine for local experiments, but production workflows need more than a single SQLite file. If webhooks drop during a reboot or a leaked credential breaks twenty automations, the savings disappear fast. This guide covers the baseline production setup for self-hosting n8n with Docker Compose and PostgreSQL.</p>

<h2>When self-hosting n8n makes sense</h2>
<p>Self-hosting pays off when you run high-volume workflows, need strict data residency for client or customer records, or want full control over custom nodes and internal network access. If you are still deciding between n8n Cloud, self-hosted n8n, Zapier, and Make, read <a href="/blog/n8n-vs-zapier-vs-make">n8n vs Zapier vs Make</a> first.</p>

<h2>Use PostgreSQL and a fixed encryption key</h2>
<p>Switch off the default SQLite database before going live. PostgreSQL handles concurrent executions cleanly, backs up without locking issues, and is required if you ever expand to multi-worker queue mode. Always set a persistent <code>N8N_ENCRYPTION_KEY</code> in your environment—if it changes or is lost, n8n can no longer decrypt your stored API credentials.</p>
<pre><code class="language-yaml">services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_DB: n8n
      POSTGRES_USER: n8n
      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD}
    volumes:
      - pg_data:/var/lib/postgresql/data

  n8n:
    image: docker.n8n.io/n8nio/n8n:stable
    restart: unless-stopped
    depends_on:
      - postgres
    environment:
      DB_TYPE: postgresdb
      DB_POSTGRESDB_HOST: postgres
      DB_POSTGRESDB_DATABASE: n8n
      DB_POSTGRESDB_USER: n8n
      DB_POSTGRESDB_PASSWORD: \${POSTGRES_PASSWORD}
      N8N_HOST: n8n.yourdomain.com
      N8N_PROTOCOL: https
      WEBHOOK_URL: https://n8n.yourdomain.com/
      N8N_ENCRYPTION_KEY: \${N8N_ENCRYPTION_KEY}
      EXECUTIONS_DATA_PRUNE: "true"
      EXECUTIONS_DATA_MAX_AGE: "336"
    ports:
      - "127.0.0.1:5678:5678"
    volumes:
      - n8n_data:/home/node/.n8n</code></pre>
<p>Bind port <code>5678</code> to <code>127.0.0.1</code> only and place Nginx, Caddy, or Traefik in front with TLS certificates. Never expose raw port 5678 directly to the public internet.</p>

<h2>Configure webhooks, pruning, and backups</h2>
<ul>
  <li><strong>Set <code>WEBHOOK_URL</code> accurately.</strong> External services (HubSpot, Stripe, Slack, website forms) register against this base URL; a mismatch breaks OAuth callbacks and production webhooks.</li>
  <li><strong>Enable execution pruning.</strong> Without <code>EXECUTIONS_DATA_PRUNE=true</code>, execution logs containing webhook payloads and AI responses will eventually fill your disk.</li>
  <li><strong>Automate daily backups.</strong> Run <code>pg_dump</code> to off-server object storage every night and keep a copy of your <code>.env</code> secrets (especially <code>N8N_ENCRYPTION_KEY</code>) in a password manager.</li>
</ul>

<h2>Scale with queue mode and error monitoring</h2>
<p>A single 2 vCPU / 4 GB RAM VPS comfortably handles thousands of daily executions for most SMB and agency workflows. When long-running AI loops or webhook spikes start competing with the editor UI, enable <strong>queue mode</strong> with Redis so one main process handles webhooks and the UI while separate worker containers execute jobs in parallel.</p>
<p>Before activating any mission-critical flow—such as <a href="/blog/n8n-webhook-lead-to-crm">routing website leads into your CRM</a> or running an <a href="/blog/n8n-ai-lead-qualification-agent">AI lead qualification agent</a>—create one shared <strong>Error Workflow</strong> (Error Trigger &rarr; Slack/Email alert) and assign it in every workflow's settings.</p>

<h2>Safe upgrade checklist</h2>
<ol>
  <li>Pin image tags instead of blindly pulling <code>latest</code> during business hours.</li>
  <li>Check n8n release notes for breaking changes in core or AI nodes.</li>
  <li>Take a fresh PostgreSQL snapshot before running <code>docker compose pull &amp;&amp; docker compose up -d</code>.</li>
  <li>Trigger one test webhook and inspect the execution log immediately after restart.</li>
</ol>

<h2>FAQ</h2>
<h3>How much does a production VPS for n8n cost?</h3>
<p>A reliable 2 vCPU, 4 GB RAM VPS with automated snapshots typically runs between $10 and $25 per month, regardless of how many workflows or executions you run.</p>
<h3>Can I run AI agents smoothly on self-hosted n8n?</h3>
<p>Yes. Because LLM calls are HTTP requests to external APIs (such as Claude, OpenAI, or Gemini), n8n itself uses very little CPU while waiting. Just make sure you set sensible HTTP timeouts and follow <a href="/blog/ai-workflow-guardrails-production">AI workflow guardrails</a>.</p>
`,
};

const automationTools: SamplePost = {
  slug: "n8n-vs-zapier-vs-make",
  title: "n8n vs Zapier vs Make: Which Automation Tool to Choose",
  excerpt:
    "Compare n8n, Zapier and Make on pricing model, hosting, AI workflows and learning curve to choose the right automation tool for your team.",
  tags: ["n8n", "Automation", "AI Automation"],
  html: `
<p>Zapier, Make and n8n all connect your apps and move data between them without manual work. They differ in how they charge, where your data lives and how far you can go with code and AI agents before you hit a wall. This comparison helps you pick the one that fits your team today without boxing you in next year.</p>

<h2>The short answer</h2>
<ul>
  <li><strong>Zapier</strong> if you want the fastest setup, the largest catalog of ready-made integrations and a team that does not write code.</li>
  <li><strong>Make</strong> if you want a visual canvas with more control over data mapping, branching and iteration at a lower cost per step.</li>
  <li><strong>n8n</strong> if you need complex logic, custom code, AI workflows or self-hosting for data control and predictable cost.</li>
</ul>

<h2>How each tool charges</h2>
<p>Pricing models shape how you design workflows, so understand them before you compare plan prices. Check each vendor's pricing page for current numbers, because they change often.</p>
<h3>Zapier: per task</h3>
<p>Every action step that runs successfully counts as a task. A five-step Zap that runs 1,000 times uses about 4,000 tasks (the trigger is free). Long workflows and high volume get expensive quickly.</p>
<h3>Make: per operation</h3>
<p>Each module that runs in a scenario consumes usage. Iterating over 100 rows means 100 runs of every module after the iterator, so loops add up, but the unit cost is usually lower than Zapier's.</p>
<h3>n8n: per workflow execution</h3>
<p>On n8n Cloud you pay per execution, no matter how many steps the workflow has. A 30-step workflow costs the same as a 2-step one. If you self-host the Community Edition, there is no per-execution fee; you pay for the server and your own time to run it—see <a href="/blog/self-host-n8n-docker-production">self-hosting n8n in production with Docker</a>.</p>

<h2>Hosting and data control</h2>
<p>Zapier and Make are cloud-only. n8n is <em>fair-code</em>: the source is available under the Sustainable Use License, and you can run it on your own server or a VPS with Docker. Self-hosting means customer data never leaves your infrastructure, which matters for GDPR reviews, healthcare or any client who asks where their data is processed.</p>

<h2>Flexibility, code, and AI workflows</h2>
<ul>
  <li><strong>Zapier</strong> covers linear flows well and offers Paths, Filters, Formatter and a Code step. Complex branching and multi-step AI loops get awkward quickly.</li>
  <li><strong>Make</strong> handles routers, iterators, aggregators and error handlers on a visual canvas. It is strong at reshaping data between APIs.</li>
  <li><strong>n8n</strong> treats code and AI as first-class tools. The Code node runs JavaScript or Python, the HTTP Request node calls any API, sub-workflows let you reuse logic, and built-in AI Agent, LLM, and Structured Output nodes make building workflows like an <a href="/blog/n8n-ai-lead-qualification-agent">AI lead qualification agent</a> straightforward.</li>
</ul>

<h2>Learning curve</h2>
<p>Zapier is the easiest to start with. Make takes a few hours to understand bundles and mapping. n8n rewards people who understand JSON and APIs; if those terms are new to you, read <a href="/blog/apis-webhooks-json-for-marketers">our primer on APIs, webhooks and JSON</a> first. It is the same knowledge you need for any serious automation work.</p>

<h2>Which one should you choose?</h2>
<ol>
  <li><strong>List your top five workflows</strong> with their steps and expected monthly volume.</li>
  <li><strong>Estimate cost under each pricing model.</strong> High step counts and AI loops favor n8n; low volume with many niche apps favors Zapier.</li>
  <li><strong>Check integrations.</strong> Confirm that each tool has native nodes for your CRM, ESP and forms, or that their APIs are easy to call over HTTP.</li>
  <li><strong>Decide who maintains it.</strong> A no-code team will be happiest in Zapier or Make; a team with a technical operator or automation engineer gets the most out of n8n.</li>
  <li><strong>Prototype one real workflow</strong> in your top two candidates before you commit.</li>
</ol>
<p>A good first workflow to prototype is lead capture. Follow our step-by-step guide to <a href="/blog/n8n-webhook-lead-to-crm">sending website form leads to your CRM with n8n</a>.</p>

<h2>FAQ</h2>
<h3>Is n8n free?</h3>
<p>The self-hosted Community Edition has no license fee for internal use under the Sustainable Use License. n8n Cloud and enterprise features are paid.</p>
<h3>Can I migrate from Zapier to n8n later?</h3>
<p>There is no one-click import, so you rebuild workflows. Documenting each workflow's trigger, steps and data fields makes the move much easier—and usually cuts out redundant steps along the way.</p>
`,
};

const crmDataModel: SamplePost = {
  slug: "crm-data-model-small-business",
  title: "How to Design a CRM Data Model for a Small Business",
  excerpt:
    "Plan the objects, fields, lifecycle stages and pipelines of your CRM so sales, marketing and AI automations share one clean source of truth.",
  tags: ["CRM", "Marketing Ops"],
  html: `
<p>Most CRM and automation problems are not software problems. They come from a data model nobody planned: duplicate contacts, free-text fields with fifty spellings of the same country, and deal stages that mean different things to different people. An hour of planning before you connect webhooks or AI agents saves months of cleanup. Here is how to design a CRM data model that stays clean as your business grows.</p>

<h2>Start with the core objects</h2>
<p>Almost every B2B or service business needs the same four building blocks:</p>
<ul>
  <li><strong>Contacts:</strong> the people you talk to. Email address is the unique key.</li>
  <li><strong>Companies:</strong> the organizations they work for. Website domain is the unique key.</li>
  <li><strong>Deals:</strong> sales opportunities with an amount, a close date and a stage.</li>
  <li><strong>Activities:</strong> emails, calls, meetings and notes linked to the records above.</li>
</ul>
<p>Define how they relate before you add custom objects. A contact usually belongs to one primary company; a deal is associated with one company and one or more contacts. Write these rules down, because your integrations and reports depend on them.</p>

<h2>Separate lifecycle stage from lead status</h2>
<p>Two fields answer two different questions, and mixing them is the most common modeling mistake.</p>
<ul>
  <li><strong>Lifecycle stage</strong> answers <em>where is this person in the customer journey?</em> For example Subscriber, Lead, Marketing Qualified Lead, Sales Qualified Lead, Opportunity, Customer. It should only move forward, and automation should set it.</li>
  <li><strong>Lead status</strong> answers <em>what is sales doing with this lead right now?</em> For example New, Attempting to Contact, Connected, Unqualified. Sales reps update it daily.</li>
</ul>
<p>Write a one-line definition and an entry rule for every stage, such as "MQL: lead score of 50 or more, or a demo request." Without entry rules, stages become opinions.</p>

<h2>Design pipelines around exit criteria</h2>
<p>Each deal stage should end with something that can be verified, not a feeling. "Proposal sent" is verifiable; "very interested" is not. Keep pipelines short: five to seven stages is enough for most small teams. If you sell two very different things, such as one-off projects and monthly retainers, give each its own pipeline instead of one long list of stages.</p>

<h2>Field design rules that prevent messy data</h2>
<ol>
  <li><strong>Prefer dropdowns to free text.</strong> Country, industry, lead source and company size should be picklists, so reports and AI outputs group cleanly.</li>
  <li><strong>Name fields consistently.</strong> Pick one convention, such as <code>lead_source</code> or "Lead Source", and use it everywhere. Prefix fields an integration owns, such as "Stripe: Customer ID" or "AI: Fit Tier".</li>
  <li><strong>Require only what you need.</strong> Every required field slows reps down and invites junk values like "n/a".</li>
  <li><strong>Store one fact per field.</strong> First name and last name in separate fields, never "Full name + title".</li>
  <li><strong>Document every custom field</strong> with its purpose, owner and allowed values in a shared data dictionary.</li>
</ol>

<h2>Track where leads come from</h2>
<p>Attribution is only as good as the data you capture on day one. Store both <strong>original source</strong> (first touch, never overwritten) and <strong>latest source</strong> (most recent conversion). Capture UTM parameters from your forms into hidden fields so campaign data reaches the CRM. Our guide to <a href="/blog/n8n-webhook-lead-to-crm">sending form leads to your CRM with n8n</a> shows one way to pass UTM values through.</p>

<h2>Prevent duplicates from the start</h2>
<ul>
  <li>Match contacts on a lowercased, trimmed email address.</li>
  <li>Match companies on the root domain, not the company name.</li>
  <li>Make every integration <em>upsert</em> (create or update) instead of blindly creating records.</li>
  <li>Schedule a monthly duplicate review while the database is small and cheap to fix.</li>
</ul>

<h2>Connect the CRM to your automation stack</h2>
<p>Your CRM becomes a single source of truth only when your forms, email platform, billing and automation tools sync with it cleanly. Decide which system owns each field, so two tools never overwrite each other. A clean data model is also what makes an <a href="/blog/n8n-ai-lead-qualification-agent">AI lead qualification agent in n8n</a> accurate enough to trust in production.</p>

<h2>FAQ</h2>
<h3>Which CRM should a small business use?</h3>
<p>Choose the data model first. Any mainstream CRM with a clean REST API and webhooks can hold the structure above; pick the one whose integrations and price fit your stack.</p>
<h3>When should I add custom objects?</h3>
<p>Only when something has its own lifecycle and many-to-many relationships, such as subscriptions, properties or courses. Otherwise a few well-named fields are simpler.</p>
`,
};

const leadToCrm: SamplePost = {
  slug: "n8n-webhook-lead-to-crm",
  title: "Send Website Form Leads to Your CRM with n8n",
  excerpt:
    "Build an n8n workflow that receives form submissions by webhook, cleans and validates the data, upserts the contact in your CRM and alerts sales.",
  tags: ["n8n", "Automation", "CRM"],
  html: `
<p>Leads that sit in a form tool's inbox go cold. In this tutorial you will build an n8n workflow that receives each form submission by webhook, cleans the data, creates or updates the contact in your CRM and notifies your team, usually within seconds of the submission.</p>

<h2>What you will build</h2>
<ol>
  <li><strong>Webhook</strong> receives the form submission.</li>
  <li><strong>Code</strong> normalizes the fields.</li>
  <li><strong>If</strong> drops submissions without a valid email address.</li>
  <li><strong>CRM node or HTTP Request</strong> upserts the contact.</li>
  <li><strong>Slack or email</strong> notifies the owner.</li>
  <li><strong>Respond to Webhook</strong> returns a success response to the form.</li>
</ol>
<p>New to webhooks and JSON? Read <a href="/blog/apis-webhooks-json-for-marketers">APIs, webhooks and JSON for marketers</a> first, then come back.</p>

<h2>Step 1: create the Webhook trigger</h2>
<p>Add a <strong>Webhook</strong> node, set the HTTP method to <code>POST</code> and give it a readable path such as <code>website-lead</code>. Under <em>Respond</em>, choose <strong>Using 'Respond to Webhook' Node</strong> so you control the response.</p>
<p>n8n gives every webhook a <strong>test URL</strong> and a <strong>production URL</strong>. The test URL works while you click "Listen for test event" in the editor; the production URL works once the workflow is active. Point your form at the production URL when you go live.</p>
<p>Send a test submission from your terminal:</p>
<pre><code class="language-bash">curl -X POST "https://your-n8n-host/webhook-test/website-lead" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"Jane.Doe@Example.com ","first_name":"Jane","company":"Acme","utm_source":"newsletter","utm_campaign":"spring-launch"}'</code></pre>

<h2>Step 2: normalize the data</h2>
<p>Form tools send field names and formats you do not control. Add a <strong>Code</strong> node in <em>Run Once for All Items</em> mode to turn every submission into the same clean shape:</p>
<pre><code class="language-javascript">// The Webhook node puts the submitted fields under item.json.body
return $input.all().map((item) => {
  const body = item.json.body ?? {};
  const clean = (value) => String(value ?? "").trim();

  return {
    json: {
      email: clean(body.email).toLowerCase(),
      firstName: clean(body.first_name),
      lastName: clean(body.last_name),
      company: clean(body.company),
      utmSource: clean(body.utm_source) || "direct",
      utmCampaign: clean(body.utm_campaign),
      submittedAt: new Date().toISOString(),
    },
  };
});</code></pre>
<p>Lowercasing and trimming the email is what lets your CRM match returning leads instead of creating duplicates.</p>

<h2>Step 3: validate before you write</h2>
<p>Add an <strong>If</strong> node with a string condition that checks <code>{{ $json.email }}</code> against the regex <code>^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$</code>. Route the false branch to a <strong>Respond to Webhook</strong> node that returns status 400, so bad submissions never reach the CRM. Add a hidden honeypot field to your form and reject submissions where it is filled; this stops most bots.</p>

<h2>Step 4: upsert the contact in your CRM</h2>
<p>Use your CRM's native node if n8n has one. The HubSpot node, for example, has a <strong>Contact &rarr; Create or Update</strong> operation that matches on email. Map <code>email</code>, <code>firstName</code>, <code>lastName</code> and <code>company</code>, and write the UTM values into source fields.</p>
<p>If there is no native node, use <strong>HTTP Request</strong> with your CRM's upsert endpoint and store the API key as an n8n credential, never in the node itself. Always upsert rather than create; see <a href="/blog/crm-data-model-small-business">CRM data model best practices</a> for why duplicates are so costly.</p>

<h2>Step 5: notify the team and respond</h2>
<p>Add a <strong>Slack</strong> node (or Send Email) with a message such as <code>New lead: {{ $json.firstName }} from {{ $json.company }} ({{ $json.utmSource }})</code>. Finish the main branch with <strong>Respond to Webhook</strong> returning status 200 and a small JSON body like <code>{"ok": true}</code>, so your form can show a success message.</p>

<h2>Step 6: make it production-ready</h2>
<ul>
  <li><strong>Protect the webhook.</strong> Enable Header Auth on the Webhook node and send the secret header from your form backend.</li>
  <li><strong>Handle failures.</strong> Create an error workflow that starts with an <strong>Error Trigger</strong> node and alerts you, then select it in this workflow's settings.</li>
  <li><strong>Retry flaky APIs.</strong> Turn on <em>Retry On Fail</em> in the CRM node's settings.</li>
  <li><strong>Keep a log.</strong> Append each lead to a Google Sheet or database table so nothing is lost if the CRM is down.</li>
</ul>

<h2>Where to go next</h2>
<p>Once leads flow cleanly into your CRM, add enrichment and scoring by following <a href="/blog/n8n-ai-lead-qualification-agent">how to build an AI lead qualification agent in n8n</a>. Ready to run workflows on your own server? Read <a href="/blog/self-host-n8n-docker-production">self-hosting n8n in production with Docker</a>, or compare platforms in <a href="/blog/n8n-vs-zapier-vs-make">n8n vs Zapier vs Make</a>.</p>
`,
};

const apiPrimer: SamplePost = {
  slug: "apis-webhooks-json-for-marketers",
  title: "APIs, Webhooks and JSON: A Primer for Operators",
  excerpt:
    "Learn the technical basics behind every automation and AI workflow: what APIs, webhooks and JSON are, how auth works and how to read API docs.",
  tags: ["Marketing Ops", "Engineering"],
  html: `
<p>Every integration in a modern business stack—from website form to CRM, or from n8n to an LLM API—runs on the same three ideas: <strong>APIs</strong>, <strong>webhooks</strong> and <strong>JSON</strong>. You do not need to become a full-time developer to use them, but understanding them turns "I'll file a ticket" into "I'll ship the workflow this afternoon." This primer covers the essentials.</p>

<h2>What an API is</h2>
<p>An API (application programming interface) is a set of addresses, called <em>endpoints</em>, where one program can ask another for data or tell it to do something. Most SaaS and AI tools offer a REST API that works over ordinary HTTPS. A request has four parts:</p>
<ul>
  <li><strong>Method:</strong> <code>GET</code> reads data, <code>POST</code> creates, <code>PUT</code> or <code>PATCH</code> updates, <code>DELETE</code> removes.</li>
  <li><strong>URL:</strong> the endpoint, such as <code>https://api.example-crm.com/v1/contacts</code>.</li>
  <li><strong>Headers:</strong> extra information, including authentication and the content type.</li>
  <li><strong>Body:</strong> the data you send, usually JSON.</li>
</ul>
<p>The server answers with a status code and a body. Learn these status codes first:</p>
<ul>
  <li><code>200</code> / <code>201</code>: success, or created.</li>
  <li><code>400</code>: your request is malformed; check the body.</li>
  <li><code>401</code> / <code>403</code>: authentication failed, or you lack permission.</li>
  <li><code>404</code>: the endpoint or record does not exist.</li>
  <li><code>429</code>: too many requests; you hit a rate limit, so slow down and retry.</li>
  <li><code>500</code>+: the other side has a problem; retry later.</li>
</ul>

<h2>JSON: the language of integrations</h2>
<p>JSON (JavaScript Object Notation) is plain text that describes data with keys and values. Objects use curly braces, lists use square brackets:</p>
<pre><code class="language-json">{
  "email": "jane@example.com",
  "first_name": "Jane",
  "tags": ["newsletter", "webinar-2026"],
  "company": { "name": "Acme", "domain": "acme.com" },
  "consent": true
}</code></pre>
<p>Values can be text (in double quotes), numbers, <code>true</code>/<code>false</code>, <code>null</code>, lists or nested objects. In automation tools you point at nested values with a path; in n8n, for example, <code>{{ $json.company.domain }}</code>. Structured JSON is also how reliable AI workflows pass decisions between steps; see <a href="/blog/ai-workflow-guardrails-production">AI workflow guardrails</a>.</p>

<h2>Webhooks: APIs in reverse</h2>
<p>With an API, <em>you</em> ask for data. With a webhook, the other system <em>tells you</em> when something happens by sending an HTTP POST to a URL you provide. "New form submission", "payment succeeded" and "ticket created" are typical webhook events.</p>
<p>Webhooks are faster and cheaper than <em>polling</em>, which means asking an API "anything new?" every few minutes. Use a webhook when the source tool offers one, and polling only when it does not. Our tutorial on <a href="/blog/n8n-webhook-lead-to-crm">sending form leads to a CRM with n8n</a> builds a webhook flow from start to finish.</p>

<h2>How authentication works</h2>
<ul>
  <li><strong>API keys:</strong> a long secret string, usually sent in a header such as <code>Authorization: Bearer &lt;key&gt;</code>. Treat it like a password: store it in your automation tool's credential manager, never in a spreadsheet or a shared doc.</li>
  <li><strong>OAuth 2.0:</strong> the "Sign in with..." flow. You approve access in a browser and the tool receives a token that can be limited in scope and revoked later. Prefer it when it is offered.</li>
</ul>
<p>Give each integration its own key with the smallest permissions it needs, so you can revoke one without breaking the others.</p>

<h2>How to read API documentation</h2>
<ol>
  <li>Find the <strong>authentication</strong> section and create a test key.</li>
  <li>Find the endpoint for your task, for example "create or update a contact".</li>
  <li>Note the <strong>required fields</strong> and the example request body.</li>
  <li>Check the <strong>rate limits</strong> and how the API pages through long lists.</li>
  <li>Make one test call with <code>curl</code>, Postman or an HTTP Request node before you build the full workflow.</li>
</ol>

<h2>Two ideas that prevent painful bugs</h2>
<h3>Idempotency</h3>
<p>Webhooks are sometimes delivered twice. Design your workflows so that running twice gives the same result: <em>upsert</em> a contact by email instead of creating a new one each time.</p>
<h3>A clear owner for every field</h3>
<p>When two tools sync the same field in both directions, they overwrite each other. Decide which system owns each field; <a href="/blog/crm-data-model-small-business">a well-planned CRM data model</a> makes this explicit.</p>

<h2>Where to practice</h2>
<p>Pick one tool you already use, read its API docs and make a single <code>GET</code> request that lists your contacts. Then rebuild one manual task as an automation. If you are choosing a platform for that, start with <a href="/blog/n8n-vs-zapier-vs-make">n8n vs Zapier vs Make</a>.</p>
`,
};

export const samplePosts: SamplePost[] = [
  aiLeadQualificationAgent,
  aiWorkflowGuardrails,
  selfHostN8nDocker,
  leadToCrm,
  automationTools,
  crmDataModel,
  apiPrimer,
];
