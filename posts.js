// ============================================================
// BLOG POSTS — consumed by build-seo.js, which renders each one
// to blog/<slug>.html plus a blog/index.html listing.
//
// To add a post: copy a block, give it a new slug, write `body`
// as plain HTML. Then run `node build-seo.js`.
// ============================================================

const POSTS = [
  {
    slug: 'whatsapp-task-bot-for-500-staff',
    title: 'A task bot for 500 staff who will not install another app',
    searchTitle: 'A WhatsApp task bot for 500 staff, in FastAPI',
    date: '2026-12-24',
    description:
      'How a WhatsApp bot built on FastAPI, pgvector and several model providers assigns work, answers questions from company documents, and keeps running when no model is available.',
    tags: ['whatsapp', 'llm', 'agents', 'fastapi', 'pgvector', 'nlu'],
    body: `
<p>Restaurant staff do not sit at desks. Ask a kitchen to log in to a task manager and you
get a task manager nobody opens. Everyone already has WhatsApp, so that is where the bot
lives.</p>

<h2>What a message turns into</h2>
<p>An admin writes <code>@Raj check the cold storage by Friday, high priority</code>. The
backend looks up the sender by phone number, works out the intent, and either acts or asks.
There are only a handful of intents:</p>
<pre><code>TASK_ASSIGN    assign it, notify the person
TASK_DONE      close it, tell whoever assigned it
TROUBLE_HELP   search the knowledge base, answer or escalate
FOLLOW_UP      list everything pending
STATUS_CHECK   list my pending tasks
HELP           show what the bot can do</code></pre>
<p>A list that short is easy to test, and when the bot misreads someone, one more message
usually puts it right.</p>

<h2>"Done" has many spellings</h2>
<p>Staff finish a task with "done", "ho gaya" or "kar diya". Some write Hindi in Latin
letters, some write Gujarati script, many mix languages inside one sentence. Gujarati can be
detected from its Unicode range. Hinglish cannot, because it uses the same letters as
English, so the bot looks for common Hindi words such as <em>hai</em>, <em>nahi</em> and
<em>kya</em>. The language model handles the rest.</p>

<h2>The keyword fallback is not a toy</h2>
<p>The bot can use more than one model provider, and each of them will fail at some point: a
quota runs out, a key expires, a region has a bad hour. Below all of them sits a plain
keyword matcher. It is worse at nuance and very good at "done". A person closing a task at
the end of a shift should never learn that an API had an outage.</p>
<p>Questions work the same way. The model is asked to pick one lookup tool, such as overdue
tasks or today's schedule, and to fill in its arguments. If that call fails, a short list of
keywords picks the tool. Tools that show other people's work answer only to admins, and that
check sits in the code that runs the tool, not in the prompt.</p>

<h2>Answers come from documents, or they do not come</h2>
<p>When someone asks how to reset a printer, the bot searches uploaded company documents
stored as vectors in PostgreSQL with pgvector. If it finds a match, it replies with it. If
not, it escalates to an admin. The resolution is saved, so the next person with the same
question gets an answer without waiting for a human.</p>

<h2>What I would tell someone building one</h2>
<ul>
<li>Use the app people already have open.</li>
<li>Keep a version that works with no model at all. You will need it on a bad day.</li>
<li>Let the bot say "I do not know" by handing over to a person.</li>
<li>Tell the person who assigned the work when it is done, so they never have to ask.</li>
</ul>
`,
  },
  {
    slug: 'tally-remoteid-does-not-deduplicate',
    title: 'Posting POS sales to Tally: REMOTEID will not save you from duplicates',
    searchTitle: 'Tally REMOTEID won\'t stop duplicate vouchers',
    date: '2026-12-24',
    description:
      'Notes from building a POS to Tally bridge: why Tally returns HTTP 200 on failure, why REMOTEID did not deduplicate, and the one check that catches real errors.',
    tags: ['tally', 'accounting', 'typescript', 'money', 'correctness', 'pos'],
    body: `
<p>Every day, several branches sell through one POS, and the totals have to land in Tally as
sales vouchers. A paid connector does this for a monthly fee per branch. I built one
in-house in TypeScript with SQLite. The XML was the easy part. These are the things that
were not.</p>

<h2>Read the existing books before designing anything</h2>
<p>My first design used a sales voucher, a receipt voucher and a suspense ledger to join them.
It was tidy and wrong. When I read 958 real vouchers out of the live company, the existing
connector did something simpler: one sales voucher per payment mode per day, with that mode's
control account debited inside it. Matching the history mattered more than my diagram, so I
threw the design away.</p>
<p>Ledger names are matched literally as well. If the books contain a misspelled ledger, the
bridge must send the misspelling. Correct it and Tally treats it as another ledger, which
splits the accounts in two. A test pins those names, typos included.</p>

<h2>HTTP 200 means nothing</h2>
<p>Tally answers 200 whether it accepted the voucher or not. The verdict is in the body:</p>
<pre><code>&lt;RESPONSE&gt;&lt;CREATED&gt;1&lt;/CREATED&gt;&lt;ERRORS&gt;0&lt;/ERRORS&gt;&lt;EXCEPTIONS&gt;0&lt;/EXCEPTIONS&gt;&lt;/RESPONSE&gt;

&lt;LINEERROR&gt;Ledger 'UPI Clearing' does not exist!&lt;/LINEERROR&gt;</code></pre>
<p>The poster ignores the status code. Success is zero errors, zero exceptions and at least one
voucher created. Anything else is stored with the full request and response.</p>

<h2>The REMOTEID assumption</h2>
<p>A voucher can carry a <code>REMOTEID</code>. The plan was to make it deterministic, so
posting the same day twice would alter the voucher and not duplicate it. I had marked that
as an assumption to verify. A live test post settled it: in our setup, posting again created
a second voucher.</p>
<p>So the guard lives on my side, as a unique index in SQLite on branch, date and payment mode.
And a timeout gets its own state:</p>
<pre><code>validated -> posted     Tally confirmed it
validated -> failed     Tally refused it, safe to retry
validated -> unknown    no clear answer, never retried automatically</code></pre>
<p><code>unknown</code> stops and asks the accountant to look. Retrying after a timeout is
exactly how a day of sales gets booked twice.</p>

<h2>A balanced voucher proves very little</h2>
<p>Every voucher balances because the code builds it that way. If a payment mode goes missing,
the remaining vouchers still balance perfectly. The check that works is the dull one: the
total of everything built for the day must equal the total the POS reports, to the paisa.</p>
<p>In the same spirit, an unknown tax rate or payment mode blocks the day. There is no
"miscellaneous" ledger to fall back on, because that is where mistakes go to live quietly.</p>
`,
  },
  {
    slug: 'scheduling-work-around-an-event',
    title: 'Scheduling a wedding: work hangs off the event, not the clock',
    searchTitle: 'Scheduling catering work around an event',
    date: '2026-12-24',
    description:
      'A recurring task scheduler is the wrong shape for catering. How signed offsets, a finite plan and one pure function replaced it in a WhatsApp operations agent.',
    tags: ['scheduling', 'agents', 'whatsapp', 'python', 'design'],
    body: `
<p>I had a WhatsApp bot that handled recurring work well: clean the machine every morning, check
the fridge every four hours. Then the catering team wanted it for weddings, and the scheduler
turned out to be the wrong shape.</p>

<h2>Recurring clocks ask the wrong question</h2>
<p>The old scheduler woke up and asked every procedure, "should you fire now?" It compared
times, weekdays and intervals, and kept a last-triggered date so nothing fired twice. That
works for work that repeats forever.</p>
<p>A wedding does not repeat. The menu is locked seven days before. Breakdown starts two hours
after. Each step only means something relative to the start of the event, and when the start
moves, all of it moves.</p>

<h2>Signed offsets</h2>
<p>So a step stores a signed number of minutes from the event start. Menu lock is
<code>-10080</code>. Breakdown is <code>+120</code>. Some steps do repeat, such as a 07:00
breakfast setup across a three-day wedding, but only between the start and the end of the
event.</p>
<p>That last detail changes everything. The window is finite, so the entire plan can be worked
out in advance:</p>
<pre><code>plan_executions(event, steps) -> list[PlannedExecution]</code></pre>
<p>No database, no clock, no WhatsApp. It takes an event and returns what should happen and when.
All the difficult logic sits in one pure function that can be tested without fixtures. The
running scheduler shrinks to a simple scan: which rows are due, for events that are active?</p>

<h2>Problems that disappeared</h2>
<ul>
<li><strong>Drafts stay silent.</strong> A draft event has no executions, so there is no mute flag
to forget.</li>
<li><strong>Nothing fires twice.</strong> An execution is a row with a status, not a calculation
repeated on every tick.</li>
<li><strong>Moving the event is easy.</strong> Pending rows are worked out again from the new
start. Finished ones stay as they were.</li>
</ul>

<h2>The case I am glad I thought about</h2>
<p>Someone activates an event three days before the wedding. The seven-day step is already late.
A simple system would notice every overdue step at once and message the whole crew in a burst.
Here, those steps are marked as overdue at activation and shown to the admin as a list. The
bot never sends them after the fact.</p>

<h2>Templates are copied, not linked</h2>
<p>A playbook for weddings is imported into each event as a snapshot. Improve the playbook later
and past weddings still read exactly as they were run. When you need to know what happened on
the night, that is the version you want.</p>
<p>I also built a version of this inside a fork of
<a href="https://github.com/mrifqidaffaaditya/WA-AKG">WA-AKG</a>, an open-source WhatsApp gateway by
M. Rifqi Daffa Aditya. There the steps hang off milestones such as arrival or service start, so
moving one milestone moves everything anchored to it.</p>
`,
  },
  {
    slug: 'fuzzy-matching-should-only-suggest',
    title: 'Fuzzy matching should suggest, never decide',
    date: '2026-12-24',
    description:
      'A bot that tells vendors their payment was released has to message the right person once. The matching rules, the approval step, and what to do when a send times out.',
    tags: ['automation', 'typescript', 'correctness', 'whatsapp', 'sqlite'],
    body: `
<p>The accounts team releases a batch of payments, then someone tells each vendor. It is slow,
repetitive work and an obvious thing to automate. It is also a program that can tell the
wrong business about someone else's money, so most of the effort went into what it refuses
to do.</p>

<h2>Three tiers, one of them automatic</h2>
<p>A bank statement has a beneficiary name. The vendor list has a slightly different one. String
similarity will match most of them, and it is very tempting to pick a threshold, say 0.9,
and move on.</p>
<p>The trouble is that a wrong match looks the same as a right one. So a payment only counts as
matched when the name is exactly equal to a saved alias, a beneficiary name or a vendor name:</p>
<pre><code>AUTO       exact match, ready to approve in one click
CONFIRM    something close exists, a person must choose
UNMATCHED  nothing close enough to suggest</code></pre>
<p>Similarity scores are only used to fill the dropdown in the middle tier. If two vendors share a
beneficiary name, that is not an exact match either. Both are shown and a person picks.</p>

<h2>Let it learn from the person</h2>
<p>Picking a vendor by hand has a "remember" box. Tick it and the statement's spelling is saved as an
alias. Next month that name matches exactly. The system improves through decisions people
actually made, and you can read the list of what it has learned.</p>

<h2>A timeout is not a failure</h2>
<p>The first version retried failed sends. Then a vendor could be told about the same payment twice,
because the message had arrived and only the acknowledgement was lost.</p>
<p>Now, before sending again, the bot looks in that chat for the exact text. Every message carries the
bank's reference number, so a match can only be the same payment. If it is there, the send is
recorded as a success. If the check itself fails, it sends anyway. A duplicate is a small
embarrassment. A notification that silently never went out is worse.</p>

<h2>Check the statement against itself</h2>
<p>The bank prints its own total and payment count under the table. The import compares both with
the rows it read. A mismatch means a row was skipped or a footer was read as a payment, and
you want to find that out before anybody is messaged.</p>

<h2>The rule I kept</h2>
<p>Nothing leaves the machine without a click from a person. Everything else is there to make that
click quick and well informed.</p>
`,
  },
  {
    slug: 'word-menu-to-print-ready-pdf',
    title: 'From a plain Word menu to a designed PDF: let the browser break the pages',
    searchTitle: 'CSS page breaks that work in Gotenberg PDFs',
    date: '2026-12-24',
    description:
      'Turning unstyled catering menus into photographed PDFs with FastAPI and Gotenberg, and the CSS rules that made page breaks behave in Chromium.',
    tags: ['pdf', 'css', 'python', 'fastapi', 'documents', 'gotenberg'],
    body: `
<p>A catering menu starts life as a Word file with no styles: a list of dishes, some with
descriptions, most without. The client expects a designed booklet with photographs. I built a
service that gets from one to the other, and most of what I learned was about page breaks.</p>

<h2>The mistake: fitting pages myself</h2>
<p>My first version estimated the height of each block in Python, packed blocks into pages and
clipped whatever was left. Whenever an estimate was off by a few millimetres, a photo was cut
in half.</p>
<p>The browser already knows how tall everything is. I deleted the packing code, let the content
flow, and gave Chromium rules about what has to stay together. Gotenberg runs Chromium in a
container and returns the PDF.</p>

<h2>Rules that survived contact with real menus</h2>
<ul>
<li><strong>No flex or grid around things that must not split.</strong> In my output, Chromium
ignored <code>break-inside: avoid</code> inside those containers. Plain blocks and a table for the
photo and text pairing behaved.</li>
<li><strong>Space blocks with padding, not margins.</strong> Margins are dropped at a page break. Padding
survives, so the first block on a new page keeps clear of the edge.</li>
<li><strong>Set the page margin to zero.</strong> Fixed backgrounds are clipped to the page content
box, so any margin puts a white frame around the texture. The safe area is padding.</li>
<li><strong>Keep the last two blocks together.</strong>
<code>.block:nth-last-child(2) { break-after: avoid }</code> stops one lonely dish ending up on its
own page.</li>
</ul>

<h2>Measure the output</h2>
<p>I cannot look at every page of every theme, so a script opens the finished PDF and fails if anything
sits within 6mm of the trim or if a page is nearly empty. A theme that does not pass is not
added.</p>

<h2>The preview is the real thing</h2>
<p>The editor's preview calls the same render function that produces the PDF. Rebuilding the layout in
JavaScript would respond faster, and it would drift. The first person to notice the drift
would be a client.</p>

<h2>Corrections that stick</h2>
<p>Upload a proper photograph of a dish and it is stored under that dish's name, so every later menu uses
it. Fix a section title and the correction goes back into the library the enrichment step
reads from. Generated photos are placeholders until someone does this. A model does not know what
your kitchen's food looks like.</p>
<p>And some text never goes near a model. Terms and conditions are copied word for word.</p>
`,
  },
  {
    slug: 'fifo-stock-you-can-trace',
    title: 'FIFO stock you can trace: layers, locks and a transaction that commits on return',
    searchTitle: 'FIFO inventory with Prisma and PostgreSQL',
    date: '2026-12-24',
    description:
      'Production control for a food factory: why stock is a list of batches and not a number, a small pure FIFO function, and a Prisma transaction trap worth knowing.',
    tags: ['inventory', 'typescript', 'prisma', 'postgresql', 'concurrency', 'erp'],
    body: `
<p>If a batch of gravy has a problem, a food factory has to answer one question quickly: where did
it go? A stock table with a single quantity column cannot answer it. The number was changed, and
the history went with it.</p>

<h2>Stock is a list of layers</h2>
<p>In the production system I built, each day's output creates a layer with a production date and an
available quantity. Dispatch takes from layers, oldest first, and records which layer each
line came from. The total on hand is a sum. Tracing a batch is a query.</p>

<h2>The rule fits in one function</h2>
<pre><code>const ordered = [...layers].sort((a, b) =>
  a.productionDate.getTime() - b.productionDate.getTime() ||
  a.id.localeCompare(b.id));

for (const layer of ordered) {
  if (remaining &lt;= 0) break;
  const take = round(Math.min(layer.availableQty, remaining));
  if (take &lt;= 0) continue;
  allocations.push({ layerId: layer.id, qty: take });
  remaining = round(remaining - take);
}</code></pre>
<p>It has no database access, so testing it is trivial. Two small things in it took thought.</p>
<p>The second sort key matters. Two layers made on the same day would otherwise come out in
whatever order the query returned, and the same request could give two different answers.</p>
<p>The rounding matters too. Quantities are decimals, and taking 0.1 and then 0.2 from a request for 0.3
leaves a tiny remainder. Without rounding, the loop allocates a third layer for a hair of
stock.</p>

<h2>The function decides, the lock protects</h2>
<p>Two dispatchers can press the button together. A pure function cannot help with that, so the
transaction starts by locking every layer it might touch with <code>SELECT ... FOR UPDATE</code>. It
takes them in one statement and always in the same order. Locking product by product would let two
dispatches grab them in opposite orders and wait for each other forever.</p>

<h2>Returning is committing</h2>
<p>This one is easy to miss. In a Prisma interactive transaction, throwing rolls back. Returning
commits, even when what you return is an error:</p>
<pre><code>await db.$transaction(async (tx) => {
  await tx.dispatch.create({ data });
  if (shortfall) return { error: 'Not enough stock' }; // the dispatch is saved
});</code></pre>
<p>So every check comes before the first write, or the code throws. It is now a written rule in the
repository.</p>

<h2>Blank is not zero</h2>
<p><code>Number('')</code> is 0, and so is <code>z.coerce.number()</code> on an empty field. For a
quantity, zero is a legal value, so a cleared box would be saved as "none produced" with no
error at all. Required numbers go through a helper that treats blank as missing.</p>
`,
  },
  {
    slug: 'fingerprints-that-never-leave-the-device',
    title: 'An attendance kiosk where fingerprints never leave the device',
    searchTitle: 'Offline fingerprint attendance on Android',
    date: '2026-12-24',
    description:
      'Design notes for an offline-first Android attendance kiosk: on-device matching, a punch queue, and a server that does not trust the client about location.',
    tags: ['android', 'kotlin', 'privacy', 'biometrics', 'offline-first'],
    body: `
<p>You can reset a password. You cannot reset a finger. That was the starting point for an
attendance kiosk I built for Android, with a USB fingerprint reader attached: whatever else
the system does, it should not create a central database of fingerprints.</p>

<h2>What the server knows</h2>
<p>Templates are captured on the kiosk and stored in its local Room database. Matching happens there.
The server receives an employee number, a time and a location. For enrolment it gets a reference
string, which is a marker for record keeping and contains nothing biometric.</p>
<p>If someone copied the whole backend, they would have an attendance log and no fingerprints.</p>

<h2>One against many, on a phone</h2>
<p>The reader's SDK compares one template with another. Identification means comparing the new
capture with every enrolled person and keeping the best score, provided it passes a threshold. For
the few hundred people the kiosk is designed for, a plain loop is enough. There is no index and no
clever search, and I would only add one if a measurement asked for it.</p>
<p>Below the threshold, the screen says the person was not found and asks them to try again. Guessing the
nearest colleague would be worse than failing.</p>

<h2>The network is optional</h2>
<p>Capture, matching and the location check all work with no connection. Punches go into a local
queue and a WorkManager job sends them once the network is back. The queue keeps the time of the
punch itself, so a delayed upload does not make anyone late.</p>

<h2>The kiosk advises, the server decides</h2>
<p>The app works out the distance from the site so it can respond immediately. The server then calculates
it again from the coordinates and makes the actual decision. A client that says "I am in range"
is only making a claim.</p>

<h2>Hardware behind an interface</h2>
<p>The scanner sits behind a small interface with four methods: start, capture, compare, release.
A fake version lets every other part be tested on a laptop: the matching, the queue, the
location maths and the sync. Only the thin wrapper around the vendor's SDK needs the physical
reader on the desk.</p>
<p>That split also makes it honest about what tests can prove. The match threshold is a
sensible starting value, and the right one comes from trying real fingers, including wet and
floury ones.</p>
`,
  },
  {
    slug: 'half-a-million-rows-in-the-browser',
    title: 'Half a million sales rows in one HTML file',
    date: '2026-12-24',
    description:
      'A sales dashboard with no server, no database and no upload. Why the browser was the right place for the data, and how to label orders the data cannot classify.',
    tags: ['analytics', 'javascript', 'csv', 'privacy', 'dashboards'],
    body: `
<p>The request was ordinary: charts over the group's order history, with filters. The usual answer
is a database, an import job, an API, a login and somewhere to host it all. I shipped a single
HTML file.</p>

<h2>The data stays where it is</h2>
<p>You open the page, choose the CSV export, and the charts appear. The file is about 92MB with
521,000 rows. PapaParse reads it in chunks and Chart.js draws from arrays in memory. After a few
seconds of parsing, the filters for branch, segment, order type, month and payment drive every
chart.</p>
<p>The best part is what does not happen. Commercial data is never uploaded, so there is no server
holding it, no access list to maintain and no backup to protect.</p>

<h2>When this is the wrong idea</h2>
<p>It suits a few people looking at an export now and then. If fifty people needed live numbers on
their phones, I would build the server. It is worth asking how many people will really open the
thing before choosing the architecture.</p>

<h2>The question the data could not answer</h2>
<p>The team wanted bakery sales against restaurant sales. The export has one row per order and no
items. The nearest thing is a group name, typed by many hands, with 48 variations. The rule is
short:</p>
<pre><code>has "bakery" and "restaurant"   Mixed
has "bakery"                    Bakery
has "restaurant"                Restaurant
anything else                   Other</code></pre>
<p>Mixed is the interesting one. An order with bread and a main course has one total, and nothing in the
file says how to divide it. I could have split it in half, or by the average ratio, and the chart
would have looked complete.</p>
<p>It would also have been invented. Mixed stays a segment of its own, at its real size, with a note
saying why. The honest fix is an export with item-level rows, not a cleverer formula.</p>

<h2>What I took from it</h2>
<ul>
<li>A modern browser is a capable analytics engine for one file.</li>
<li>Not collecting data is the cheapest way to protect it.</li>
<li>If a number needs an assumption, show the assumption, or show the gap.</li>
</ul>
`,
  },
  {
    slug: 'replacing-a-spreadsheet-people-trust',
    title: 'Replacing a spreadsheet people trust, one cell at a time',
    searchTitle: 'Replacing a trusted Excel sheet, with tests',
    date: '2026-12-24',
    description:
      'How a regression test against the original workbook made a purchase comparison tool credible, and what the spreadsheet had been calculating and ignoring.',
    tags: ['testing', 'typescript', 'purchasing', 'migration', 'money'],
    body: `
<p>The purchasing team compared vendor quotes in Excel. It worked, they trusted it, and it had no
formulas. Every subtotal, tax and total had been typed in. If a rate changed and somebody forgot a
cell, nothing would have complained.</p>

<h2>Agree with the old answer first</h2>
<p>Telling people their spreadsheet is fragile does not make them trust your software. Producing the same
numbers does. So the first test in the project is their own workbook: the same items, the same
rates, and assertions for every total on the sheet, including the odd paise in the rounding
line.</p>
<p>Once that passed, any later difference was a deliberate change that I could explain, and
not a new bug in a new system.</p>

<h2>If it can be computed, it is not a column</h2>
<p>People enter quantity, rate, tax and charges. The rest is calculated when it is read and never
stored. The calculations live in one module with no database access. A stored total is only a
total that has not gone wrong yet.</p>

<h2>Tax belongs to the line</h2>
<p>The old sheet applied one tax rate to everything. That is fine for a box of switches and wrong for an
order that mixes packaging, butter and fresh milk. Take 600 at 18%, 2,500 at 5% and 2,800 at 0%. The
tax is 233. One flat 18% rate gives 1,062.</p>
<p>Each line now needs its own rate, and there is no default. Zero has to be entered as zero, because a
helpful fallback is how a line gets taxed wrongly without anyone noticing.</p>

<h2>Cheapest is not always first</h2>
<p>A vendor who quotes three lines out of thirteen has the lowest total. Ranking that vendor first
would reward them for skipping the expensive items. Incomplete quotes are scored, shown and left
unranked, which the old layout had no way to say.</p>

<h2>The number nobody was reading</h2>
<p>The spreadsheet did contain one surprise. A few columns to the right, it worked out what the order
would cost if each item went to its cheapest vendor. The recommendation at the bottom ignored
it. The new tool puts that figure next to the single-vendor total and counts each extra vendor's
delivery charge, so the team can judge whether a second purchase order is worth the trouble.</p>
<p>I did not have to invent the best feature. It was already in the file.</p>
`,
  },
  {
    slug: 'a-cashbook-on-google-sheets',
    title: 'A multi-user cashbook on Google Sheets, taken seriously',
    searchTitle: 'Google Sheets as a database for petty cash',
    date: '2026-12-24',
    description:
      'Petty cash for several businesses with four roles, receipts and invoices, on Apps Script with no hosting cost. What it takes to use a spreadsheet as a database responsibly.',
    tags: ['apps-script', 'google-sheets', 'permissions', 'accounting', 'testing'],
    body: `
<p>Petty cash needs a ledger, receipts, a few roles and a report. It does not need a monthly server
bill. I built the cashbook on Google Apps Script, with Sheets as the database and Drive for the
receipts. Hosting costs nothing. The price is that you have to supply the guarantees a real database
would give you.</p>

<h2>Two people, one row</h2>
<p>A spreadsheet will happily let two requests write to the same place. Adding an entry takes a
script lock first, so two people saving at once get two rows. It means one new entry at a time,
which is plenty for petty cash and would not be for a till.</p>

<h2>Rules live on the server</h2>
<p>There are four roles: owner, accountant, manager and user. People only see businesses they have been
granted. Some rules are about honesty more than access:</p>
<ul>
<li>Money going out needs a receipt attached. Money coming in does not.</li>
<li>Only the owner and the accountant can backdate an entry.</li>
<li>An entry created by paying an invoice is locked. You change the invoice.</li>
<li>A category that is in use cannot be deleted.</li>
</ul>
<p>The page hides buttons people cannot use, but that is only politeness. Each rule is checked again
in the server function, because anyone can call it without the page.</p>

<h2>The first account</h2>
<p>Every system with an admin has to create the first one somehow, and the setup function is
an easy thing to leave lying around. Here it only works while there are no owners. After the first
one exists, it refuses. There is nothing to remember to turn off.</p>

<h2>Testing without Google</h2>
<p>Apps Script code is awkward to test, because the interesting objects only exist in Google's
runtime. So the logic is kept apart from them. Permission checks, balances and validation are plain
functions that run under Node on my machine. The thin layer that touches Sheets has its own
checks inside the script editor.</p>

<h2>When to stop</h2>
<p>Sheets is a good database until it is not. The signs are slow reads as rows pile up, or writers
waiting on each other. By then you have a working product, real users and a clear schema, which
is a far better starting point for PostgreSQL than a blank page.</p>
`,
  },
  {
    slug: 'money-in-integer-paise',
    title: 'Never store money in a float: integer paise and basis-point taxes',
    searchTitle: 'Store money as integer paise, not floats',
    date: '2026-10-12',
    description:
      'Why a restaurant POS stores every amount as an integer number of paise, why tax rates are basis points rather than percentages, and the rounding rule that keeps a printed bill reconciling with the ledger.',
    tags: ['money', 'typescript', 'pos', 'correctness', 'rounding'],
    body: `
<p>Every billing system I have replaced had the same bug waiting in it, and it is always
the same bug: an amount stored as a floating-point number.</p>

<p>The canonical demonstration costs one line:</p>

<pre><code>0.1 + 0.2 === 0.3   // false
0.1 + 0.2           // 0.30000000000000004</code></pre>

<p>This is not a JavaScript quirk. IEEE 754 binary floating point cannot represent
one tenth exactly, for the same reason decimal cannot represent one third exactly. Any
language using doubles has it. The usual response is to round at the end and move on,
and for a while that works, because a single bill is small and the error hides below the
smallest coin.</p>

<p>It stops working when you sum. A till doing a few thousand lines a day across twelve
outlets accumulates those errors into a figure that is visible in the day's closing
balance and impossible to explain to an accountant. The error is never large. It is
simply unaccountable, which is worse.</p>

<h2>Store the smallest unit as an integer</h2>

<p>In <code>k-pos</code>, the offline-first POS I built to replace a paid SaaS till, no
amount is ever a decimal. Every amount is an integer count of <strong>paise</strong> —
the smallest unit of Indian currency, one hundredth of a rupee.</p>

<pre><code>// ₹249.50 is not 249.50
const price = 24950;  // paise, always an integer</code></pre>

<p>Integers add and multiply exactly. A sum of ten thousand integer line amounts is
exact. The rendering layer divides by 100 once, at the very last moment, purely to put
a string in front of a human. Nothing downstream of that string is ever read back as a
number.</p>

<p>SQLite made this easy to enforce: the column is <code>INTEGER</code>, so a decimal
cannot be written even by accident. A schema constraint is worth more than a convention,
because the convention only holds while everybody remembers it.</p>

<h2>Tax rates are basis points, not percentages</h2>

<p>The same reasoning applies one level up. GST in India is 5%, 12%, 18% — but a
restaurant also deals with per-item cess and composite rates that are not whole numbers.
Storing <code>0.05</code> as a rate reintroduces exactly the problem we just removed.</p>

<p>So rates are stored in <strong>basis points</strong>: one basis point is one
hundredth of one percent.</p>

<pre><code>// 5% = 500 bp, 18% = 1800 bp, 2.5% = 250 bp
const GST_5  = 500;
const GST_18 = 1800;

function taxOn(amountPaise: number, rateBp: number): number {
  // multiply first, divide last — never the reverse
  return Math.round((amountPaise * rateBp) / 10_000);
}</code></pre>

<p>The ordering in that function is the whole point. <code>amount * rate / 10000</code>
keeps full integer precision until the single division. <code>amount * (rate / 10000)</code>
computes a float first and hands you back the problem you were avoiding.</p>

<h2>Round once, and define which way</h2>

<p>There is exactly one rounding step, in <code>taxOn</code>, and it needs a stated
rule. I use half-up, because that is what the tax authority's own worked examples use,
and because a bill that disagrees with the inspector's arithmetic is a conversation you
do not want to have.</p>

<p>Banker's rounding — half-to-even — is better for statistical neutrality over very
large sample sizes. It is the wrong choice here. Matching the regulator beats matching
the textbook.</p>

<p>The rule that matters more than which rounding you pick: <strong>round once</strong>.
If tax is rounded per line and the lines are then summed, the bill total can differ from
tax computed on the order total. Both numbers are defensible, they are just not equal,
and whichever one you print is the one you must store. I round per line, because that
is what appears on the printed bill, and the stored total is the sum of the stored
lines. The invariant is that the ledger reproduces the paper.</p>

<h2>Price snapshots</h2>

<p>One more thing that looks unrelated and is not. An order line does not hold a
foreign key to the current price of an item. It holds a <em>copy</em> of the price at
the moment the line was created.</p>

<p>If it held a reference, then raising the price of a samosa tomorrow would silently
rewrite every historical bill that contained one. Last month's sales report would change
value every time the menu changed. I have seen this in production systems and the
symptom is always the same: a report that was correct on Monday is different on Friday,
and nobody can say why.</p>

<p>Snapshot the price. The storage cost is a few bytes per line. The alternative is a
ledger that is not a ledger.</p>

<h2>What this buys</h2>

<p>None of this is clever. It is a set of boring decisions taken early:</p>

<ul>
  <li>integers in the smallest unit, enforced by the column type</li>
  <li>rates as basis points, multiply before you divide</li>
  <li>one rounding step, half-up, documented</li>
  <li>prices copied into the order, never referenced</li>
</ul>

<p>The payoff is that the day's totals reconcile exactly, every day, without anyone
needing to investigate a two-rupee discrepancy. In a system handling money, "exactly"
is the only acceptable tolerance — not because two rupees matters, but because an
unexplained two rupees means you do not know what your system is doing.</p>
`,
  },

  {
    slug: 'mcp-server-over-a-pos',
    title: 'Putting a Model Context Protocol server over a commercial POS',
    searchTitle: 'An MCP server for Petpooja POS, in TypeScript',
    date: '2026-09-28',
    updated: '2026-12-24',
    description:
      'How twelve MCP tools over a point-of-sale API let a model answer questions about stock, purchases and orders, and what the server has to take care of so the model does not.',
    tags: ['mcp', 'llm', 'ai-agents', 'typescript', 'pos'],
    body: `
<p>Before this, answering a question about the business meant writing a script. "What did we
throw away yesterday, and where" meant pulling the POS API, reshaping the rows and printing a
table. The script was then thrown away, because the next question was slightly different.</p>

<p>That is a lot of work to answer a question that a person could ask in one sentence. So I
built a <strong>Model Context Protocol server</strong> over the Petpooja POS cloud, and now the
question <em>is</em> the one sentence.</p>

<h2>What MCP actually is</h2>

<p>MCP is a protocol for handing a model a set of callable tools, each with a declared schema
for its arguments. The model does not see your API. It sees a menu of named operations with
typed parameters, and it picks one.</p>

<p>The plumbing is the easy part. The server is TypeScript on the official SDK, it runs over
standard input and output, and the arguments are described with Zod. The interesting part is
deciding what the server takes care of, so that the model does not have to.</p>

<h2>Twelve tools</h2>

<pre><code>read     list_outlets  get_stock  get_purchases  get_sales  get_orders
write    create_purchase  create_purchase_return  create_sale
         create_sales_return  create_transfer  create_raw_material
check    validate_purchase_order</code></pre>

<p>They stay close to the API, one tool for each thing it can do. That keeps the server small
and easy to reason about. It also has a cost, which I come back to at the end.</p>

<h2>Keep the quirks inside the server</h2>

<p>Every vendor API has rules you only learn by getting them wrong. This one hands out fifty
records at a time and expects you to ask again with the last ID. Ask for stock on 6 May and you
get the close of 5 May. Some calls want a date with the year first, others with the day first.</p>

<p>Paging can be hidden completely. The server follows the last ID until a short page arrives,
up to a hundred pages, so the model makes one call and gets the whole range. The date rules cannot be hidden, because
the model is the one choosing the date. They are written into each tool's description, which is
the one piece of documentation a model always reads.</p>

<h2>Let people name things the way they talk</h2>

<p>The API identifies a branch by a code. People use its name, and they are not careful about
it. So names are compared with case, spaces and punctuation stripped out:</p>

<pre><code>const clean = (s) =&gt; s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '');

clean('North Branch')    // northbranch
clean('north-branch ')   // northbranch</code></pre>

<p>When nothing matches, the error lists the names that would have worked. This matters more
than it does in ordinary code, because the caller is a language model. A message that names the
valid options is something it can read and correct in one turn. An empty result that gets
reported as "no wastage yesterday" is how a confidently wrong answer ends up in front of a
business owner.</p>

<h2>Reading is wide, writing is narrow</h2>

<p>Ask for stock without naming a branch and the server asks all of them at once, then labels
each answer with the branch it came from.</p>

<p>Writes do not work that way. Six of the tools create records: purchases, sales, returns,
transfers and new raw materials. Each of those goes to exactly one branch, and a request to
write to all of them is refused. The risk is not symmetric. A wrong read wastes a minute. A
wrong write leaves a ledger that somebody has to repair by hand.</p>

<p>The server has no approval step of its own. MCP clients can ask a person before they run a
tool, and for these six that prompt should stay on. A
<a href="fuzzy-matching-should-only-suggest.html">vendor payment bot</a> I built goes further: it
drafts every message, and nothing is sent until someone approves it.</p>

<h2>What it does not do yet</h2>

<p>The read tools return records, not answers. One day at one branch is a comfortable amount of
text for a model. A quarter across every branch is not, and a model is a bad place to do a
<code>GROUP BY</code>. Tools shaped like the questions people ask, such as wastage by branch,
would do the adding up first and return ten lines in place of thousands.</p>

<p>That is the lesson, and it transfers to any agent you build: <strong>a tool should return an
answer, not a dataset</strong>. If the model has to aggregate what you handed back, you drew the
boundary one level too low.</p>

<h2>What changed</h2>

<p>A question that used to need a script now needs a sentence. More useful than the speed,
people now ask questions they previously would not have bothered to ask, because the cost of
asking fell to roughly zero.</p>

<p>That is the actual return on an MCP server. Not that it answers faster, but that it changes
which questions are worth asking.</p>
`,
  },

  {
    slug: 'the-leak-that-was-not-in-the-data',
    title: 'A margin audit, and the leak that was not in the data',
    searchTitle: 'A restaurant margin audit with pandas',
    date: '2026-09-05',
    description:
      'A year of restaurant transaction data through a staged pandas pipeline. The price integrity was high, the discounting was clean, and the real finding was a category of transaction that no control was watching at all.',
    tags: ['data-engineering', 'pandas', 'forensics', 'audit', 'parquet'],
    body: `
<p>I was asked a narrow question: where is the margin going? Twelve outlets, a year of
transactions, and a gross margin that did not match what the menu costing said it should
be.</p>

<p>The assumption going in — mine as much as anyone's — was that the answer would be
discounting. It usually is. Someone is giving away too much, and once you quantify it
you tighten the policy and recover the difference.</p>

<p>That is not what the data said.</p>

<h2>The pipeline</h2>

<p>A year of line-item data across twelve outlets is not large by any serious standard,
but it is large enough that iterating on a CSV is miserable. The pipeline is staged, and
each stage writes Parquet:</p>

<pre><code>raw/       immutable export, never touched again
clean/     typed, deduplicated, canonical outlet and item names
joined/    lines joined to costing and category masters
features/  per-line margin, discount, void and modifier flags</code></pre>

<p>Each stage reads the previous one and writes a new directory. Nothing mutates in
place. When — not if — a mapping turns out to be wrong, you fix that stage and re-run
forward, and you still have the original to prove what the source actually said.</p>

<p>Parquet rather than CSV for the obvious reason: columnar, typed, and about a tenth of
the size, so a stage re-runs in seconds and you stay willing to re-run it. A slow
pipeline quietly discourages you from checking your own work.</p>

<p>The canonicalisation stage was the one that mattered most and looked least
interesting. The same item was spelled four ways across outlets. Until those collapse
into one name, every aggregate downstream is wrong in a way that is invisible — it does
not error, it just under-counts.</p>

<h2>What came back clean</h2>

<p>Price integrity at the till was high. The price charged matched the price on the menu
in the overwhelming majority of lines, and the exceptions were explainable — genuine
authorised overrides, concentrated in a small number of shifts.</p>

<p>Discounting was within policy. Voids were unremarkable. Wastage was real but roughly
what the kitchen already believed it to be.</p>

<p>Each of these was a hypothesis, and each came back negative. That is a result, and it
is worth stating plainly rather than quietly moving on, because "we checked and it is
fine" is information the business did not previously have about its own controls.</p>

<h2>The finding</h2>

<p>The leakage was not in any of the categories anyone was watching. It was in a class of
transaction that <strong>no control existed for at all</strong> — not a control that was
failing, a control that had never been written. It did not appear in any report, because
no report had a line for it. It was not an exception, because nothing had defined it as
one.</p>

<p>The reason it took a full pipeline to find is that it was invisible in aggregate. At
the level anybody normally looks — daily totals per outlet — it is a rounding error. It
only becomes visible when you have every line for a year in one place and go looking for
transaction shapes that no rule covers.</p>

<p>I am not going to detail the mechanism, because it is a live operational matter for
the business. The transferable part is the method, and it is this: <strong>auditing the
controls you have will never find the thing you have no control for.</strong> You have
to enumerate transaction types from the data itself and then ask which of them anything
is actually watching. The gap is the finding.</p>

<h2>Shipping a finding, not a report</h2>

<p>The thing I would do differently in every previous analysis I have written: do not
stop at the number.</p>

<p>A document saying "approximately this much is leaking through this mechanism" is
read, agreed with, and filed. Nothing changes, because nobody was given anything to
run.</p>

<p>So the deliverable was three things:</p>

<ol>
  <li>the quantified finding, with the method written out so it can be challenged</li>
  <li>a monitoring specification — what to watch, at what threshold, and who sees it</li>
  <li>a runnable control script implementing that specification against live data</li>
</ol>

<p>The third item is what makes the first two matter. An audit that ends in a PDF
describes a problem once. An audit that ends in a script that runs every week is a
control, and the next instance gets caught in days rather than in next year's audit.</p>

<h2>The general version</h2>

<p>Stage your pipeline and keep every stage on disk. Canonicalise before you aggregate,
or your aggregates lie quietly. State your negative results — proving the controls work
is a finding. And finish by handing over something that runs, not something that is
read.</p>
`,
  },
];

if (typeof module !== 'undefined') module.exports = POSTS;
