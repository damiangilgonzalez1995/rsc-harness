// The agent "kernel": an ASCII neural core (the model). A sphere of neurons turning in 3D, each one
// wired to its neighbours by synapses; neurons breathe and fire, signals run along the synapses,
// ripples of activity spread where a packet lands, and a ring with a comet orbits the whole thing.
// It is wired to six pieces of the harness, shown as HTML chips laid over the <pre>, each with
// its own micro-animation while the agent consults it.
// You ask → the agent consults its pieces → a PR comes out.

const W = 48;
const H = 26;
const T = 9.6; // seconds per loop
const CX = 24, CY = 12; // the core's centre (cells)
const LH = 1.06; // line height, in ems (matches .kernel pre)
const ASPECT = LH / 0.6; // cell height / cell width
const R = 9.4; // the sphere's radius, in columns
const RY = R / ASPECT; // …and in rows

// classes: 0 blank, 1 dim, 2 label, 3 accent, 4 hot, 5 muted, 6 deep cyan, 7 faint cyan, 8 violet
const CLASS = ["", "kd", "kl", "ka", "kh", "km", "kc", "kn", "kv"];

const ICONS = {
  memoria: '<path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Zm0 0v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  wiki: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5v-13ZM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5v-13ZM7 8h2M7 11h2M15 8h2M15 11h2"/>',
  reglas: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6L12 3Zm-3 9 2 2 4-4"/>',
  skills: '<path d="m12 3 2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2L12 3Z"/>',
  hooks: '<path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z"/>',
  metodo: '<path d="M6 4v4m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 4v8m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm12-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 0c0 4-6 4-12 6"/>',
  tu: '<path d="M4 17 10 11 4 5M12 19h8"/>',
  pr: '<path d="M7 4v10m0 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm10 1V9a3 3 0 0 0-3-3h-4m0 0 2.5-2.5M10 6l2.5 2.5M17 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"/>',
};

// The skill names, guards and pages come from README.md.
const SKILLS = ["grill-with-docs", "to-spec", "to-tickets", "implement", "code-review", "pr"];
const GUARDS = ["gate", "danger-guard", "ship-guard"];
const PAGES = ["index.md", "decisiones", "stack"];
const ASKS = [
  { ask: "login con Google", branch: "feat/login", skill: "to-spec" },
  { ask: "exportar a CSV", branch: "feat/csv", skill: "implement" },
  { ask: "panel de admin", branch: "feat/admin", skill: "to-tickets" },
  { ask: "pagos con Stripe", branch: "feat/pagos", skill: "grill-with-docs" },
];

const MODULES = [
  { key: "memoria", label: "memoria", x: 8, y: 3 },
  { key: "wiki", label: "wiki", x: 40, y: 3 },
  { key: "reglas", label: "reglas", x: 42, y: 12 },
  { key: "skills", label: "skills", x: 6, y: 12 },
  { key: "metodo", label: "método", x: 40, y: 21 },
  { key: "hooks", label: "hooks", x: 8, y: 21 },
];
const YOU = { x: CX, y: 1 };
const PR = { x: CX, y: 24 };
const LABEL_ROW = 19;

// timeline (seconds into the loop)
const IN_AT = [0.5, 1.3];
const modStart = (i) => 1.45 + i * 0.72;
const LIT = [0.45, 1.45]; // relative to a module's start
const OUT_AT = [7.1, 7.8];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const within = (t, a, b) => t >= a && t < b;
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const hash = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
const onSphere = (x, y) => ((x - CX) / R) ** 2 + ((y - CY) / RY) ** 2 < 1;

/** Cells on a straight line, without repeats. */
function line(x1, y1, x2, y2) {
  const n = Math.ceil(Math.hypot(x2 - x1, (y2 - y1) * 2) * 4) + 1;
  const out = [], seen = new Set();
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x1 + ((x2 - x1) * i) / n), y = Math.round(y1 + ((y2 - y1) * i) / n);
    const k = x + "," + y;
    if (!seen.has(k)) { seen.add(k); out.push([x, y]); }
  }
  return out;
}

/** Chip → the sphere's edge, as a dotted wire. */
function path(chip, chipRx, chipRy) {
  const out = [];
  for (const [x, y] of line(chip.x, chip.y, CX, CY)) {
    if (((x - chip.x) / chipRx) ** 2 + ((y - chip.y) / chipRy) ** 2 < 1) continue;
    out.push([x, y]);
    if (onSphere(x, y)) break;
  }
  return out; // chip → sphere
}
for (const m of MODULES) m.cells = path(m, 6.4, 1.4);
const IN = path(YOU, 5, 1.2);
const OUT = path(PR, 5, 1.2).reverse(); // sphere → PR

