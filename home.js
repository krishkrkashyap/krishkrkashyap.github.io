/* ============================================================
   home.js: homepage template, called by build-seo.js.
   Plain HTML output, so every crawler sees the full page.
   Archive list, posts, education and certificates come from
   data.js / posts.js. Edit featured copy here.
   ============================================================ */
const fs = require('fs');
const path = require('path');

const icon = {
  github: 'M208.31,75.68A59.78,59.78,0,0,0,202.93,28,8,8,0,0,0,196,24a59.75,59.75,0,0,0-48,24H124A59.75,59.75,0,0,0,76,24a8,8,0,0,0-6.93,4,59.78,59.78,0,0,0-5.38,47.68A58.14,58.14,0,0,0,56,104v8a56.06,56.06,0,0,0,48.44,55.47A39.8,39.8,0,0,0,96,192v8H72a24,24,0,0,1-24-24A40,40,0,0,0,8,136a8,8,0,0,0,0,16,24,24,0,0,1,24,24,40,40,0,0,0,40,40H96v16a8,8,0,0,0,16,0V192a24,24,0,0,1,48,0v40a8,8,0,0,0,16,0V192a39.8,39.8,0,0,0-8.44-24.53A56.06,56.06,0,0,0,216,112v-8A58.14,58.14,0,0,0,208.31,75.68ZM200,112a40,40,0,0,1-40,40H112a40,40,0,0,1-40-40v-8a41.74,41.74,0,0,1,6.9-22.48A8,8,0,0,0,80,73.83a43.81,43.81,0,0,1,.79-33.58,43.88,43.88,0,0,1,32.32,20.06A8,8,0,0,0,119.82,64h32.35a8,8,0,0,0,6.74-3.69,43.87,43.87,0,0,1,32.32-20.06A43.81,43.81,0,0,1,192,73.83a8.09,8.09,0,0,0,1,7.65A41.72,41.72,0,0,1,200,104Z',
  linkedin: 'M216,24H40A16,16,0,0,0,24,40V216a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V40A16,16,0,0,0,216,24Zm0,192H40V40H216V216ZM96,112v64a8,8,0,0,1-16,0V112a8,8,0,0,1,16,0Zm88,28v36a8,8,0,0,1-16,0V140a20,20,0,0,0-40,0v36a8,8,0,0,1-16,0V112a8,8,0,0,1,15.79-1.78A36,36,0,0,1,184,140ZM100,84A12,12,0,1,1,88,72,12,12,0,0,1,100,84Z',
  whatsapp: 'M187.58,144.84l-32-16a8,8,0,0,0-8,.5l-14.69,9.8a40.55,40.55,0,0,1-16-16l9.8-14.69a8,8,0,0,0,.5-8l-16-32A8,8,0,0,0,104,64a40,40,0,0,0-40,40,88.1,88.1,0,0,0,88,88,40,40,0,0,0,40-40A8,8,0,0,0,187.58,144.84ZM152,176a72.08,72.08,0,0,1-72-72A24,24,0,0,1,99.29,80.46l11.48,23L101,118a8,8,0,0,0-.73,7.51,56.47,56.47,0,0,0,30.15,30.15A8,8,0,0,0,138,155l14.61-9.74,23,11.48A24,24,0,0,1,152,176ZM128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24Zm0,192a87.87,87.87,0,0,1-44.06-11.81,8,8,0,0,0-6.54-.67L40,216,52.47,178.6a8,8,0,0,0-.66-6.54A88,88,0,1,1,128,216Z',
};
const svg = (n) => `<svg viewBox="0 0 256 256" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="${icon[n]}"/></svg>`;

