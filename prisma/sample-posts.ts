/**
 * Sample SEO articles for the blog, seeded by prisma/seed-posts.ts.
 *
 * Each article targets one search intent around the site's topics (email
 * marketing, CRM, n8n automation, marketing ops to engineering) and links to
 * the others so the blog forms a topic cluster. Bodies are HTML; the seed
 * script converts them to the Tiptap JSON the admin editor stores.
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

const emailAuthentication: SamplePost = {
  slug: "spf-dkim-dmarc-explained",
  title: "SPF, DKIM and DMARC Explained for Marketers",
  excerpt:
    "Set up SPF, DKIM and DMARC step by step, meet the Gmail and Yahoo bulk sender rules, and keep your marketing emails out of the spam folder.",
  tags: ["Email Marketing", "Deliverability"],
  featured: true,
  html: `
<p>You can write the best campaign of the year and still land in spam if mailbox providers cannot prove the email really came from you. That proof comes from three DNS records: <strong>SPF</strong>, <strong>DKIM</strong> and <strong>DMARC</strong>. This guide explains what each one does, how to set them up in the right order, and how to check that they work.</p>

<h2>Why email authentication matters now</h2>
<p>Since February 2024, Gmail and Yahoo require bulk senders (roughly 5,000 or more messages a day to their users) to authenticate their mail. Microsoft announced similar rules for Outlook.com in 2025. If you send newsletters, product updates or automated sequences, these rules apply to you:</p>
<ul>
  <li>Authenticate mail with both SPF and DKIM.</li>
  <li>Publish a DMARC record, at least with <code>p=none</code>.</li>
  <li>Make sure the domain in the visible <em>From</em> address aligns with SPF or DKIM.</li>
  <li>Offer one-click unsubscribe in marketing email and honor it within two days.</li>
  <li>Keep your spam complaint rate below 0.3%, ideally under 0.1%.</li>
</ul>
<p>Read the full list in <a href="https://support.google.com/a/answer/81126" target="_blank" rel="noopener noreferrer">Google's email sender guidelines</a>.</p>

<h2>SPF: who is allowed to send for your domain</h2>
<p>SPF (Sender Policy Framework) is a TXT record that lists the servers allowed to send email for your domain. When a message arrives, the receiving server checks whether the sending IP is on that list.</p>
<pre><code class="language-txt">yourdomain.com.  TXT  "v=spf1 include:_spf.google.com include:sendgrid.net ~all"</code></pre>
<h3>Common SPF mistakes</h3>
<ul>
  <li><strong>Two SPF records.</strong> A domain may have only one. Merge every <code>include:</code> into a single record.</li>
  <li><strong>Too many lookups.</strong> SPF allows at most 10 DNS lookups. Each <code>include:</code> counts, and so do the includes inside it. Remove tools you no longer use.</li>
  <li><strong>Checking the wrong address.</strong> SPF validates the hidden Return-Path (envelope sender), not the From address your subscribers see. That is why DMARC alignment matters.</li>
</ul>

<h2>DKIM: a signature on every message</h2>
<p>DKIM (DomainKeys Identified Mail) adds a cryptographic signature to each email. Your email service provider (ESP) signs with a private key, and you publish the matching public key in DNS under a <em>selector</em>, for example <code>s1._domainkey.yourdomain.com</code>.</p>
<p>Most ESPs give you two or three CNAME records to add. Once they are in place, turn on "custom domain signing" or "domain authentication" in the ESP so mail is signed with <strong>your</strong> domain instead of the ESP's shared one. Use 2048-bit keys where your DNS provider supports them.</p>

<h2>DMARC: the policy that ties it together</h2>
<p>DMARC tells mailbox providers what to do when a message fails authentication, and sends you reports about who is sending mail as your domain. A message passes DMARC when SPF or DKIM passes <em>and</em> the passing domain aligns with the From domain.</p>
<pre><code class="language-txt">_dmarc.yourdomain.com.  TXT  "v=DMARC1; p=none; rua=mailto:dmarc-reports@yourdomain.com"</code></pre>
<h3>Roll out DMARC in three stages</h3>
<ol>
  <li><strong>Monitor with <code>p=none</code>.</strong> Collect aggregate reports for two to four weeks and find every service that sends as your domain: your ESP, CRM, help desk, invoicing tool.</li>
  <li><strong>Quarantine.</strong> When every legitimate sender passes, move to <code>p=quarantine</code>. You can start with <code>pct=25</code> to apply it to a share of failing mail.</li>
  <li><strong>Reject.</strong> Finish with <code>p=reject</code> so spoofed mail is refused outright.</li>
</ol>
<p>Raw DMARC reports are XML files. A free report analyzer makes them readable; <a href="https://dmarc.org/resources/products-and-services/" target="_blank" rel="noopener noreferrer">dmarc.org lists several</a>.</p>

<h2>How to check your setup</h2>
<ul>
  <li>Look up the records from a terminal: <code>nslookup -type=txt _dmarc.yourdomain.com</code> or <code>dig TXT yourdomain.com</code>.</li>
  <li>Send a test email to a Gmail account, open it and choose <strong>Show original</strong>. You should see <code>PASS</code> next to SPF, DKIM and DMARC.</li>
  <li>Register your domain in <a href="https://postmaster.google.com/" target="_blank" rel="noopener noreferrer">Google Postmaster Tools</a> to track spam rate and domain reputation over time.</li>
</ul>

<h2>Use a subdomain for marketing email</h2>
<p>Consider sending campaigns from a subdomain such as <code>news.yourdomain.com</code> while invoices and personal email stay on the root domain. Each subdomain builds its own reputation, so a campaign that draws complaints does not hurt the mail your sales team sends every day.</p>

<h2>What comes after authentication</h2>
<p>Authentication gets you through the door; engagement keeps you in the inbox. Send to people who asked to hear from you, remove addresses that never engage, and start every relationship with a strong first email. Our guide to <a href="/blog/welcome-email-sequence">building a welcome email sequence</a> covers that first step, and <a href="/blog/crm-data-model-small-business">a clean CRM data model</a> makes segmentation possible.</p>

<h2>FAQ</h2>
<h3>Do I need all three records?</h3>
<p>Yes. SPF and DKIM prove where a message came from; DMARC tells receivers how to treat failures and is now required by Gmail and Yahoo for bulk senders.</p>
<h3>Will <code>p=reject</code> block my own emails?</h3>
<p>Only if a legitimate service sends as your domain without passing SPF or DKIM. That is why you start with <code>p=none</code> and read the reports first.</p>
`,
};

const automationTools: SamplePost = {
  slug: "n8n-vs-zapier-vs-make",
  title: "n8n vs Zapier vs Make: Which Automation Tool to Choose",
  excerpt:
    "Compare n8n, Zapier and Make on pricing model, hosting, flexibility and learning curve, and find the right automation tool for your marketing team.",
  tags: ["Automation", "n8n"],
  html: `
<p>Zapier, Make and n8n all connect your apps and move data between them without manual work. They differ in how they charge, where your data lives and how far you can go before you hit a wall. This comparison helps you pick the one that fits your team today without boxing you in next year.</p>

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
<p>On n8n Cloud you pay per execution, no matter how many steps the workflow has. A 30-step workflow costs the same as a 2-step one. If you self-host the Community Edition, there is no per-execution fee; you pay for the server and your own time to run it.</p>

<h2>Hosting and data control</h2>
<p>Zapier and Make are cloud-only. n8n is <em>fair-code</em>: the source is available under the Sustainable Use License, and you can run it on your own server or a VPS with Docker. Self-hosting means customer data never leaves your infrastructure, which matters for GDPR reviews, healthcare or any client who asks where their data is processed.</p>

<h2>Flexibility and custom logic</h2>
<ul>
  <li><strong>Zapier</strong> covers linear flows well and offers Paths, Filters, Formatter and a Code step. Complex branching gets awkward.</li>
  <li><strong>Make</strong> handles routers, iterators, aggregators and error handlers on a visual canvas. It is strong at reshaping data between APIs.</li>
  <li><strong>n8n</strong> treats code as a first-class tool. The Code node runs JavaScript or Python, the HTTP Request node calls any API, and sub-workflows let you reuse logic. It also ships AI agent and LLM nodes for building AI workflows.</li>
</ul>

<h2>Learning curve</h2>
<p>Zapier is the easiest to start with. Make takes a few hours to understand bundles and mapping. n8n rewards people who understand JSON and APIs; if those terms are new to you, read <a href="/blog/apis-webhooks-json-for-marketers">our primer on APIs, webhooks and JSON</a> first. It is the same knowledge you need for any serious automation work.</p>

<h2>Which one should you choose?</h2>
<ol>
  <li><strong>List your top five workflows</strong> with their steps and expected monthly volume.</li>
  <li><strong>Estimate cost under each pricing model.</strong> High step counts favor n8n; low volume with many niche apps favors Zapier.</li>
  <li><strong>Check integrations.</strong> Confirm that each tool has native nodes for your CRM, ESP and forms, or that their APIs are easy to call over HTTP.</li>
  <li><strong>Decide who maintains it.</strong> A no-code team will be happiest in Zapier or Make; a team with a technical marketer or developer gets the most out of n8n.</li>
  <li><strong>Prototype one real workflow</strong> in your top two candidates before you commit.</li>
</ol>
<p>A good first workflow to prototype is lead capture. Follow our step-by-step guide to <a href="/blog/n8n-webhook-lead-to-crm">sending website form leads to your CRM with n8n</a>.</p>

<h2>FAQ</h2>
<h3>Is n8n free?</h3>
<p>The self-hosted Community Edition has no license fee for internal use under the Sustainable Use License. n8n Cloud and the enterprise features are paid.</p>
<h3>Can I migrate from Zapier to n8n later?</h3>
<p>There is no one-click import, so you rebuild workflows. Documenting each workflow's trigger, steps and data fields makes the move much easier.</p>
`,
};

const crmDataModel: SamplePost = {
  slug: "crm-data-model-small-business",
  title: "How to Design a CRM Data Model for a Small Business",
  excerpt:
    "Plan the objects, fields, lifecycle stages and pipelines of your CRM so sales and marketing share one clean source of truth that scales with you.",
  tags: ["CRM", "Marketing Ops"],
  html: `
<p>Most CRM problems are not software problems. They come from a data model nobody planned: duplicate contacts, free-text fields with fifty spellings of the same country, and deal stages that mean different things to different people. An hour of planning before you import anything saves months of cleanup. Here is how to design a CRM data model that stays clean as your business grows.</p>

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
  <li><strong>Prefer dropdowns to free text.</strong> Country, industry, lead source and company size should be picklists, so reports group cleanly.</li>
  <li><strong>Name fields consistently.</strong> Pick one convention, such as <code>lead_source</code> or "Lead Source", and use it everywhere. Prefix fields an integration owns, such as "Stripe: Customer ID".</li>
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

<h2>Connect the CRM to the rest of your stack</h2>
<p>Your CRM becomes a single source of truth only when your email platform, forms, billing and support tools sync with it. Decide which system owns each field, so two tools never overwrite each other. Clean contact data is also what makes segmentation and a <a href="/blog/welcome-email-sequence">targeted welcome sequence</a> possible.</p>

<h2>FAQ</h2>
<h3>Which CRM should a small business use?</h3>
<p>Choose the data model first. Any mainstream CRM can hold the structure above; pick the one whose integrations and price fit your stack.</p>
<h3>When should I add custom objects?</h3>
<p>Only when something has its own lifecycle and many-to-many relationships, such as subscriptions, properties or courses. Otherwise a few well-named fields are simpler.</p>
`,
};

const welcomeSequence: SamplePost = {
  slug: "welcome-email-sequence",
  title: "How to Build a Welcome Email Sequence That Converts",
  excerpt:
    "Plan a five-email welcome sequence with timing, content, segmentation and metrics that turns new subscribers into engaged readers and customers.",
  tags: ["Email Marketing", "Automation"],
  html: `
<p>A new subscriber is never more interested in you than in the minutes after they sign up. A welcome sequence uses that moment to deliver what you promised, set expectations and guide people to their next step. This guide walks through a five-email sequence you can adapt to almost any business.</p>

<h2>Before you write: three decisions</h2>
<ul>
  <li><strong>The goal.</strong> Pick one conversion for the sequence: book a call, start a trial, buy a starter product. Every email should move toward it.</li>
  <li><strong>The entry point.</strong> Someone who downloaded a checklist needs a different first email than someone who joined from your pricing page. Tag subscribers by signup source.</li>
  <li><strong>The exit rule.</strong> Remove people from the sequence as soon as they convert, so customers do not receive "Ready to buy?" emails.</li>
</ul>

<h2>The five-email welcome sequence</h2>
<h3>Email 1 (immediately): deliver and set expectations</h3>
<p>Deliver the lead magnet or confirm the subscription in the first line. Then say what kind of emails come next and how often. End with a simple question such as "What are you working on right now?" Replies tell you what your audience needs and are a positive engagement signal for mailbox providers.</p>
<h3>Email 2 (day 2): your story and point of view</h3>
<p>Explain why you do what you do and the belief behind your approach. Keep it short and specific: people remember stories, not mission statements.</p>
<h3>Email 3 (day 4): your most useful content</h3>
<p>Send your best guide, template or case study, the piece that makes readers think "I'll keep opening these." Link to one resource, not ten.</p>
<h3>Email 4 (day 7): proof</h3>
<p>Show a result: a client story, a before-and-after or a short walkthrough of how someone used your method. Answer the objection that most often stops people from buying.</p>
<h3>Email 5 (day 10): the offer</h3>
<p>Make a clear invitation to the conversion you chose. Explain who it is for, what happens next and how to start. One link, one call to action.</p>

<h2>Segment as subscribers engage</h2>
<p>Use link clicks to learn about interests. If someone clicks an automation article, tag them <code>interest:automation</code> and later send them automation-focused content. This only works if your CRM fields and tags are planned; see <a href="/blog/crm-data-model-small-business">how to design a CRM data model</a>.</p>

<h2>Protect deliverability from the first email</h2>
<ul>
  <li>Authenticate your sending domain with SPF, DKIM and DMARC. Our <a href="/blog/spf-dkim-dmarc-explained">email authentication guide</a> covers the setup.</li>
  <li>Consider double opt-in for list quality, especially if forms attract bots or typos.</li>
  <li>Keep the first emails mostly text with few links and images; they then look like personal mail.</li>
  <li>Make unsubscribing easy. A visible unsubscribe link costs less than a spam complaint.</li>
</ul>

<h2>Measure what matters</h2>
<p>Open rates are unreliable since Apple Mail Privacy Protection preloads images and inflates opens. Track these instead:</p>
<ul>
  <li><strong>Click rate</strong> per email, to see which messages hold attention.</li>
  <li><strong>Replies</strong>, a strong signal of real engagement.</li>
  <li><strong>Unsubscribe and complaint rates</strong>, to spot an email that misses the mark.</li>
  <li><strong>Sequence conversion rate</strong>, the share of new subscribers who reach your goal within 30 days.</li>
</ul>
<p>Change one email at a time and give each change a few hundred subscribers before you judge it.</p>

<h2>FAQ</h2>
<h3>How many emails should a welcome sequence have?</h3>
<p>Three to seven is common. Start with five, then remove emails that do not earn clicks and add ones that answer frequent questions.</p>
<h3>Should the welcome sequence pause my newsletter?</h3>
<p>Yes, if you can. Suppress new subscribers from regular campaigns until they finish the sequence, so they do not get two emails on the same day.</p>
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
<p>Use your CRM's native node if n8n has one. The HubSpot node, for example, has a <strong>Contact → Create or Update</strong> operation that matches on email. Map <code>email</code>, <code>firstName</code>, <code>lastName</code> and <code>company</code>, and write the UTM values into source fields.</p>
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
<p>With leads flowing into the CRM, you can enroll them in a <a href="/blog/welcome-email-sequence">welcome email sequence</a> automatically. Still choosing a platform? Compare the options in <a href="/blog/n8n-vs-zapier-vs-make">n8n vs Zapier vs Make</a>.</p>
`,
};

const apiPrimer: SamplePost = {
  slug: "apis-webhooks-json-for-marketers",
  title: "APIs, Webhooks and JSON: A Primer for Marketers",
  excerpt:
    "Learn the technical basics behind every marketing integration: what APIs, webhooks and JSON are, how authentication works and how to read API docs.",
  tags: ["Marketing Ops", "Engineering"],
  html: `
<p>Every integration in your marketing stack, from form to CRM or from CRM to email platform, runs on the same three ideas: <strong>APIs</strong>, <strong>webhooks</strong> and <strong>JSON</strong>. You do not need to become a developer to use them, but understanding them turns "I'll file a ticket" into "I'll build it this afternoon." This primer covers the essentials.</p>

<h2>What an API is</h2>
<p>An API (application programming interface) is a set of addresses, called <em>endpoints</em>, where one program can ask another for data or tell it to do something. Most marketing tools offer a REST API that works over ordinary HTTPS. A request has four parts:</p>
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
<p>Values can be text (in double quotes), numbers, <code>true</code>/<code>false</code>, <code>null</code>, lists or nested objects. In automation tools you point at nested values with a path; in n8n, for example, <code>{{ $json.company.domain }}</code>.</p>

<h2>Webhooks: APIs in reverse</h2>
<p>With an API, <em>you</em> ask for data. With a webhook, the other system <em>tells you</em> when something happens by sending an HTTP POST to a URL you provide. "New form submission", "payment succeeded" and "contact unsubscribed" are typical webhook events.</p>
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
  emailAuthentication,
  leadToCrm,
  crmDataModel,
  welcomeSequence,
  automationTools,
  apiPrimer,
];