// Neurons spread evenly over the sphere (a Fibonacci lattice, nudged), and their synapses: each
// neuron to its nearest neighbours.
const NEURONS = Array.from({ length: 24 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 24, r = Math.sqrt(1 - y * y), a = i * 2.39996 + hash(i, 3, 3) * 0.5;
  return { p: [Math.cos(a) * r, y, Math.sin(a) * r], ph: hash(i, 1, 7) * 6.3 };
});
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const SYNAPSES = [];
NEURONS.forEach((nr, i) => {
  NEURONS.map((m, j) => [j, dot(nr.p, m.p)]).filter(([j]) => j !== i).sort((a, b) => b[1] - a[1]).slice(0, 2)
    .forEach(([j]) => { if (!SYNAPSES.some(([a, b]) => (a === j && b === i) || (a === i && b === j))) SYNAPSES.push([i, j]); });
});
const DUST = Array.from({ length: 26 }, (_, i) => ({ a: hash(i, 1, 2) * Math.PI * 2, r: hash(i, 3, 4), w: 0.35 + hash(i, 5, 6) * 0.5, g: "·˙∙·"[i % 4] }));

export function mountKernel(pre) {
  const stage = pre.parentElement; // .kernel-stage, position: relative
  const ch = new Array(W * H);
  const cl = new Uint8Array(W * H);
  const put = (x, y, c, k) => { if (x >= 0 && y >= 0 && x < W && y < H) { ch[y * W + x] = c; cl[y * W + x] = k; } };
  const empty = (x, y) => x >= 0 && y >= 0 && x < W && y < H && cl[y * W + x] === 0;
  const text = (x, y, s, k) => [...s].forEach((c, i) => put(x + i, y, c, k));

  /** A packet with a short comet tail. Drawn last, over everything. */
  let packets = [];
  const packet = (cells, p) => packets.push([cells, p]);
  const drawPacket = (cells, p) => {
    const n = cells.length; if (!n) return;
    const i = Math.round(clamp01(p) * (n - 1));
    for (let j = 3; j >= 1; j--) { const c = cells[i - j]; if (c) put(c[0], c[1], j === 1 ? "•" : "·", j === 3 ? 6 : 3); }
    put(cells[i][0], cells[i][1], "●", 4);
  };

  // the chips
  const chips = [];
  const chip = (key, label, cls = "") => {
    const el = document.createElement("div");
    el.className = "kchip " + cls;
    el.dataset.k = key;
    el.style.setProperty("--d", `${-chips.length * 0.83}s`);
    el.innerHTML = `<span class="ki">${svg(key)}</span><span class="kt"><b>${label}</b><small></small></span><i class="kbar"></i>`;
    stage.appendChild(el);
    const c = { el, note: el.querySelector("small"), html: null, state: "", p: -1 };
    chips.push(c);
    return c;
  };
  const show = (c, html, state, p = 0) => {
    if (c.html !== html) { c.note.innerHTML = html; c.html = html; }
    if (c.state !== state) { c.el.classList.toggle("on", state === "on"); c.el.classList.toggle("done", state === "done"); c.state = state; }
    const q = Math.round(p * 50) / 50;
    if (c.p !== q) { c.el.style.setProperty("--p", q); c.p = q; }
  };
  for (const m of MODULES) m.chip = chip(m.key, m.label);
  const you = chip("tu", "tú pides", "kyou");
  const pr = chip("pr", "PR", "kpr");
  const place = (el, x, y) => { el.style.left = `calc(${x + 0.5} * var(--cw))`; el.style.top = `calc(${y + 0.5} * var(--lh))`; };
  MODULES.forEach((m) => place(m.chip.el, m.x, m.y));
  place(you.el, YOU.x, YOU.y);
  place(pr.el, PR.x, PR.y);

  const cur = '<i class="kcur"></i>';
  const waiting = (now) => "en espera" + "...".slice(0, Math.floor(now * 2.4) % 4);
  /** What each chip shows while the agent is consulting it (p: 0 → 1). */
  const live = {
    memoria: (p, a) => { const s = "rama " + a.branch; return s.slice(0, Math.ceil(clamp01(p / 0.7) * s.length)) + cur; },
    wiki: (p) => `<span class="kflip">wiki/${PAGES[Math.min(2, Math.floor(p * 3))]}</span>`,
    reglas: (p) => { const s = "CLAUDE.md", i = Math.floor(p * 14) % s.length; return `lee ${s.slice(0, i)}<em class="kscan">${s[i]}</em>${s.slice(i + 1)}`; },
    skills: (p, a, n) => {
      const k = Math.floor((1 - (1 - clamp01(p / 0.7)) ** 2) * 10);
      const name = k >= 10 ? a.skill : SKILLS[(k + n) % SKILLS.length];
      return `<span class="kslot${k >= 10 ? " kset" : ""}">/${name}</span>`;
    },
    metodo: (p, a, n, now) => p < 0.38 ? '<em class="kbad">✗</em> test rojo'
      : p < 0.7 ? `código <em>${"|/-\\"[Math.floor(now * 12) % 4]}</em>`
      : '<em class="kgood">✓</em> test verde',
    hooks: (p) => { const i = Math.min(2, Math.floor(p * 3)), q = (p * 3) % 1; return `<span class="kflip">${GUARDS[i]}</span> ${q > 0.4 ? '<em class="kgood kblink">✓</em>' : "·"}`; },
  };
  const finished = {
    memoria: () => "✓ anotado", wiki: () => "✓ al día", reglas: () => "✓ aplicadas",
    skills: (a) => "✓ /" + a.skill, metodo: () => "✓ test verde", hooks: () => "✓ sin avisos",
  };

  let lastNow = 0, energy = 0.3, tc = 0; // tc: a clock that runs faster while the agent thinks
  function frame(now) {
    ch.fill(" ");
    cl.fill(0);
    const dt = Math.min(0.1, Math.max(0, now - lastNow));
    lastNow = now;
    const t = now % T;
    const n = Math.floor(now / T);
    const a = ASKS[n % ASKS.length];

    // ── timeline: chips, packets, where activity lands ──
    let status = "escuchando";
    let busy = 0.3;
    const hits = []; // [x, y, seconds since the packet landed]
    const land = (at, cell) => { if (t >= at && t < at + 1.6 && cell) hits.push([cell[0], cell[1], t - at]); };

    if (within(t, ...IN_AT)) { packet(IN, (t - IN_AT[0]) / (IN_AT[1] - IN_AT[0])); busy = 0.6; }
    land(IN_AT[1], IN[IN.length - 1]);
    if (t < 0.1) show(you, cur, "on");
    else if (t < 1.3) show(you, a.ask.slice(0, Math.ceil(clamp01((t - 0.1) / 0.6) * a.ask.length)) + cur, "on", clamp01(t / 1.3));
    else show(you, a.ask, "");

    MODULES.forEach((m, i) => {
      const s = modStart(i), edge = m.cells[m.cells.length - 1];
      land(s, edge); // the core reaches out…
      if (within(t, s, s + 0.5)) packet(m.cells, 1 - (t - s) / 0.5);
      if (within(t, s + 1.0, s + 1.5)) packet(m.cells, (t - s - 1.0) / 0.5);
      land(s + 1.5, edge); // …and the answer lands
      if (within(t, s, s + 1.5)) { status = "→ " + m.label; busy = 1; }
      const p = (t - s - LIT[0]) / (LIT[1] - LIT[0]);
      if (p >= 0 && p < 1) show(m.chip, live[m.key](p, a, n, now), "on", p);
      else if (p >= 1 && t < T - 0.4) show(m.chip, finished[m.key](a), "done", 1);
      else show(m.chip, waiting(now + i * 0.3), "");
    });
    const last = modStart(MODULES.length - 1) + 1.5;
    if (within(t, last, OUT_AT[1])) { status = "escribe el código"; busy = 0.9; }
    land(last + 0.1, [CX, CY]);
    land(OUT_AT[0], OUT[0]);
    if (within(t, ...OUT_AT)) packet(OUT, (t - OUT_AT[0]) / (OUT_AT[1] - OUT_AT[0]));
    const done = t >= OUT_AT[1];
    if (done) { status = "listo ✓"; busy = 0.35; }
    show(pr, done ? `#${42 + (n % 7)} · verde <em class="kgood">✓</em>` : within(t, OUT_AT[0], OUT_AT[1]) ? "abriendo…" : "esperando" + "...".slice(0, Math.floor(now * 2.4) % 4),
      done ? "on" : "", done ? 1 : 0);

    energy += (busy - energy) * Math.min(1, dt * 3);
    tc += dt * (0.5 + energy * 1.5);
    const ripple = (x, y) => {
      let r = 0;
      for (const [hx, hy, age] of hits) {
        const dist = Math.hypot(x - hx, (y - hy) * ASPECT);
        r = Math.max(r, Math.exp(-(((dist - age * 16) / 2.6) ** 2)) * Math.exp(-age * 1.6));
      }
      return r;
    };

    // ── background: dust spiralling in, the back of the orbit, the wires ──
    for (const d of DUST) {
      const r = 1.25 - ((d.r + tc * 0.06) % 1);
      const ang = d.a + (tc * d.w) / Math.max(0.35, r);
      const x = Math.round(CX + Math.cos(ang) * r * 13.5), y = Math.round(CY + Math.sin(ang) * r * 7);
      if (r > 0.5) put(x, y, d.g, r > 0.95 ? 1 : r > 0.75 ? 7 : 8);
    }
    const orbit = (ang) => [Math.round(CX + 13.6 * Math.cos(ang)), Math.round(CY + 2.5 * Math.sin(ang) - 1.9 * Math.cos(ang))];
    const head = tc * 1.6;
    const lagOf = (ang) => (((head - ang) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    for (let ang = 0; ang < Math.PI * 2; ang += 0.03) {
      if (Math.sin(ang) > 0) continue;
      const [x, y] = orbit(ang);
      put(x, y, lagOf(ang) < 0.9 ? "∙" : "·", lagOf(ang) < 0.9 ? 8 : 7);
    }
    const march = Math.floor(now * 7);
    const wire = (cells, dir = 1) => cells.forEach(([x, y], i) => put(x, y, "·", ((dir > 0 ? i : cells.length - i) - march) % 4 === 0 ? 6 : 1));
    MODULES.forEach((m) => wire(m.cells));
    wire(IN);
    wire(OUT, -1);

    // ── the core: a sphere of neurons, tilted and turning ──
    const spin = tc * 0.45, tilt = 0.38 + 0.1 * Math.sin(now * 0.4);
    const cs = Math.cos(spin), ss = Math.sin(spin), ct = Math.cos(tilt), st = Math.sin(tilt);
    // world → screen
    const toScreen = ([x, y, z]) => { const x1 = x * cs + z * ss, z1 = -x * ss + z * cs; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };
    const proj = NEURONS.map((nr) => toScreen(nr.p));
    const beat = Math.pow(0.5 + 0.5 * Math.sin(tc * 3.4), 8);
    const think = Math.floor(tc * 9);
    const at = ([u, v]) => [Math.round(CX + u * R), Math.round(CY + v * RY)];

    // synapses as dotted arcs over the sphere: faint behind, brighter in front, a signal riding some
    const arcs = SYNAPSES.map(([i, j], e) => {
      const A = NEURONS[i].p, B = NEURONS[j].p, pts = [];
      for (let k = 1; k < 20; k++) {
        const s = k / 20, m = [A[0] + (B[0] - A[0]) * s, A[1] + (B[1] - A[1]) * s, A[2] + (B[2] - A[2]) * s];
        const l = Math.hypot(...m), q = toScreen([m[0] / l, m[1] / l, m[2] / l]);
        pts.push([...at(q), q[2], s]);
      }
      return { pts, e };
    });
    for (const { pts } of arcs) for (const [x, y, z] of pts) if (z <= 0 && empty(x, y)) put(x, y, "·", 1);
    proj.forEach((q) => { if (q[2] <= 0) { const [x, y] = at(q); if (empty(x, y)) put(x, y, "∘", 1); } });

    // the body: a rim of light and a glowing nucleus that beats
    const out = (x, y) => !onSphere(x, y);
    for (let y = CY - 6; y <= CY + 6; y++) for (let x = CX - 10; x <= CX + 10; x++) {
      if (!onSphere(x, y)) continue;
      const u = (x - CX) / R, v = (y - CY) / RY, d2 = u * u + v * v;
      const r = ripple(x, y);
      const l = out(x - 1, y), rt = out(x + 1, y), up = out(x, y - 1), dn = out(x, y + 1);
      if (l || rt || up || dn) { // the outline: lit from the top left, a ripple runs round it
        const lit = clamp01(0.5 - 0.6 * u - 0.6 * v);
        put(x, y, r > 0.4 ? "•" : lit > 0.6 ? "•" : lit > 0.3 ? "∙" : "·", r > 0.4 ? 4 : lit > 0.6 ? 3 : lit > 0.3 ? 6 : 7);
        continue;
      }
      const glow = Math.exp(-d2 / (0.035 + 0.03 * beat + 0.03 * energy)) + r * 0.7;
      if (glow > 0.14) put(x, y, glow > 0.62 ? "•" : glow > 0.36 ? "∙" : "·", glow > 0.62 ? 4 : glow > 0.36 ? 3 : 6);
    }
    const flash = beat + Math.max(0, ...hits.map(([, , age]) => Math.exp(-age * 4))) * 0.7;
    put(CX, CY, flash > 0.45 ? "●" : "◉", 4);

    // front arcs, with signals running along them
    for (const { pts, e } of arcs) {
      const sig = (tc * (0.5 + hash(e, 2, 9)) + hash(e, 5, 1)) % 1.6; // > 1: resting
      pts.forEach(([x, y, z, s]) => {
        if (z <= 0) return;
        const hot = Math.abs(s - sig) < 0.07 && e % 3 < 1 + energy * 2, warm = sig - s > 0 && sig - s < 0.22 && e % 3 < 1 + energy * 2;
        const r = ripple(x, y);
        if (hot || r > 0.55) put(x, y, "•", 4);
        else if (warm || r > 0.3) put(x, y, "∙", 3);
        else if (empty(x, y) || cl[y * W + x] === 7 || cl[y * W + x] === 1) put(x, y, z > 0.5 ? "∙" : "·", z > 0.45 ? 6 : 7);
      });
    }
    // the neurons on the front face: breathing, firing when a ripple or a signal passes
    proj.forEach(([u, v, z], i) => {
      if (z <= 0) return;
      const [x, y] = at([u, v]);
      const fire = Math.max(ripple(x, y) * 1.5, 0.35 + 0.3 * Math.sin(tc * 2.3 + NEURONS[i].ph), hash(i, think, 2) < 0.05 * energy ? 1 : 0);
      const near = z > 0.4;
      put(x, y, fire > 0.8 ? "●" : near && fire > 0.45 ? "◉" : "○", fire > 0.8 ? 4 : near ? 3 : 6);
    });

    // the front of the orbit, over the core, with its comet
    for (let ang = 0; ang < Math.PI * 2; ang += 0.03) {
      if (Math.sin(ang) <= 0) continue;
      const [x, y] = orbit(ang), lag = lagOf(ang);
      if (lag < 0.06) put(x, y, "●", 4);
      else if (lag < 0.9) put(x, y, lag < 0.35 ? "•" : "∙", lag < 0.35 ? 3 : 8);
      else if (!onSphere(x, y) && (empty(x, y) || cl[y * W + x] === 1)) put(x, y, "·", 6);
      else if (onSphere(x, y) && lag > 0.9) put(x, y, "·", 8);
    }

    for (const [cells, p] of packets) drawPacket(cells, p);
    packets = [];

    // the label, split around the wire to the PR
    for (let x = CX - 15; x < W; x++) if (x !== CX) put(x, LABEL_ROW, " ", 0);
    text(CX - 2 - 11, LABEL_ROW, "◆ agente IA", 4);
    text(CX + 3, LABEL_ROW, status, busy > 0.5 ? 3 : 5);

    // to HTML, one span per run of the same class
    let html = "";
    for (let y = 0; y < H; y++) {
      let run = "", k = cl[y * W];
      const flush = () => { if (run) html += k ? `<span class="${CLASS[k]}">${run}</span>` : run; run = ""; };
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (cl[i] !== k) { flush(); k = cl[i]; }
        run += ch[i];
      }
      flush();
      if (y < H - 1) html += "\n";
    }
    pre.innerHTML = html;
  }

  // Fit the font so W columns fill the width; expose cell size to CSS for the chips.
  const fit = () => {
    const probe = document.createElement("span");
    probe.textContent = "·".repeat(40);
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre;font-size:100px";
    pre.appendChild(probe);
    const unit = probe.getBoundingClientRect().width / 40 / 100;
    probe.remove();
    if (!(unit > 0)) return;
    const size = Math.min(17, pre.clientWidth / (W * unit)) - 0.04;
    pre.style.fontSize = `${size}px`;
    stage.style.setProperty("--cw", `${size * unit}px`);
    stage.style.setProperty("--lh", `${size * LH}px`);
    stage.style.setProperty("--g", `${size}px`);
  };
  fit();
  new ResizeObserver(fit).observe(stage);

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (still.matches) { lastNow = 8.6; frame(8.6); return; }

  let raf = 0, last = 0;
  const tick = (ms) => {
    if (ms - last > 33) { frame(ms / 1000); last = ms; }
    raf = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(raf);
    if (e.isIntersecting) raf = requestAnimationFrame(tick);
  }).observe(stage);
  frame(0);
}