// Projects told in full above the archive, so the archive skips them.
const FEATURED = ['WhatsApp AI Operations', 'Petpooja POS MCP', 'Production ERP', 'Margin-Leakage'];
// Left off the homepage altogether.
const HIDDEN = ['k-pos'];
// Anything not listed here is filed under "Operations".
const KIND = {
  AI: ['Facial Recognition', 'LLM Research'],
  Finance: ['XTS', 'Charting', 'Trading Strategy', 'Tradesheet', 'Prodigy', 'Sales Analytics', 'POS-to-Tally', 'Purchase Comparison'],
};
// Projects with an article about them.
const POST_FOR = {
  'WhatsApp AI Operations': 'whatsapp-task-bot-for-500-staff',
  'Petpooja POS MCP': 'mcp-server-over-a-pos',
  'Production ERP': 'fifo-stock-you-can-trace',
  'Margin-Leakage': 'the-leak-that-was-not-in-the-data',
  'POS-to-Tally': 'tally-remoteid-does-not-deduplicate',
  'Purchase Comparison': 'replacing-a-spreadsheet-people-trust',
  'Sales Analytics': 'half-a-million-rows-in-the-browser',
  'Menu Automation': 'word-menu-to-print-ready-pdf',
  'WhatsApp Operations Agent': 'scheduling-work-around-an-event',
  'Biometric Attendance': 'fingerprints-that-never-leave-the-device',
  Cashbook: 'a-cashbook-on-google-sheets',
};
const NEUTRAL = [
  [/^Shagun /, ''],
  [/ — Upper Crust$/, ' Platform'],
  [/ for a 12-outlet group/, ' for a multi-branch business'],
  [/^12-outlet e-commerce/, 'Multi-branch e-commerce'],
  [/outlet-based fulfilment/, 'branch-based fulfilment'],
  [/ for 12 outlets/, ' for multiple branches'],
  [/per-outlet/g, 'per-branch'],
  [/ with a bakery-versus-restaurant segmentation/, ' with a segmentation'],
];
const starts = (list, n) => list.some((s) => n.startsWith(s));
const kindOf = (n) => Object.keys(KIND).find((k) => starts(KIND[k], n)) || 'Operations';

// Shown first in the homepage writing list.
const LEAD = ['whatsapp-task-bot-for-500-staff', 'tally-remoteid-does-not-deduplicate', 'mcp-server-over-a-pos', 'fifo-stock-you-can-trace', 'scheduling-work-around-an-event', 'the-leak-that-was-not-in-the-data'];
const postFor = (n) => POST_FOR[Object.keys(POST_FOR).find((k) => n.startsWith(k))];

