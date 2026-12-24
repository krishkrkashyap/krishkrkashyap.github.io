/* Homepage behaviour. No dependencies.
   One rAF loop reads scroll once and hands it to each piece:
   letter portrait, ribbon, split headings, word lighting, edges, flood. */
(() => {
  // set here, not in the HTML, so nothing stays dimmed if this file fails to load
  document.documentElement.classList.add('js');

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#0b0a0b', BONE = '#eceaea', RED = '#e63a32';
  const LETTERS = [...'aeknrshmoxwz', ...'अकमनसरहवगपतल', ...'અકમનસરહવગપતલ'];
  const DIGITS = [...'0123456789'];

  let W = innerWidth, H = innerHeight, Y = scrollY;
  const pointer = { x: -999, y: -999 };
  addEventListener('pointermove', (e) => { pointer.x = e.clientX; pointer.y = e.clientY; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; });

  const fit = (cv) => {
    const dpr = Math.min(devicePixelRatio || 1, 1.75), r = cv.getBoundingClientRect();
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, w: r.width, h: r.height, dpr };
  };
  // Letters are drawn once into a strip and copied from there.
  const atlas = (chars, size, color, dpr) => {
    const px = 2 * Math.ceil(size * .75 * dpr), c = document.createElement('canvas');
    c.width = px * chars.length; c.height = px;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.font = `600 ${size * dpr}px Sometype, Glyphs, monospace`; g.fillStyle = color;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    chars.forEach((ch, i) => g.fillText(ch, px * (i + .5), px / 2));
    return { c, px, n: chars.length, s: px / dpr };
  };
  const put = (g, a, i, x, y, alpha) => {
    g.globalAlpha = alpha;
    g.drawImage(a.c, (i % a.n) * a.px, 0, a.px, a.px, x - a.s / 2, y - a.s / 2, a.s, a.s);
  };

  /* ---------- letter portrait ----------
     About 13,000 letters, one point each, moved by the graphics card.
     Drawing them one by one on a 2D canvas ran at 8 frames a second on a slow phone. */
  const VERT = `
    attribute vec4 a, b;   // a: x, y, strength, letter    b: drift x, drift y, delay, is moon
    uniform vec2 res, mouse; uniform float s, t, size; uniform mediump float n;
    varying float letter, k;
    void main() {
      float gone = clamp((s * 1.65 - b.z) / .9, 0., 1.), e = gone * gone;
      vec2 p = a.xy; k = a.z;
      if (b.w > .5) k *= .88 + .12 * sin(t * .0011 + p.x * .02 + p.y * .03);
      else {
        p += b.xy * e + vec2(0., 90. * e); k *= 1. - gone;
        vec2 m = p - mouse; float d = max(length(m), 1.);
        if (d < 90.) p += m / d * pow(1. - d / 90., 2.) * 34.;
      }
      float beat = floor(t / 140.);   // now and then a letter changes, as if still being typed
      letter = mod(a.w + (mod(floor(b.z * 9973.) + beat, 97.) < 1. ? beat : 0.), n);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
      gl_PointSize = size;
    }`;
  const FRAG = `
    precision mediump float;
    uniform sampler2D strip; uniform vec3 ink; uniform mediump float n;
    varying float letter, k;
    void main() {
      float m = texture2D(strip, vec2((floor(letter + .5) + gl_PointCoord.x) / n, gl_PointCoord.y)).a * k;
      gl_FragColor = vec4(ink * m, m);
    }`;
  const CRATERS = [[-.34, -.22, .2], [.24, .34, .17], [.42, -.3, .12], [-.12, .5, .15], [.08, -.58, .1], [-.55, .2, .12]];

  let photo = null, letters = LETTERS;
  const loadPhoto = () => new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      photo = { d: g.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height }; ok();
    };
    im.onerror = ok;
    im.src = 'assets/portrait-glyphs.png';
  });
  // Light letters for shadow, heavy ones for light, so tone comes from the shapes too.
  const sortLetters = () => {
    const a = atlas(LETTERS, 24, '#fff', 1), g = a.c.getContext('2d');
    const weight = LETTERS.map((ch, i) => [ch, g.getImageData(i * a.px, 0, a.px, a.px).data.reduce((s, v, j) => (j % 4 === 3 ? s + v : s), 0)]);
    letters = weight.sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  };

  class Portrait {
    constructor(cv, print) {
      this.cv = cv; this.print = print;
      this.gl = cv.getContext('webgl', { antialias: false });
      if (!this.gl) { if (!print) cv.style.background = 'url(assets/portrait-glyphs.png) 88% 100%/auto 92% no-repeat'; return; }
      cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
      cv.addEventListener('webglcontextrestored', () => { this.setup(); this.resize(); });
      this.setup();
    }
    setup() {
      const { gl } = this, p = gl.createProgram();
      [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, code]) => {
        const sh = gl.createShader(type); gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(p, sh);
      });
      gl.linkProgram(p); gl.useProgram(p);
      this.u = Object.fromEntries(['res', 'mouse', 's', 't', 'size', 'n', 'ink'].map((k) => [k, gl.getUniformLocation(p, k)]));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      ['a', 'b'].forEach((k, i) => { const l = gl.getAttribLocation(p, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, i * 16); });
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    resize() {
      const { gl, cv, print } = this; if (!gl || !photo) return;
      const r = cv.getBoundingClientRect(), w = r.width, h = r.height, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w) return;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); gl.viewport(0, 0, cv.width, cv.height);

      // place the photo: beside the name on wide screens, above it on tall ones
      const ratio = photo.w / photo.h, tall = print ? w < 760 : w < h * 1.1;
      let ph = print ? (tall ? H * .52 : Math.min(h * .96, 900)) : h - 64, cx = w * (tall ? .5 : .77), y0 = h - ph;
      if (!print) {
        const name = $('h1').getBoundingClientRect(), last = $('h1 .line').getBoundingClientRect();
        if (tall) { ph = Math.max(h * .42, (name.top - r.top - 46) / .6); y0 = 56; }
        else cx = Math.max(w * .72, last.right + ph * ratio * .27 + 18);   // the outlined name must not touch his ear
      }
      const pw = ph * ratio, x0 = cx - pw / 2, ch = clamp(ph / 148, 4.6, 8), cw = ch * .84, top = letters.length - 1;
      const out = [];
      const add = (x, y, tone, delay, moon) => {
        const q = Math.random() * 6.283, f = 60 + Math.random() * 260, i = Math.round(clamp(tone * .7 + Math.random() * .3) * top);
        out.push(Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, tone, i, Math.cos(q) * f, Math.sin(q) * f, delay, moon);
      };
      const at = (x, y) => {
        const u = (x - x0) / pw, v = (y - y0) / ph;
        return u < 0 || v < 0 || u >= 1 || v >= 1 ? -1 : ((v * photo.h | 0) * photo.w + (u * photo.w | 0)) * 4;
      };
      for (let y = y0; y < y0 + ph; y += ch) for (let x = x0; x < x0 + pw; x += cw) {
        const i = at(x, y); if (i < 0 || photo.d[i + 3] < 110) continue;
        const L = photo.d[i] / 255, u = (x - x0) / pw, v = (y - y0) / ph;
        // shoulders and chest thin out into loose letters; the head never does
        if (v > .56 && Math.random() > Math.min(Math.min(u, 1 - u) / .15, (1 - v) / .24)) continue;
        const tone = print ? clamp((.74 - L) * 1.9) : clamp((L - .1) * 1.35 + .05);
        if (tone > .04) add(x, y, tone, u * .35 + Math.random() * .3, 0);
      }
      if (!print) {
        const R = tall ? Math.min(w * .44, ph * .34) : h * .31, mx = cx + pw * .1, my = y0 + ph * (tall ? .3 : .37);
        for (let y = -R; y < R; y += ch) for (let x = -R; x < R; x += cw) {
          if (x * x + y * y > R * R) continue;
          const i = at(mx + x, my + y); if (i >= 0 && photo.d[i + 3] > 40) continue;   // behind him
          let k = clamp(.17 + (x * .6 - y * .7) / R * .13 + Math.random() * .04, .04, .32);
          for (const [a, b, c] of CRATERS) if (Math.hypot(x / R - a, y / R - b) < c) k *= .58;
          add(mx + x, my + y, k, Math.random(), 1);
        }
      }
      const a = atlas(letters, ch * 1.22, '#fff', dpr);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.c);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
      gl.uniform2f(this.u.res, w, h); gl.uniform1f(this.u.size, a.px); gl.uniform1f(this.u.n, a.n);
      gl.uniform3fv(this.u.ink, (print ? INK : BONE).match(/\w\w/g).map((x) => parseInt(x, 16) / 255));
      this.count = out.length / 8; this.dirty = true;
    }
    draw(t, s) {
      const { gl, u } = this; if (!this.count) return;
      const r = this.cv.getBoundingClientRect();
      gl.uniform1f(u.t, t); gl.uniform1f(u.s, s); gl.uniform2f(u.mouse, pointer.x - r.left, pointer.y - r.top);
      gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, this.count);
    }
  }

  class Grass {
    constructor(cv) { this.cv = cv; }
    resize() {
      Object.assign(this, fit(this.cv)); this.blades = []; this.dirty = true;
      for (let x = 0; x < this.w; x += 8) this.blades.push({ x: x + Math.random() * 5, h: this.h * (.22 + Math.random() * .7), a: .12 + Math.random() * .34, k: Math.random() * 6 });
    }
    draw(t) {
      const { g, w, h } = this; if (!g) return;
      g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.strokeStyle = BONE; g.lineWidth = 1;
      for (const b of this.blades) {
        const sway = Math.sin(t / 1300 + b.x * .012 + b.k * .15) * b.h * .22;
        g.globalAlpha = b.a; g.beginPath(); g.moveTo(b.x, h); g.quadraticCurveTo(b.x, h - b.h * .6, b.x + sway, h - b.h); g.stroke();
      }
    }
  }

  /* ---------- letter fields for two projects ---------- */
  class Cells {
    constructor(cv) { this.cv = cv; this.kind = cv.dataset.cells; this.last = 0; }
    resize() {
      Object.assign(this, fit(this.cv));
      const { w, h, dpr } = this; if (!w) return;
      this.c = clamp(w / 52, 8, 15);
      const chars = this.kind === 'mcp' ? LETTERS : DIGITS;
      this.ink = atlas(chars, this.c * 1.05, INK, dpr); this.red = atlas(chars, this.c * 1.15, '#c5211c', dpr);
      this.cols = Math.ceil(w / this.c); this.rows = Math.ceil(h / this.c);
      if (this.kind === 'mcp') {
        const m = document.createElement('canvas'); m.width = this.cols; m.height = this.rows;
        const q = m.getContext('2d', { willReadFrequently: true });
        q.font = `900 ${this.rows * .66}px Display, sans-serif`; q.textAlign = 'center'; q.textBaseline = 'middle';
        q.fillText('MCP', this.cols / 2, this.rows * .54, this.cols * .84);
        this.mask = q.getImageData(0, 0, this.cols, this.rows).data;
      } else this.leaks = [.18, .37, .43, .71, .86].map((x, i) => ({ c: x * this.cols | 0, top: this.rows * (.2 + (i * .37 % .4)) | 0, v: 4 + i % 3 * 2 }));
      this.dirty = true; this.last = 0;
    }
    draw(t) {
      const { g, w, h, c, cols, rows } = this;
      if (!cols || (this.last && t - this.last < 50)) return;   // 20 frames a second is plenty here
      this.last = t || 1;
      g.globalAlpha = 1; g.clearRect(0, 0, w, h);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const n = (x * 31 + y * 17 + (x * y) % 13), X = (x + .5) * c, Y0 = (y + .5) * c;
        if (this.kind === 'mcp') {
          if (this.mask[(y * cols + x) * 4 + 3] > 110) { put(g, this.ink, n, X, Y0, 1); continue; }
          const r = Math.hypot(x - cols / 2, y - rows * .54), v = Math.sin(r * .55 - t / 420);
          if (v > .45) put(g, this.ink, n, X, Y0, (v - .4) * .6);
        } else {
          const lk = this.leaks.find((l) => l.c === x && y >= l.top);
          if (lk) { const f = 1 - (((y - lk.top) - t / 1000 * lk.v) % 14 + 14) % 14 / 14; put(g, this.red, n + (t / 200 | 0), X, Y0, .3 + .7 * (1 - f)); }
          else put(g, this.ink, n, X, Y0, .2 + (n % 5) * .07);
        }
      }
      g.globalAlpha = 1;
    }
  }

  /* ---------- the ribbon: a thread in the dark, a brush stroke on paper ---------- */
  const ribbon = {
    cv: $('#ribbon'), spark: $('#spark'), head: 0, pts: [],
    resize() {
      Object.assign(this, fit(this.cv)); this.drawn = '';
      const top = scrollY, k = clamp(W / 1440, .42, 1.25);
      const kn = [];
      $$('.knot').forEach((e) => {
        const r = e.getBoundingClientRect(), fat = +e.dataset.w > 10;
        const q = { x: r.left, y: r.top + top, w: fat ? e.dataset.w * k : +e.dataset.w };
        if (e.dataset.on) {
          const t = $(e.dataset.on, e.parentElement).getBoundingClientRect(), name = e.dataset.on === '.name';
          q.y = t.top + top + (name ? t.height * (+e.dataset.dy || 55) / 100 : e.dataset.dy * k);
        }
        if (W < 760) q.x = q.x > W * .86 ? W * (fat ? 1.01 : .985) : q.x < W * .12 ? W * (fat ? -.01 : .015) : q.x;
        kn.push(q);
      });
      this.pts = [];
      let far = -1e9;
      for (let i = 0; i < kn.length - 1; i++) {
        const a = kn[i - 1] || kn[i], b = kn[i], c = kn[i + 1], d = kn[i + 2] || c;
        // enough steps that a quickly widening stroke keeps a smooth edge
        const n = Math.max(8, Math.hypot(c.x - b.x, c.y - b.y) / 7 | 0, Math.abs(c.w - b.w) * 2 | 0);
        for (let j = 0; j < n; j++) {
          const t = j / n, t2 = t * t, t3 = t2 * t;
          const f = (p) => .5 * (2 * b[p] + (c[p] - a[p]) * t + (2 * a[p] - 5 * b[p] + 4 * c[p] - d[p]) * t2 + (3 * b[p] - a[p] - 3 * c[p] + d[p]) * t3);
          const y = f('y'); far = Math.max(far, y);
          this.pts.push({ x: f('x'), y, far, w: lerp(b.w, c.w, t * t * (3 - 2 * t)) });
        }
      }
      this.head = Math.min(this.head, this.pts.length - 1);
    },
    draw() {
      const { g, pts } = this; if (!pts.length) return;
      const goal = Y + H * .62;
      let lo = 0, hi = pts.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; pts[m].far <= goal ? lo = m : hi = m - 1; }
      const want = still ? pts.length - 1 : lo;
      this.head += (want - this.head) * (still ? 1 : .13);
      const n = Math.round(this.head), flood = pieces.floodP;
      const state = `${n} ${Y} ${flood > .02}`; if (state === this.drawn) return; this.drawn = state;
      g.clearRect(0, 0, W, H);
      const pass = (color, width, min) => {
        g.strokeStyle = color; g.lineCap = 'round';
        for (let i = 1; i <= n; i++) {
          const a = pts[i - 1], b = pts[i];
          if ((a.y - Y < -60 && b.y - Y < -60) || (a.y - Y > H + 60 && b.y - Y > H + 60) || b.w < min) continue;
          const tip = clamp((n - i) / 26 + .3);           // taper toward the head
          g.lineWidth = width(b.w * (b.w > 10 ? tip : 1)); g.beginPath(); g.moveTo(a.x, a.y - Y); g.lineTo(b.x, b.y - Y); g.stroke();
        }
      };
      pass('#fff', (w) => w, 0);
      pass('#8a8a8a', () => 1.5, 14);
      const h = pts[n];
      this.cv.style.opacity = flood > .02 ? 0 : 1;
      this.spark.style.opacity = still || n < 3 || flood > .02 ? 0 : 1;
      this.spark.style.transform = `translate(${h.x}px,${h.y - Y}px) scale(${1 + h.w / 34})`;
    },
  };

  /* ---------- scroll-linked pieces ---------- */
  const pieces = {
    floodP: 0,
    measure() {
      const box = (el) => { const r = el.getBoundingClientRect(); return { el, y: r.top + scrollY, h: r.height }; };
      this.splits = $$('.split').map(box);
      this.words = $$('.w').map(box).map((b) => ({ ...b, x: b.el.offsetLeft / W }));
      this.edges = $$('.edge').map((el) => ({ ...box(el), path: $('path', el) }));
      this.hero = box($('.hero')); this.flood = box($('.flood')); this.end = box($('.contact'));
    },
    draw() {
      for (const s of this.splits) {
        const p = clamp((Y + H - s.y) / (H * .8 + s.h));
        if (p === s.p) continue; s.p = p;
        const a = still ? -10 : 125 - p * 165;
        s.el.style.setProperty('--a', a + 14 + '%'); s.el.style.setProperty('--b', a - 14 + '%');
      }
      for (const w of this.words) { const lit = still || Y + H * (.8 - w.x * .1) > w.y; if (lit !== w.lit) { w.lit = lit; w.el.classList.toggle('lit', lit); } }
      for (const e of this.edges) {
        const p = clamp((Y + H - e.y) / H); if (p === e.p) continue; e.p = p;
        const peak = lerp(20, 1, Math.sin(clamp(p * 1.15) * Math.PI)), x = lerp(18, 82, p);
        e.path.setAttribute('d', `M0 20.5V18C${x * .5} 18 ${x * .72} ${peak} ${x} ${peak}S${x + (100 - x) * .5} 18 100 17V20.5Z`);
      }
      this.floodP = still ? +(Y + H * .5 > this.flood.y) : clamp((Y - this.flood.y) / (this.flood.h - H));
      const r = still ? 100 : Math.pow(clamp(this.floodP * 1.5), 1.7) * 100;
      if (r !== this.r) { this.r = r; this.flood.el.style.setProperty('--r', r + '%'); }
      document.body.classList.toggle('on-red', this.floodP > 0 && r > 72);
      document.body.classList.toggle('scrolled', Y > H * .6);
    },
  };

  /* ---------- real GitHub calendar ---------- */
  const dots = {
    cv: $('#dots'), data: null,
    draw() {
      if (!this.data) return;
      const { g, w, h } = fit(this.cv), cells = [...this.data.levels], off = new Date(this.data.start + 'T00:00Z').getUTCDay();
      const weeks = Math.ceil((cells.length + off) / 7), s = Math.min(w / weeks, h / 7);
      cells.forEach((l, i) => {
        const n = i + off, last = i === cells.length - 1;
        g.fillStyle = last ? RED : BONE; g.globalAlpha = +l || last ? 1 : .35;
        g.beginPath(); g.arc(((n / 7 | 0) + .5) * s, (n % 7 + .5) * s, s * [.07, .2, .29, .38, .46][l], 0, 7); g.fill();
      });
    },
  };
  fetch('assets/activity.json').then((r) => r.json()).then((d) => {
    dots.data = d; $('#commits').textContent = d.total.toLocaleString('en-US');
    $('#dots-note').textContent = `Active on ${d.active} of ${d.days} days. Longest run ${d.longest} days. The red dot is the latest day.`;
    dots.draw();
  }).catch(() => { dots.cv.hidden = true; });

  /* ---------- loop ---------- */
  const hero = new Portrait($('#portrait'), false), end = new Portrait($('#portrait-end'), true), grass = new Grass($('#grass'));
  const scenes = [hero, grass, end, ...$$('.cells').map((c) => new Cells(c))];
  const near = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < H; };
  const measure = () => {
    W = document.documentElement.clientWidth; H = innerHeight; Y = scrollY;
    pieces.measure(); ribbon.resize();
  };
  const resize = () => { measure(); scenes.forEach((x) => x.resize()); dots.draw(); };
  let odd = false, turn = 0;
  const frame = (t) => {
    const moved = Y !== scrollY;
    if (Math.abs(scrollY - turn) > 24) { document.body.classList.toggle('away', scrollY > turn && scrollY > H * .7); turn = scrollY; }
    Y = scrollY; odd = !odd;
    pieces.draw(); ribbon.draw();
    if (moved || odd) for (const x of scenes) {   // idle scenes run at half rate
      if (!near(x.cv) || (still && !x.dirty)) continue;
      x.dirty = false;
      x.draw(still ? 0 : t, still ? 0 : x === hero ? clamp((Y - H * .06) / (pieces.hero.h - H * 1.15)) : x === end ? clamp(1 - (Y + H - pieces.end.y) / (H * .95)) : 0);
    }
    requestAnimationFrame(frame);
  };
  let timer, lastW = 0, lastBody = 0;
  new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // phone address bars change only the height; do not rebuild the portrait for that
      if (innerWidth !== lastW || Math.abs(innerHeight - H) > 160) { lastW = innerWidth; resize(); } else measure();
      lastBody = document.body.scrollHeight;
    }, 80);
  }).observe(document.body);
  addEventListener('resize', () => { if (document.body.scrollHeight === lastBody) { clearTimeout(timer); timer = setTimeout(resize, 120); } });

  Promise.all([loadPhoto(), ...['600 12px Sometype', '900 12px Display', '700 12px Semi'].map((f) => document.fonts.load(f)), document.fonts.load('12px Glyphs', 'अઅ')])
    .finally(() => { sortLetters(); lastW = innerWidth; resize(); requestAnimationFrame(frame); });

  /* ---------- controls ---------- */
  const press = (group, btn) => $$('button', group).forEach((b) => b.setAttribute('aria-pressed', b === btn));
  const SAY = {
    en: '@Ramesh please deep clean the coffee machine by 5 pm',
    hinglish: '@Ramesh 5 baje tak coffee machine deep clean kar dena',
    hi: '@Ramesh शाम 5 बजे तक कॉफ़ी मशीन की डीप क्लीनिंग कर देना',
    gu: '@Ramesh સાંજે 5 વાગ્યા સુધીમાં કોફી મશીન ડીપ ક્લીન કરી દેજો',
  };
  $('#lang-demo .tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    press(e.currentTarget, b);
    const p = $('.bubble'); p.textContent = SAY[b.dataset.l]; p.lang = b.dataset.l === 'hinglish' ? 'hi-Latn' : b.dataset.l;
  });

  // The ERP's allocation rule: oldest batch first, and never more than a batch holds.
  const allocate = (batches, wanted) => {
    let left = wanted;
    const taken = [...batches].sort((a, b) => a.made.localeCompare(b.made)).map((b) => { const take = Math.min(b.qty, left); left -= take; return { ...b, take }; });
    return { taken, short: left };
  };
  const trays = $('#trays'), rows = $$('#fifo-demo li');
  const batches = rows.map((el) => ({ el, made: el.dataset.made, qty: +el.dataset.qty, day: el.dataset.day }));
  const dispatch = () => {
    const { taken, short } = allocate(batches, +trays.value), used = taken.filter((b) => b.take);
    $('#trays-n').textContent = trays.value;
    taken.forEach((b) => {
      const go = short ? 0 : b.take;   // too little stock stops the whole dispatch, not half of it
      $$('i', b.el).forEach((tray, i) => tray.classList.toggle('gone', i < go));
      $('.left', b.el).textContent = b.qty === go ? 'empty' : `${b.qty - go} left`;
    });
    $('#fifo-say').textContent = short
      ? `Only ${trays.value - short} in stock, ${short} short. Nothing leaves until someone allows a partial dispatch.`
      : `Takes ${used.map((b) => `${b.take} from ${b.day}`).join(', then ')}. Every tray stays traceable to its batch.`;
  };
  trays.addEventListener('input', dispatch); dispatch();

  const filter = $('#filter'); filter.hidden = false;
  filter.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    press(filter, b); $$('.row').forEach((r) => { r.hidden = !!b.dataset.k && r.dataset.kind !== b.dataset.k; });
  });

  const form = $('#note'); form.noValidate = true;
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const msg = form.msg.value.trim(), who = form.who.value.trim();
    $('#msg-err').textContent = msg ? '' : 'Write a message first.';
    form.msg.setAttribute('aria-invalid', !msg);
    if (!msg) return form.msg.focus();
    const text = encodeURIComponent(msg + (who ? `\n\n${who}` : ''));
    if (e.submitter?.value === 'mail') location.href = `mailto:${KK.mail}?subject=${encodeURIComponent('Note from your portfolio')}&body=${text}`;
    else window.open(`https://wa.me/${KK.wa}?text=${text}`, '_blank', 'noopener');
  });
})();
