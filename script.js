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

  /* ---------- letter scenes on the graphics card ----------
     About 20,000 letters, one point each. Drawing them one by one on a 2D canvas
     ran at 8 frames a second on a slow phone. */
  const rgb = (hex) => hex.match(/\w\w/g).map((x) => parseInt(x, 16) / 255);
  // Sets up a scene now, and again if the browser takes the graphics context away and gives it back.
  const onCard = (scene, vert, frag, names) => {
    const gl = scene.gl = scene.cv.getContext('webgl', { antialias: false, failIfMajorPerformanceCaveat: true });   // a processor pretending to be a graphics card took 40 seconds
    if (!gl) return;
    const setup = () => {
      const p = gl.createProgram();
      [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]].forEach(([type, code]) => {
        const sh = gl.createShader(type); gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(p, sh);
      });
      gl.linkProgram(p); gl.useProgram(p);
      scene.u = Object.fromEntries(names.map((k) => [k, gl.getUniformLocation(p, k)]));
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      scene.attribute = (k, size, stride, at) => { const l = gl.getAttribLocation(p, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride, at); };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };
    scene.cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
    scene.cv.addEventListener('webglcontextrestored', () => { setup(); scene.resize(); });
    setup();
  };
  const strip = (gl, a) => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.c);
    return { tex, px: a.px };
  };
  const fitCard = (scene, most) => {
    const r = scene.cv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, most);
    scene.cv.width = Math.round(r.width * dpr); scene.cv.height = Math.round(r.height * dpr);
    scene.gl?.viewport(0, 0, scene.cv.width, scene.cv.height);
    return { r, w: r.width, h: r.height, dpr };
  };

  const VERT = `
    attribute vec4 a, b;   // a: x, y, strength, letter    b: drift x, drift y, delay, kind: 0 him, 1 moon, 2 air, 3 seed off the grass, 4 moon behind him
    uniform vec2 res, mouse, button, pace; uniform float s, t, size, front, calm, span; uniform mediump float n;
    varying float letter, k, heat;
    void main() {
      vec2 p = a.xy, away = p - button; k = a.z;
      float gone = clamp((s * pace.x - b.z) / pace.y, 0., 1.), e = gone * gone;
      // Waves from the shirt button: a small one while it waits, wide rings once the page scrolls.
      float d = max(length(away), 1.), x = d - front;
      float wave = smoothstep(.15, 1., sin(x * .052 + 2.)) * smoothstep(-300., -90., x) * (1. - smoothstep(-6., 26., x)) * step(1., front);
      float r = mod(t * span * .00037, span * 1.3);   // the waiting wave stays on the shirt, well below the face
      wave = min(wave + calm * exp(-pow((d - r) / 9., 2.)) * (1. - smoothstep(span * .4, span, r)), 1.);
      heat = wave;
      if (b.w < .5) {
        p += b.xy * e + vec2(0., 90. * e) + away / d * wave * 7.;
        k = max(k, wave * .9) * (1. - gone);
        vec2 m = p - mouse; float q = max(length(m), 1.);
        if (q < 90.) p += m / q * pow(1. - q / 90., 2.) * 34.;
      } else if (b.w < 1.5 || b.w > 3.5) {
        k *= .88 + .12 * sin(t * .0011 + p.x * .02 + p.y * .03);
        if (b.w > 3.5) k *= gone; else k = max(k, wave * .7);
      } else if (b.w < 2.5) k *= wave;
      else { p += vec2(b.x * .8 * gone, -(60. + abs(b.y)) * gone); k *= sin(3.1416 * gone); heat *= .5; }
      float beat = floor(t / 140.);   // now and then a letter changes, as if still being typed
      letter = mod(a.w + (mod(floor(b.z * 9973.) + beat, 97.) < 1. ? beat : 0.), n);
      gl_Position = vec4(p.x / res.x * 2. - 1., 1. - p.y / res.y * 2., 0., 1.);
      gl_PointSize = size;
    }`;
  const FRAG = `
    precision mediump float;
    uniform sampler2D strip; uniform vec3 ink, red; uniform mediump float n;
    varying float letter, k, heat;
    void main() {
      float m = texture2D(strip, vec2((floor(letter + .5) + gl_PointCoord.x) / n, gl_PointCoord.y)).a * k;
      gl_FragColor = vec4(mix(ink, red, heat) * m, m);
    }`;
  const CRATERS = [[-.34, -.22, .2], [.24, .34, .17], [.42, -.3, .12], [-.12, .5, .15], [.08, -.58, .1], [-.55, .2, .12]];
  const BUTTON = [.526, .834];          // where his real shirt button is in the photo, as a share of width and height
  const PACE = [1.5, .42];              // how fast the wave runs, and how long a letter takes to let go after it passes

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
      this.cv = cv; this.print = print; this.button = { x: 0, y: 0 }; this.far = 1;
      onCard(this, VERT, FRAG, ['res', 'mouse', 'button', 'pace', 's', 't', 'size', 'front', 'calm', 'span', 'n', 'ink', 'red']);
    }
    resize() {
      const { gl, cv, print } = this; if (!photo) return;
      const { r, w, h, dpr } = fitCard(this, 2); if (!w) return;

      // place the photo: beside the name on wide screens, above it on tall ones
      const ratio = photo.w / photo.h, tall = print ? w < 760 : w < h * 1.1;
      let ph = print ? (tall ? pieces.screen * .52 : Math.min(h * .96, 900)) : h - 64, cx = w * (tall ? .5 : .77), y0 = h - ph;
      if (!print) {
        const name = $('h1').getBoundingClientRect(), last = $('h1 .line').getBoundingClientRect();
        if (tall) { ph = Math.max(h * .42, (name.top - r.top - 46) / .6); y0 = 56; }
        else cx = Math.max(w * .72, last.right + ph * ratio * .27 + 18);   // the outlined name must not touch his ear
      }
      const pw = ph * ratio, x0 = cx - pw / 2, ch = clamp(ph / 148, 4.6, 8), cw = ch * .84, top = letters.length - 1;
      const bx = x0 + pw * BUTTON[0], by = y0 + ph * BUTTON[1];
      this.button = { x: bx, y: by, size: clamp(pw * .031, 13, 20) }; this.h = h;
      this.far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - bx, y - by)));
      if (!gl) {   // no graphics card: the plain picture, fading out at the bottom and the shoulders
        const place = `${x0}px ${y0}px/${pw}px ${ph}px no-repeat`;
        if (!print) Object.assign(cv.style, { background: `url(assets/portrait-glyphs.png) ${place}`, mask: `linear-gradient(#000 55%, transparent 96%) ${place}, linear-gradient(90deg, transparent 1%, #000 17% 83%, transparent 99%) ${place}`, maskComposite: 'intersect' });
        return;
      }

      const out = [];
      const add = (x, y, tone, delay, kind) => {
        const q = Math.random() * 6.283, f = 60 + Math.random() * 260, i = Math.round(clamp(tone * .7 + Math.random() * .3) * top);
        out.push(Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, tone, i, Math.cos(q) * f, Math.sin(q) * f, delay, kind);
      };
      const after = (x, y) => Math.hypot(x - bx, y - by) / this.far + Math.random() * .07;   // the wave reaches near letters first
      const at = (x, y) => {
        const u = (x - x0) / pw, v = (y - y0) / ph;
        return u < 0 || v < 0 || u >= 1 || v >= 1 ? -1 : ((v * photo.h | 0) * photo.w + (u * photo.w | 0)) * 4;
      };
      for (let y = y0; y < y0 + ph; y += ch) for (let x = x0; x < x0 + pw; x += cw) {
        const i = at(x, y); if (i < 0 || photo.d[i + 3] < 110) continue;
        const L = photo.d[i] / 255, u = (x - x0) / pw, v = (y - y0) / ph;
        // shoulders and chest thin out into loose letters; the head and the shirt around the button do not
        if (v > .56 && Math.hypot(x - bx, (y - by) * .8) > pw * .11 && Math.random() > Math.min(Math.min(u, 1 - u) / .15, (1 - v) / .24)) continue;
        const tone = print ? clamp((.74 - L) * 1.9) : clamp((L - .1) * 1.35 + .05);
        if (tone > .04) add(x, y, tone, print ? u * .35 + Math.random() * .3 : after(x, y), 0);
      }
      let small = 0;
      if (!print) {
        const R = tall ? Math.min(w * .44, ph * .34) : h * .31, mx = cx + pw * .1, my = y0 + ph * (tall ? .3 : .37);
        for (let y = -R; y < R; y += ch) for (let x = -R; x < R; x += cw) {
          if (x * x + y * y > R * R) continue;
          const i = at(mx + x, my + y), hidden = i >= 0 && photo.d[i + 3] > 40;
          let k = clamp(.17 + (x * .6 - y * .7) / R * .13 + Math.random() * .04, .04, .32);
          for (const [a, b, c] of CRATERS) if (Math.hypot(x / R - a, y / R - b) < c) k *= .58;
          hidden ? add(mx + x, my + y, k, after(mx + x, my + y), 4) : add(mx + x, my + y, k, Math.random(), 1);
        }
        // letters that lift off the grass where the wave has passed
        for (let x = 0; x < w; x += 5) { const y = h * (.8 + Math.random() * .19); add(x, y, .35 + Math.random() * .5, after(x, y), 3); }
        small = out.length / 8;
        // unseen until a wave lights them: the air around him
        const c = clamp(w / 95, 10, 15);
        for (let y = c / 2; y < h; y += c) for (let x = c / 2; x < w; x += c) {
          const i = at(x, y); if ((i >= 0 && photo.d[i + 3] > 40) || Math.hypot(x - mx, y - my) < R) continue;
          add(x, y, .3 + Math.random() * .5, Math.random(), 2);
        }
        this.c = c;
      }
      const total = out.length / 8, body = atlas(letters, ch * 1.22, '#fff', dpr);
      this.parts?.forEach(([a]) => gl.deleteTexture(a.tex));
      this.parts = [[strip(gl, body), 0, small || total]]; if (small) this.parts.push([strip(gl, atlas(letters, this.c, '#fff', dpr)), small, total - small]);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
      this.attribute('a', 4, 32, 0); this.attribute('b', 4, 32, 16);
      const { u } = this;
      gl.uniform2f(u.res, w, h); gl.uniform1f(u.n, body.n); gl.uniform2f(u.button, bx, by); gl.uniform1f(u.span, ph * .17); gl.uniform2f(u.pace, ...(print ? [1.65, .9] : PACE));
      gl.uniform3fv(u.ink, rgb(print ? INK : BONE)); gl.uniform3fv(u.red, rgb(RED));
      this.dirty = true;
    }
    draw(t, s) {
      const { gl, u, print } = this; if (!this.parts) return;
      const r = this.cv.getBoundingClientRect(), front = print ? 0 : s * PACE[0] * this.far;
      gl.uniform1f(u.t, t); gl.uniform1f(u.s, s); gl.uniform1f(u.front, front); gl.uniform1f(u.calm, print || still ? 0 : 1 - clamp(front / 160));
      gl.uniform2f(u.mouse, pointer.x - r.left, pointer.y - r.top);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const [a, first, count] of this.parts) { gl.bindTexture(gl.TEXTURE_2D, a.tex); gl.uniform1f(u.size, a.px); gl.drawArrays(gl.POINTS, first, count); }
    }
  }

  /* Grass at his feet. The wave bends it, then each blade lets go; its foot fades so it never ends on a line. */
  class Grass {
    constructor(cv) { this.cv = cv; }
    resize() {
      Object.assign(this, fit(this.cv)); this.blades = []; this.dirty = true;
      for (let x = 0; x < this.w; x += 8) this.blades.push({ x: x + Math.random() * 5, h: this.h * (.22 + Math.random() * .7), a: .12 + Math.random() * .34, k: Math.random() * 6 });
    }
    draw(t, s) {
      const { g, w, h } = this; if (!g) return;
      const { button, far, h: stage } = hero, front = s * PACE[0] * far;
      g.globalAlpha = 1; g.clearRect(0, 0, w, h); g.strokeStyle = BONE; g.lineWidth = 1;
      for (const b of this.blades) {
        const d = Math.hypot(b.x - button.x, stage - b.h * .5 - button.y), gone = clamp((front - d) / (far * .26)); if (gone === 1) continue;
        const gust = s ? Math.exp(-(((d - front) / 130) ** 2)) : 0, tall = b.h * (1 - gone * .7) * (1 - gust * .25);
        const lean = Math.sin(t / 1300 + b.x * .012 + b.k * .15) * tall * .22 + Math.sign(b.x - button.x) * gust * tall * 1.1;
        g.globalAlpha = b.a * (1 - gone) * (1 + gust); g.beginPath(); g.moveTo(b.x, h); g.quadraticCurveTo(b.x, h - tall * .6, b.x + lean, h - tall); g.stroke();
      }
    }
  }

  /* The dot at the end opens into rings of letters, the way the MCP panel moves, and the red follows them outward. */
  const FULL = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';
  const RINGS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif
    uniform sampler2D strip; uniform vec2 res; uniform float t, F, cell, n, dpr, end; uniform vec3 ink, red;
    void main() {
      vec2 px = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr, c = floor(px / cell), mid = (c + .5) * cell - res * .5;
      float r = length(mid), wave = sin(r / cell * .55 - t / 420.), ring = max(wave - .3, 0.) / .7;
      float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
      vec2 q = .5 + (fract(px / cell) - .5) * .667;                       // the strip leaves air around each letter
      float m = texture2D(strip, vec2((floor(mod(h * 997. + floor(t / 700. + h * 9.), n)) + q.x) / n, q.y)).a;
      // The front: red letters light up, tiles grow behind them until they touch, then only rings remain.
      float depth = F - 60. - r - (h - .5) * 130. - wave * 44., on = step(20., F);
      float core = max(min(F, 56.), F - 235.), disc = 1. - smoothstep(-.8, .8, length(px - res * .5) - core);
      vec2 e = abs(fract(px / cell) - .5) * 2.; e *= e; e *= e;
      float grow = on * clamp(depth / 120., 0., 1.) * 1.19, tile = step(e.x + e.y, grow * grow * grow * grow - .0001);
      float full = max(tile, disc);
      float outside = m * max(ring * exp(-max(r - F, 0.) / 360.) * smoothstep(4., 60., F) * .8, on * .95 * exp(-max(-depth, 0.) / 45.));
      float inside = m * max(ring * (.08 + .3 * exp(-max(core - r, 0.) / 160.)), .8 * (1. - smoothstep(60., 210., depth)) * step(core, r)) * (1. - end);
      gl_FragColor = vec4(full > .5 ? mix(red, ink, inside) : mix(ink, red, max(outside, full)), 1.);
    }`;
  class Flood {
    constructor(cv) {
      this.cv = cv; onCard(this, FULL, RINGS, ['res', 't', 'F', 'cell', 'n', 'dpr', 'end', 'ink', 'red']);
      if (this.gl) cv.closest('.flood').classList.add('rings');           // otherwise the plain circle in the stylesheet does the job
    }
    resize() {
      const { gl, u } = this; if (!gl) return;
      const { w, h, dpr } = fitCard(this, 1.5), cell = clamp(w / 80, 11, 17); if (!w) return;
      const a = atlas(letters, cell, '#fff', dpr); if (this.tex) gl.deleteTexture(this.tex); this.tex = strip(gl, a).tex;
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); this.attribute('p', 2, 0, 0);
      gl.uniform2f(u.res, w, h); gl.uniform1f(u.cell, cell); gl.uniform1f(u.n, a.n); gl.uniform1f(u.dpr, dpr);
      gl.uniform3fv(u.ink, rgb(INK)); gl.uniform3fv(u.red, rgb(RED));
      this.reach = Math.hypot(w, h) / 2 + 300; this.dirty = true;
    }
    draw(t, p) {
      const { gl, u } = this; if (!gl || !this.reach) return;
      gl.uniform1f(u.t, t); gl.uniform1f(u.end, clamp((p - .7) / .25));
      const F = p > 0 ? 7 + Math.pow(clamp(p * 1.4), 1.8) * this.reach : 0;
      const words = this.cv.nextElementSibling.style;                      // they show only where enough red is behind them
      words.setProperty('--r', Math.max(0, F - 190) + 'px'); words.setProperty('--words', clamp((F - 230) / 120));
      gl.uniform1f(u.F, F);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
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
    dot: (w) => 7 * (1 + w / 34),   // radius of the red dot on a stroke this wide
    loose: () => (still ? 0 : H * .3),   // how far the page scrolls before the button leaves the shirt
    resize() {
      Object.assign(this, fit(this.cv)); this.drawn = '';
      const top = scrollY, k = clamp(W / 1440, .42, 1.25), phone = W < 760;
      const pad = parseFloat(getComputedStyle($('.about')).paddingLeft), lane = pad * .46;   // phones: the line runs inside the page margin
      const kn = [];
      $$('.knot').forEach((e) => {
        if (e.dataset.only && (e.dataset.only === 'phone') !== phone) return;
        const r = e.getBoundingClientRect(), fat = +e.dataset.w > 10;
        const q = { x: r.left, y: r.top + top, w: fat ? e.dataset.w * k : +e.dataset.w };
        if (e.dataset.on === 'button') { kn.push({ x: hero.button.x, y: pieces.hero.y + hero.button.y + this.loose(), w: phone ? 2.5 : 2 }); return; }
        if (e.dataset.on) {
          const t = $(e.dataset.on, e.parentElement).getBoundingClientRect(), name = e.dataset.on === '.name';
          q.y = t.top + top + (!name ? e.dataset.dy * k : phone ? (+e.dataset.dy ? 6 : -54) : t.height * (+e.dataset.dy || 55) / 100);   // on phones the line crosses above a name, never over it
        }
        if (phone) {
          q.w = !fat ? 2.5 : kn.length && kn[kn.length - 1].w < 3 ? 9 : 20;   // thread first, then brush
          const side = q.x > W * .86 ? 1 : q.x < W * .14 ? -1 : 0;
          if (side) { q.x = side > 0 ? W - lane : lane; q.w = Math.min(q.w, pad * .42); }
        }
        kn.push(q);
      });
      this.pts = [];
      // stroke and dot stay on screen as a whole: near an edge the path eases in and follows it
      const inside = (x, w) => {
        const m = Math.max(w / 2, this.dot(w)) + 3, r = phone ? 8 : 26, ease = (d) => (d < m + r ? m + r * Math.exp((d - m - r) / r) : d);
        return x < W / 2 ? ease(x) : W - ease(W - x);
      };
      let far = -1e9;
      for (let i = 0; i < kn.length - 1; i++) {
        const a = kn[i - 1] || kn[i], b = kn[i], c = kn[i + 1], d = kn[i + 2] || c;
        // enough steps that a quickly widening stroke keeps a smooth edge
        const n = Math.max(8, Math.hypot(c.x - b.x, c.y - b.y) / 7 | 0, Math.abs(c.w - b.w) * 2 | 0);
        for (let j = 0; j < n; j++) {
          const t = j / n, t2 = t * t, t3 = t2 * t;
          const f = (p) => .5 * (2 * b[p] + (c[p] - a[p]) * t + (2 * a[p] - 5 * b[p] + 4 * c[p] - d[p]) * t2 + (3 * b[p] - a[p] - 3 * c[p] + d[p]) * t3);
          const y = f('y'), w = lerp(b.w, c.w, t * t * (3 - 2 * t)); far = Math.max(far, y);
          this.pts.push({ x: inside(f('x') + (phone && w < 10 ? Math.sin(y / 60) * 3.5 : 0), w), y, far, w });
        }
      }
      this.head = Math.min(this.head, this.pts.length - 1);
    },
    draw() {
      const { g, pts } = this; if (!pts.length) return;
      const reach = (y) => { let lo = 0, hi = pts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; pts[m].far <= y ? lo = m : hi = m - 1; } return lo; };
      if (still) this.head = pts.length - 1;
      else {
        this.head += (reach(Y + H * .62) - this.head) * .13;
        this.head = clamp(this.head, reach(Y + H * .14), reach(Y + H * .88));   // a fast flick must not leave the dot behind
      }
      const n = Math.round(this.head), flood = pieces.floodP;
      this.move(n, flood);
      const state = `${n} ${Y} ${flood > .01}`; if (state === this.drawn) return; this.drawn = state;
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
      this.cv.style.opacity = flood > .01 ? 0 : 1;
    },
    // The dot is a shirt button first. It swells as the page starts to move, comes loose, then leads the thread.
    move(n, flood) {
      const { spark, pts } = this, { button } = hero, g = still ? 0 : clamp((Y - pieces.hero.y) / this.loose()), home = still || (g < 1 && n < 3);
      const at = home ? { x: button.x, y: button.y + pieces.hero.y + g * this.loose() } : pts[n];
      const now = performance.now(), swell = Math.sin(g * Math.PI), size = home ? lerp(button.size / 14, 1, g * g) * (1 + swell * (1.1 + .1 * Math.sin(now / 110))) : this.dot(at.w) / 7;
      if (home && this.away) this.glide = now + 400;
      this.away = !home; spark.classList.toggle('back', now < (this.glide || 0));   // glide home, do not jump
      spark.style.opacity = flood > .01 ? 0 : 1;
      spark.style.transform = `translate(${at.x}px,${at.y - Y}px) scale(${size})`;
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
      this.screen = Math.min(H, $('.flood-stage').offsetHeight);   // smaller than H only in a search engine's very tall window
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
      this.floodP = still ? +(Y + H * .5 > this.flood.y) : clamp((Y - this.flood.y) / (this.flood.h - this.screen));
      const r = still ? 100 : Math.pow(clamp(this.floodP * 1.5), 1.7) * 100;
      if (r !== this.r) { this.r = r; this.flood.el.style.setProperty('--r', r + '%'); }   // plain circle, used when there is no graphics card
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
  const hero = new Portrait($('#portrait'), false), end = new Portrait($('#portrait-end'), true), grass = new Grass($('#grass')), flood = new Flood($('#rings'));
  const scenes = [hero, grass, flood, end, ...$$('.cells').map((c) => new Cells(c))];
  const near = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < H; };
  const measure = () => {
    W = document.documentElement.clientWidth; H = innerHeight; Y = scrollY;
    pieces.measure(); ribbon.resize();
  };
  const resize = () => { measure(); scenes.forEach((x) => x.resize()); ribbon.resize(); dots.draw(); };   // the thread needs to know where the button is
  let odd = false, turn = 0;
  const frame = (t) => {
    const moved = Y !== scrollY;
    if (Math.abs(scrollY - turn) > 24) { document.body.classList.toggle('away', scrollY > turn && scrollY > H * .7); turn = scrollY; }
    Y = scrollY; odd = !odd;
    pieces.draw(); ribbon.draw();
    if (moved || odd) for (const x of scenes) {   // idle scenes run at half rate
      if (!near(x.cv) || (still && !x.dirty)) continue;
      x.dirty = false;
      const wave = clamp((Y - pieces.screen * .03) / (pieces.hero.h - pieces.screen * 1.07));
      x.draw(still ? 0 : t, x === flood ? (still ? 1 : pieces.floodP) : still ? 0 : x === hero || x === grass ? wave : x === end ? clamp(1 - (Y + H - pieces.end.y) / (H * .95)) : 0);
    }
    requestAnimationFrame(frame);
  };
  let timer, lastW = 0;
  const settle = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // phone address bars change only the height; do not rebuild the portrait for that
      if (innerWidth !== lastW || Math.abs(innerHeight - H) > 160) { lastW = innerWidth; resize(); } else measure();
    }, 80);
  };
  new ResizeObserver(settle).observe(document.body);
  addEventListener('resize', settle);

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