module.exports = function buildHome(D, POSTS, esc) {
  // house style on the homepage: commas and hyphens, no long dashes
  const t = (s) => esc(String(s).replace(/\s+—\s+/g, ', ').replace(/[–−]/g, '-'));
  // The homepage presents the engineering, so employer and client names are left out of project text.
  const plain = (x) => NEUTRAL.reduce((v, [a, b]) => v.replace(a, b), x);
  const head = fs.readFileSync(path.join(__dirname, 'home-head.tpl'), 'utf8');
  const activity = JSON.parse(fs.readFileSync(path.join(__dirname, 'assets', 'activity.json'), 'utf8'));
  const wa = D.contact.phone.replace(/\D/g, '');
  const split = (tag, text, cls = '') => `<${tag} class="split ${cls}" data-t="${esc(text)}">${esc(text)}</${tag}>`;
  const words = (s) => s.split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' ');
  // Ribbon waypoints: x and y in percent of the section, or y pinned to an element (selector, pixel offset).
  // only: 'wide' or 'phone' for a turn that belongs to one of the two layouts.
  const knot = (x, y, w, on, dy = 0, only = '') => `<i class="knot" data-w="${w}"${on ? ` data-on="${on}" data-dy="${dy}"` : ''}${only ? ` data-only="${only}"` : ''} style="left:${x}%;top:${y}%"></i>`;
  const edge = (to) => `<svg class="edge" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path fill="var(--${to})" d="M0 20L50 14L100 20Z"/></svg>`;

  const archive = D.projects.filter((p) => !starts([...FEATURED, ...HIDDEN], p.name));
  const rows = archive.map((p) => `
        <details class="row" data-kind="${kindOf(p.name)}">
          <summary><span class="row-name">${t(plain(p.name))}</span><span class="row-stack">${p.techStack.slice(0, 3).map(t).join(', ')}</span></summary>
          <div class="row-body">
            <p>${t(plain(p.description))}</p>
            <p class="small">Built with ${p.techStack.map(t).join(', ')}.${p.github ? ` <a href="${esc(p.github)}">Source on GitHub</a>` : ''}${postFor(p.name) ? ` <a href="blog/${postFor(p.name)}.html">Read the write-up</a>` : ''}</p>
          </div>
        </details>`).join('');

  const date = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const posts = [...POSTS.filter((p) => LEAD.includes(p.slug)), ...POSTS.filter((p) => !LEAD.includes(p.slug))].slice(0, 6).map((p) => `
        <li><a href="blog/${p.slug}.html"><span class="post-title">${t(p.title)}</span><time datetime="${p.date}">${date(p.date)}</time></a></li>`).join('');

  const roles = [
    ['2026', 'now', 'AI Engineer', 'Ahmedabad', 'Since May 2026',
      ['Sole engineer on 40+ systems: POS, ERP, payroll, production planning, e-commerce, CRM and WhatsApp automation.',
        'Built an accounting bridge that turns each day of sales into balanced Tally vouchers.',
        'Built an attendance kiosk where fingerprint templates never leave the device.']],
    ['2026', '', 'Research Analyst, AI and Quantitative Systems', 'Junomoneta Finsol', 'January to April 2026',
      ['Put Claude, GPT-4, Gemini and Qwen behind one interface and cut manual research time by 60%.',
        'Tested models on data they had not seen, with walk-forward validation across 3+ market regimes.']],
    ['2025', '', 'Associate Research Analyst, Data Engineering', 'Junomoneta Finsol', 'July to December 2025',
      ['Ran ETL pipelines over 100,000+ data points a day, with automated validation and anomaly detection.']],
    ['2024', '', 'Python Developer Intern', 'Prodigy Infotech', '2024',
      ['Shipped 4 Python projects, including an ETL pipeline for financial data.']],
  ].map(([a, b, title, org, when, pts]) => `
      <article class="role">
        <p class="year" aria-hidden="true">${a}${b ? `<span> to ${b}</span>` : ''}</p>
        <div>
          <h3>${esc(title)}</h3>
          <p class="org">${esc(org)}. ${when}.</p>
          <ul>${pts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
        </div>
      </article>`).join('');

  const tools = [
    ['Language models', ['Claude API', 'OpenAI', 'Gemini', 'Groq', 'Ollama', 'MCP servers', 'Tool calling', 'RAG', 'pgvector', 'LangGraph', 'Whisper']],
    ['Backends', ['Python', 'FastAPI', 'TypeScript', 'Node.js', 'Fastify', 'Prisma', 'PostgreSQL', 'Redis', 'SQLite', 'MongoDB']],
    ['Interfaces', ['React', 'Next.js', 'Tailwind CSS', 'React Native', 'Kotlin', 'Jetpack Compose']],
    ['Data', ['Pandas', 'Parquet', 'scikit-learn', 'PyTorch', 'statsmodels', 'Playwright']],
    ['Integrations', ['Petpooja POS', 'Tally', 'Razorpay', 'WhatsApp', 'Docker', 'AWS', 'Receipt printers']],
  ].map(([g, items]) => `
        <div class="tools"><h3>${g}</h3><p>${items.map((i) => `<span class="w">${i}</span>`).join(' ')}</p></div>`).join('');

  const socials = [['GitHub', D.contact.github], ['LinkedIn', D.contact.linkedin], ['X', D.contact.twitter],
    ['Instagram', D.contact.instagram], ['Facebook', D.contact.facebook], ['Pinterest', D.contact.pinterest]];

  return `<!DOCTYPE html>
<!-- Generated by build-seo.js from home.js, home-head.tpl and data.js. Do not edit by hand. -->
<html lang="en">
<head>
  ${head.trim()}
  <meta name="theme-color" content="#0b0a0b">
  <link rel="preload" href="assets/fonts/archivo-display.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="assets/fonts/archivo-text.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="nav">
    <a href="#top">Krish Kumar</a>
    <nav aria-label="Main">
      <a href="#projects">Projects</a>
      <a href="#experience">Experience</a>
      <a href="blog/">Writing</a>
      <a href="resume.html">Résumé</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>

  <canvas id="ribbon" aria-hidden="true"></canvas>
  <div id="spark" aria-hidden="true"></div>

  <main id="main">
    <section class="hero" id="top">
      <div class="hero-stage">
        <canvas id="portrait" role="img" aria-label="Portrait of Krish Kumar drawn in English, Hindi and Gujarati letters, with a pale moon behind"></canvas>
        <canvas id="grass" aria-hidden="true"></canvas>
        <div class="hero-copy">
          <h1><span class="solid">Krish</span> <span class="line">Kumar</span></h1>
          <p class="lede">AI engineer in Ahmedabad. I build language model systems that people rely on at work every day.</p>
          <p class="actions"><a class="btn" href="#projects">See projects</a><a class="btn ghost" href="assets/Krish_Kumar_Resume.pdf">Résumé PDF</a></p>
        </div>
      </div>
      ${knot(68, 52, 2, 'button')}
    </section>

    <section class="about" id="about">
      ${knot(92, 1, 2)}${knot(50, 4, 2)}${knot(10, 3, 2)}${knot(3, 14, 2)}${knot(3, 30, 2, '.about-grid', -190)}${knot(45, 44, 2, '.about-grid', -70)}${knot(92, 50, 2, '.about-grid', -20)}${knot(97, 74, 2)}${knot(96, 92, 2)}${knot(70, 99, 2)}
      <p class="statement">${words('I design AI agents and build everything underneath them: tool calling, retrieval, Python and TypeScript backends, data pipelines, and the interfaces people use every day.')}</p>
      <div class="about-grid">
        <img src="assets/krish-kumar-developer-portrait.webp" width="780" height="905" loading="lazy" alt="Krish Kumar, smiling, in glasses and a dark shirt">
        <dl class="facts">
          <div><dt>production systems delivered in six months, as the only engineer</dt><dd>40+</dd></div>
          <div><dt>people using one WhatsApp assistant I built</dt><dd>~500</dd></div>
          <div><dt>languages it understands: English, Hindi, Hinglish and Gujarati</dt><dd>4</dd></div>
        </dl>
      </div>
    </section>

    <section class="skills" id="skills">
      ${knot(20, 3, 2)}${knot(72, 8, 2, 'h2', -60)}${knot(92, 20, 2, 'h2', 70)}${knot(80, 28, 2, 'h2', 140)}${knot(74, 16, 2, 'h2', 40)}${knot(88, 11, 2, 'h2', -20)}${knot(97, 40, 2)}${knot(96, 80, 3)}
      <h2>Tools I reach for</h2>${tools}
    </section>

    <section class="experience paper" id="experience">
      ${edge('paper')}
      ${knot(92, 4, 40)}${knot(70, 11, 54, '.huge', 120)}${knot(96, 16, 50, '.huge', 330, 'phone')}${knot(95, 24, 50)}${knot(97, 50, 44)}${knot(94, 74, 56)}${knot(97, 88, 44)}${knot(80, 98, 36)}
      ${split('h2', 'Experience', 'huge n10')}${roles}
      <div class="study">
        <div><h3>Education</h3>${D.education.map((e) => `<p><strong>${t(e.degree)}</strong><br>${t(e.school)}, ${t(e.year)}</p>`).join('')}</div>
        <div><h3>Certificates</h3>${D.certifications.slice(0, 3).map((c) => `<p><strong>${t(c.name)}</strong><br>${t(c.issuer)}, ${c.year}</p>`).join('')}</div>
      </div>
    </section>

    <section class="activity" id="activity">
      ${edge('ink')}
      ${knot(40, 8, 3)}${knot(4, 24, 2)}${knot(3, 60, 2, '#dots', -20)}${knot(3, 90, 2, '#dots-note', 10)}${knot(30, 98, 2)}${knot(80, 99, 2)}
      <h2><span id="commits">${activity.total.toLocaleString('en-US')}</span> contributions on GitHub in the last year</h2>
      <canvas id="dots" role="img" aria-label="Calendar of daily GitHub contributions, larger dots mean more work that day"></canvas>
      <p class="small" id="dots-note"></p>
    </section>

    <section class="work paper" id="projects">
      ${edge('paper')}
      ${knot(74, 2, 46)}${knot(46, 0, 60, '.huge', 150)}${knot(93, 0, 50, '.huge', 345, 'wide')}
      ${split('h2', 'Projects', 'huge n8')}

      <article class="project">
        ${knot(62, 0, 58, '.name')}${knot(-6, 0, 46, '.name', 135)}${knot(-6, 100, 50)}
        ${split('h3', 'WhatsApp agent', 'name n14')}
        <div class="project-text">
          <p>Task agent for about 500 people who will not install another app. An admin tags someone in a message, the agent turns it into a task, chases it, and collects photo proof.</p>
          <p>The model picks from a small set of lookup tools, and some answer only to admins. If every model provider is down, a keyword fallback keeps it working.</p>
          <p class="small">FastAPI, PostgreSQL with pgvector, Redis, Claude, OpenAI, Groq, Gemini. <a href="blog/whatsapp-task-bot-for-500-staff.html">How it was built</a></p>
        </div>
        <div class="demo" id="lang-demo">
          <div class="tabs" role="group" aria-label="Message language">
            <button type="button" aria-pressed="true" data-l="en">English</button><button type="button" aria-pressed="false" data-l="hinglish">Hinglish</button><button type="button" aria-pressed="false" data-l="hi" lang="hi">हिन्दी</button><button type="button" aria-pressed="false" data-l="gu" lang="gu">ગુજરાતી</button>
          </div>
          <p class="bubble" aria-live="polite">@Ramesh please deep clean the coffee machine by 5 pm</p>
          <pre class="call">assign_task
  assignee  Ramesh
  task      Deep clean coffee machine
  due       17:00</pre>
          <p class="small">Four ways to ask, one task created. Simplified example.</p>
        </div>
      </article>

      <article class="project flip">
        ${knot(40, 0, 46, '.name')}${knot(106, 0, 52, '.name', 135)}${knot(106, 100, 46)}
        ${split('h3', 'POS over MCP', 'name n12')}
        <div class="project-text">
          <p>A Model Context Protocol server over a commercial point of sale. Ask about stock, purchases or orders in plain language and the model calls the right one of 12 tools.</p>
          <p>It follows the POS paging, forgives loosely typed branch names, and refuses to write to more than one branch at once.</p>
          <p class="small">TypeScript, MCP SDK, Zod. <a href="blog/mcp-server-over-a-pos.html">Read how it works</a></p>
        </div>
        <canvas class="cells" data-cells="mcp" role="img" aria-label="Rings of letters pulsing outward from the letters M C P"></canvas>
      </article>

      <article class="project">
        ${knot(60, 0, 60, '.name')}${knot(-6, 0, 46, '.name', 125)}${knot(-6, 100, 52)}
        ${split('h3', 'Factory ERP', 'name n12')}
        <div class="project-text">
          <p>Runs a production unit from the day's plan to the dispatch gate: recipes, raw material issue, yield, batch stock and barcodes.</p>
          <p>Stock is a list of dated batches, never one number. The oldest batch leaves first, and every line on a dispatch points back to the batch it came from.</p>
          <p class="small">Next.js, TypeScript, Prisma, PostgreSQL. <a href="blog/fifo-stock-you-can-trace.html">How the stock works</a></p>
        </div>
        <div class="demo" id="fifo-demo">
          <p class="pick"><label for="trays">Trays to dispatch</label> <output id="trays-n" for="trays">18</output></p>
          <input id="trays" type="range" min="1" max="60" value="18" aria-describedby="fifo-say">
          <ul>${[['Monday', '2026-12-21', 12], ['Tuesday', '2026-12-22', 20], ['Wednesday', '2026-12-23', 16]].map(([day, made, qty]) => `
            <li data-day="${day}" data-made="${made}" data-qty="${qty}"><span>${day}</span><span class="trays" aria-hidden="true">${'<i></i>'.repeat(qty)}</span><span class="left">${qty} left</span></li>`).join('')}
          </ul>
          <p id="fifo-say" aria-live="polite"></p>
          <p class="small">Sample stock. Same allocation rule as the real system, running in your browser.</p>
        </div>
      </article>

      <article class="project flip">
        ${knot(45, 0, 56, '.name')}${knot(106, 0, 50, '.name', 135)}${knot(104, 96, 50)}${knot(84, 116, 40)}
        ${split('h3', 'Margin audit', 'name n12')}
        <div class="project-text">
          <p>A full year of transactions through a staged pandas pipeline. Prices at the till were clean. The money was leaving through a kind of transaction no control was watching.</p>
          <p>Delivered with a monitoring spec and a script that runs the check.</p>
          <p class="small">Python, Pandas, Parquet. <a href="blog/the-leak-that-was-not-in-the-data.html">Read the audit story</a></p>
        </div>
        <canvas class="cells" data-cells="audit" role="img" aria-label="A field of digits with a few red ones draining out of the bottom"></canvas>
      </article>
    </section>

    <section class="archive" id="archive">
      ${edge('ink')}
      ${knot(12, 4, 3)}${knot(3, 20, 2)}${knot(2.5, 60, 2)}${knot(3, 90, 2)}${knot(3, 98, 2)}
      <h2>${archive.length} more projects</h2>
      <div class="tabs" id="filter" role="group" aria-label="Filter projects" hidden>
        <button type="button" aria-pressed="true" data-k="">All</button><button type="button" aria-pressed="false" data-k="Operations">Operations</button><button type="button" aria-pressed="false" data-k="Finance">Finance and data</button><button type="button" aria-pressed="false" data-k="AI">AI and vision</button>
      </div>
      <div class="rows">${rows}
      </div>
    </section>

    <section class="writing" id="writing">
      ${knot(60, 5, 2)}${knot(97, 17, 2)}${knot(97, 60, 2)}${knot(94, 88, 2, '.more', 0)}${knot(70, 99, 2)}
      <h2>Things I learned building these</h2>
      <ul class="posts">${posts}
      </ul>
      <p class="actions more"><a class="btn ghost" href="blog/">All ${POSTS.length} articles</a></p>
    </section>

    <section class="flood">
      <div class="flood-stage"><canvas id="rings" aria-hidden="true"></canvas><div class="flood-red"><h2 id="write">Write to me</h2></div></div>
      ${knot(50, 25, 2)}
    </section>

    <section class="contact" id="contact" aria-labelledby="write">
      <canvas id="portrait-end" aria-hidden="true"></canvas>
      <form id="note">
        <p>Tell me what you are building, or what keeps breaking. The buttons open WhatsApp or your mail app with the note filled in.</p>
        <label for="who">Your name</label>
        <input id="who" name="who" type="text" autocomplete="name">
        <label for="msg">Message</label>
        <textarea id="msg" name="msg" rows="5" required aria-describedby="msg-err"></textarea>
        <p id="msg-err" class="err" role="alert"></p>
        <p class="actions"><button class="btn" type="submit" name="via" value="wa">Send on WhatsApp</button><button class="btn ghost" type="submit" name="via" value="mail">Send by email</button></p>
        <p class="direct"><a href="mailto:${esc(D.contact.email)}">${esc(D.contact.email)}</a></p>
        <ul class="socials">${socials.map(([n, u]) => `<li><a rel="me" href="${esc(u)}">${n}</a></li>`).join('')}<li><a href="photos.html">Photos</a></li></ul>
      </form>
      <footer>© 2026 Krish Kumar <a href="#top">Back to top</a></footer>
    </section>
  </main>

  <nav class="dock" aria-label="Profiles">
    <a rel="me" href="${esc(D.contact.github)}" aria-label="GitHub">${svg('github')}</a>
    <a rel="me" href="${esc(D.contact.linkedin)}" aria-label="LinkedIn">${svg('linkedin')}</a>
    <a href="https://wa.me/${wa}" aria-label="WhatsApp">${svg('whatsapp')}</a>
  </nav>

  <script>window.KK=${JSON.stringify({ wa, mail: D.contact.email })}</script>
  <script src="script.js" defer></script>
</body>
</html>
`;
};
module.exports.postFor = postFor;
