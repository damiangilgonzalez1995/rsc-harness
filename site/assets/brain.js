// Memory: the project's wiki (docs/wiki/) as a system of orbits, fed by a chat.
// index.md is the core in the middle, a light that breathes. Each folder is a thin orbit, tilted in 3D
// at its own angle and radius, in its own colour; its pages are beads of light running along it.
// Session 1 asks the agent to remember things: a spark flies from the chat, the orbit lights up and a
// new bead is born on it. Session 2 starts dark: the orbits wake one by one from the core, and a gold
// arc runs from index.md to each page the agent reads back.
// Drawn on a <canvas> (antialiased, at the screen's pixel ratio); same family as the hero's kernel.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = (ms) => pause(reduce ? 0 : ms);
const TAU = Math.PI * 2;
const ease = (k, dt, tau) => k * (1 - Math.exp(-dt / tau));
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeBack = (t) => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const D = 4.6; // camera distance, in model units (the outer orbit's radius is 1)
const N = 192; // points per orbit
const LIT = 5200; // how long a page that was read stays gold
const RAY = 460; // how long the gold arc takes to reach its page
const BORN = 2600; // how long a new page keeps its burst
const GOLD = [255, 214, 120];
const MONO = '"Geist Mono", ui-monospace, "SF Mono", Menlo, monospace';

// One orbit per folder: radius, tilt (inc) and the direction it tilts towards (node), both in radians.
// lab: where its name sits, as a direction on screen (degrees, 0 = right, 90 = down).
const FOLDERS = [
  { name: "decisiones", hex: "#28e1ff", r: 0.4, inc: 0.52, node: 0.35, lab: 96, pages: ["log.md", "gaps.md", "no-tocar.md", "convenciones.md", "ramas.md", "revisiones.md"] },
  { name: "stack", hex: "#7fd4ff", r: 0.5, inc: -0.36, node: 1.45, lab: -64, pages: ["nextjs.md", "deploy.md", "redis.md", "tests.md", "ci.md"] },
  { name: "specs", hex: "#9d8cff", r: 0.6, inc: 0.24, node: 2.5, lab: 62, pages: ["login.md", "pagos.md", "admin.md", "busqueda.md", "avisos.md"] },
  { name: "adr", hex: "#c6a8ff", r: 0.7, inc: -0.48, node: 0.85, lab: -116, pages: ["0001-sesiones.md", "0002-colas.md", "0003-cache.md", "0004-auth.md"] },
  { name: "glosario", hex: "#5ef2c6", r: 0.8, inc: 0.4, node: 2.05, lab: 122, pages: ["terminos.md", "roles.md", "estados.md", "metricas.md"] },
  { name: "producto", hex: "#dfe6f2", r: 0.9, inc: -0.2, node: 2.9, lab: -50, pages: ["precios.md", "usuarios.md", "roadmap.md", "onboarding.md", "planes.md"] },
  { name: "raw", hex: "#5e687c", r: 1, inc: 0.13, node: 1.7, lab: 78, pages: ["reunion-10-09.md", "entrevista-ana.md", "notas-llamada.md", "daily-10-11.md", "errores-api.md", "contrato.md"] },
];
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;

/** A soft round glow of one colour, drawn once and stamped with drawImage. */
function sprite(c, size = 96) {
  const s = document.createElement("canvas"); s.width = s.height = size;
  const g = s.getContext("2d"), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, css(mix(c, [255, 255, 255], 0.55), 1));
  gr.addColorStop(0.12, css(c, 0.75));
  gr.addColorStop(0.35, css(c, 0.2));
  gr.addColorStop(0.65, css(c, 0.05));
  gr.addColorStop(1, css(c, 0));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return s;
}
/** The core's halo: white heat, cyan, then a violet haze. */
function haloSprite(hot) {
  const s = document.createElement("canvas"), size = 256; s.width = s.height = size;
  const g = s.getContext("2d"), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
  const a = hot ? GOLD : [40, 225, 255], b = hot ? [255, 170, 90] : [157, 140, 255];
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.07, css(mix(a, [255, 255, 255], 0.5), 0.95));
  gr.addColorStop(0.18, css(a, 0.5));
  gr.addColorStop(0.38, css(b, 0.16));
  gr.addColorStop(0.7, css(b, 0.04));
  gr.addColorStop(1, css(b, 0));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return s;
}

export function mountBrain(root) {
  const cv = root.querySelector(".brain-cv");
  const ctx = cv.getContext("2d");
  const $ = (s) => root.querySelector(s);
  const feed = $(".brain-feed"), tip = $(".brain-tip"), pagesEl = $(".b-pages"), dirsEl = $(".b-dirs");
  const WHITE = sprite([255, 255, 255]), GOLDS = sprite(GOLD), HALO = haloSprite(false), HALO_HOT = haloSprite(true);

  // ── the wiki: orbits and their beads ──
  const orbits = FOLDERS.map((f, i) => {
    const ci = Math.cos(f.inc), si = Math.sin(f.inc), cn = Math.cos(f.node), sn = Math.sin(f.node);
    const rgb = rgbOf(f.hex);
    return {
      ...f, i, rgb, spr: sprite(rgb), text: mix(rgb, [255, 255, 255], f.name === "raw" ? 0.4 : 0.18),
      U: [cn, 0, -sn], V: [ci * sn, si, ci * cn], // the orbit's plane, in model space
      u: [0, 0, 0], v: [0, 0, 0], // …and in camera space, every frame
      w: 0.11 * Math.pow(f.r, -1.5), // angular speed, rad per second: inner orbits run faster
      beads: [], base: f.pages.length, on: reduce ? 1 : 0, onT: reduce ? 1 : 0, lit: reduce, igniteAt: Infinity, flash: -1e9, gold: -1e9,
      sx: new Float32Array(N), sy: new Float32Array(N), sz: new Float32Array(N), labK: 0,
    };
  });
  const beads = [];
  const bead = (o, label, ph, learned = false) => {
    const b = { o, label, ph, learned, born: 0, read: 0, tag: 0, x: 0, y: 0, z: 0, q: 0, a: 0 };
    o.beads.push(b); beads.push(b);
    return b;
  };
  orbits.forEach((o) => o.pages.forEach((p, k) => bead(o, `${o.name}/${p}`, (k / o.pages.length) * TAU + (hash(o.i, k) - 0.5) * 0.7)));
  const find = (label) => beads.find((b) => b.label === label);
  const orbitOf = (name) => orbits.find((o) => o.name === name);
  const pending = new Map(); // pages the chat is about to save: where on their orbit they will be born

  // far dust, fixed to the panel, drifting a little against the turn
  const dust = Array.from({ length: 46 }, (_, i) => ({ u: hash(i, 1), v: hash(i, 2), d: 0.25 + hash(i, 3) * 0.75, ph: hash(i, 4) * TAU }));

  // ── camera ──
  let W = 0, H = 0, dpr = 1, S = 200, CX = 0, CY = 0, rc = 18, scale = 1;
  let ry = 0.55, rx = 0.5, baseRx = 0.5;
  const AUTO = reduce ? 0 : 0.00011; // rad per ms: a full turn in ~57 s
  let vel = AUTO, drag = null, focus = null, mx = -1, my = -1;
  let clock = 0, spd = 1, spdT = 1, core = reduce ? 1 : 0, coreT = 1, coreFlare = -1e9, coreHot = -1e9, shell = -1e9;
  let dim = 0, dimT = 0, holdUntil = 0, started = false;
  let blocks = []; // HUD rectangles labels keep out of
  const rays = [];
  const C = [0, 0, 0];
  let c1 = 1, s1 = 0, c2 = 1, s2 = 0;
  const setRot = (ry_, rx_) => { c1 = Math.cos(ry_); s1 = Math.sin(ry_); c2 = Math.cos(rx_); s2 = Math.sin(rx_); };
  const toCam = (v, out) => {
    const x1 = v[0] * c1 - v[2] * s1, z1 = v[0] * s1 + v[2] * c1;
    out[0] = x1; out[1] = v[1] * c2 - z1 * s2; out[2] = v[1] * s2 + z1 * c2;
    return out;
  };
  const camOrbits = () => { for (const o of orbits) { toCam(o.U, o.u); toCam(o.V, o.v); } };
  // a point on an orbit at angle a, in camera space → screen
  const onOrbit = (o, a, out) => {
    const c = Math.cos(a) * o.r, s = Math.sin(a) * o.r;
    const x = o.u[0] * c + o.v[0] * s, y = o.u[1] * c + o.v[1] * s, z = o.u[2] * c + o.v[2] * s, f = D / (D - z);
    out[0] = CX + x * S * f; out[1] = CY - y * S * f; out[2] = z;
    return out;
  };
  const angleOf = (b) => b.ph + b.o.w * clock;
  const frontOf = (o) => Math.atan2(o.v[2], o.u[2]); // the angle where an orbit comes closest to the viewer
  const depth = (z) => clamp((z / 1.02 + 1) / 2, 0, 1); // 0 far … 1 near
  // things behind the core fade where the core covers them
  const occ = (x, y, z) => (z >= 0 ? 1 : 1 - clamp(-z / 0.18, 0, 1) * (1 - (0.1 + 0.9 * smooth(rc * 0.7, rc * 2.6, Math.hypot(x - CX, y - CY)))));

  /** Fit the system to the panel: as big as the width allows, seen from as high as the height allows. */
  function fitCamera() {
    const top = 44, bottom = W < 520 ? 34 : 30, side = 12, avail = H - top - bottom;
    let best = null;
    for (let r = W / H < 1 ? 1.02 : 0.84; r >= 0.4; r -= 0.03) {
      let mX = 0, yT = 0, yB = 0;
      for (let k = 0; k < 24; k++) for (const rr of [r - 0.06, r + 0.06]) {
        setRot((k / 24) * TAU, rr);
        for (const o of orbits) {
          toCam(o.U, o.u); toCam(o.V, o.v);
          for (let j = 0; j < 48; j++) {
            const a = (j / 48) * TAU, c = Math.cos(a) * o.r, s = Math.sin(a) * o.r;
            const x = o.u[0] * c + o.v[0] * s, y = o.u[1] * c + o.v[1] * s, z = o.u[2] * c + o.v[2] * s, f = D / (D - z);
            mX = Math.max(mX, Math.abs(x * f)); yT = Math.max(yT, y * f); yB = Math.max(yB, -y * f);
          }
        }
      }
      const sw = (W / 2 - side) / mX, sh = avail / (yT + yB), s = Math.min(sw, sh);
      if (!best || s > best.s * 1.001 || (sh >= sw && !best.fits)) best = { s, r, yT, yB, fits: sh >= sw };
      if (sh >= sw) break; // the highest view that still fills the width
    }
    S = best.s; baseRx = rx = best.r;
    CY = top + best.yT * S + (avail - S * (best.yT + best.yB)) / 2; CX = W / 2;
    rc = clamp(S * 0.075, 13, 24); scale = clamp(S / 260, 0.72, 1.12);
  }

  const fit = () => {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = w; H = h;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const cr = cv.getBoundingClientRect();
    blocks = [...root.querySelectorAll(".brain-hud, .brain-drag, .brain-feed")].map((el) => {
      const r = el.getBoundingClientRect(), feedBox = el.classList.contains("brain-feed");
      if (!r.width && !feedBox) return null;
      if (feedBox && getComputedStyle(el).display === "none") return null;
      // the feed grows to two lines: keep its whole box free even while it is empty
      const x0 = r.left - cr.left - 6, y1 = r.bottom - cr.top + 4;
      return feedBox ? [x0, y1 - 40, x0 + w * 0.5, y1] : [x0, r.top - cr.top - 4, r.right - cr.left + 6, y1];
    }).filter(Boolean);
    fitCamera();
    kick();
  };

  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, ry, rx, lx: e.clientX, lt: performance.now() }; focus = null; cv.setPointerCapture(e.pointerId); kick(); });
  cv.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    if (drag) {
      const t = performance.now();
      ry = drag.ry + (e.clientX - drag.x) * 0.007; rx = clamp(drag.rx + (e.clientY - drag.y) * 0.004, baseRx - 0.35, baseRx + 0.35);
      if (t > drag.lt) vel = clamp(((e.clientX - drag.lx) * 0.007) / (t - drag.lt), -0.004, 0.004);
      drag.lx = e.clientX; drag.lt = t;
    }
    kick();
  });
  const release = () => { drag = null; if (reduce) vel = 0; };
  cv.addEventListener("pointerup", release);
  cv.addEventListener("pointercancel", release);
  cv.addEventListener("pointerleave", () => { mx = -1; tip.style.opacity = 0; kick(); });

  const log = (html) => {
    const line = document.createElement("div"); line.className = "new"; line.innerHTML = html; feed.prepend(line);
    setTimeout(() => line.classList.remove("new"), 1600);
    while (feed.children.length > 2) feed.lastChild.remove();
  };
  const flash = () => { root.classList.remove("pulse"); void root.offsetWidth; root.classList.add("pulse"); };

  // where a page is now (or, for one about to be saved, where it will be born): model space and screen
  const P = [0, 0, 0];
  function spot(label, name) {
    let b = find(label);
    if (b) return { o: b.o, a: angleOf(b) };
    const o = orbitOf(name) || orbits[0];
    let p = pending.get(label);
    if (!p) {
      // born on the near half of its orbit, well clear of the core, leaning towards the chat;
      // chosen for where it will be when the spark lands (~1.2 s from now)
      setRot(ry, rx); camOrbits();
      let bestA = frontOf(o), bs = -1e9;
      for (let j = 0; j < 72; j++) {
        const a = (j / 72) * TAU; onOrbit(o, a, P);
        if (P[2] < -0.04) continue;
        const sc = Math.hypot(P[0] - CX, P[1] - CY) + P[2] * S * 0.2 - (P[0] - CX) * (W > 700 ? 0.15 : 0);
        if (sc > bs) { bs = sc; bestA = a; }
      }
      p = { o, ph: bestA - o.w * (clock + 1.2) };
      pending.set(label, p);
    }
    return { o: p.o, a: p.ph + p.o.w * clock };
  }
  // while a spark is on its way the turn slows almost to a stop, so its target holds still
  const steady = (ms) => { if (!reduce) focus = { until: Math.max(focus ? focus.until : 0, performance.now() + ms) }; };

  // the agent reads a page back: a gold arc runs from index.md to it
  function trace(label) {
    const now = performance.now();
    if (label === "index.md") { coreHot = now; kick(); return; }
    const b = find(label); if (!b) return;
    rays.push({ b, t0: now, hit: false });
    dimT = 1; holdUntil = Math.max(holdUntil, now + RAY + LIT * 0.7);
    log(`leído <b class="r">${label}</b>`);
    kick();
  }

  // the orbits light up one by one, from the core outwards, as a wave leaves it
  const WAVE = 2300;
  function ignite(now) {
    shell = now; coreFlare = now;
    for (const o of orbits) {
      if (reduce) { o.onT = 1; o.on = 1; o.lit = true; continue; }
      o.igniteAt = now + 120 + (o.r / 1.06) * (WAVE - 300);
    }
  }

  const api = {
    // where a page is on screen, in viewport pixels; a page not saved yet lands where it will be born
    screenOf(label, clusterName) {
      if (!W) return null;
      const { o, a } = spot(label, clusterName);
      setRot(ry, rx); camOrbits(); onOrbit(o, a, P);
      const r = cv.getBoundingClientRect();
      return [r.left + P[0], r.top + P[1]];
    },
    focus(label, clusterName) {
      spot(label, clusterName);
      steady(2400);
      kick();
    },
    learn(label, clusterName) {
      const now = performance.now();
      let b = find(label);
      if (!b) {
        const { o, a } = spot(label, clusterName);
        b = bead(o, label, a - o.w * clock, true);
        pending.delete(label);
      }
      b.born = reduce ? 0 : now; b.tag = now;
      b.o.flash = reduce ? -1e9 : now; b.o.lit = true;
      if (!reduce) { steady(1600); dimT = Math.max(dimT, 0.5); holdUntil = Math.max(holdUntil, now + 2400); }
      log(`chat → <b>wiki/${label}</b>`); flash(); kick();
    },
    trace,
    recall(labels) { labels.forEach((l, i) => setTimeout(() => trace(l), reduce ? 0 : i * 520)); },
    // the night between sessions: everything goes dark and slows; the morning wakes it from index.md
    sleep() {
      coreT = 0.22; spdT = 0.25;
      for (const o of orbits) { o.onT = 0.06; o.igniteAt = Infinity; }
      root.classList.add("asleep"); kick();
    },
    wake() {
      coreT = 1; spdT = 1;
      root.classList.remove("asleep");
      ignite(performance.now());
      kick();
    },
    // a new loop of the chat: the pages it saved are forgotten so they can be born again
    reset() {
      for (let i = beads.length - 1; i >= 0; i--) if (beads[i].learned) beads.splice(i, 1);
      for (const o of orbits) { o.beads = o.beads.filter((b) => !b.learned); o.flash = o.gold = -1e9; }
      for (const b of beads) b.tag = b.read = b.born = 0;
      rays.length = 0; pending.clear(); feed.textContent = "";
      kick();
    },
  };

  // ── drawing ──
  const age = (t, now) => (reduce ? (t > 0 ? 700 : 1e9) : t > now ? 1e9 : now - t); // under reduced motion, the moment just after
  let nShown = -1, dShown = -1, last = 0;

  // a name written along its orbit, centred on the point that lies towards `deg` on screen
  const labelFont = () => `500 ${W < 520 ? 10 : 10.5}px ${MONO}`;
  function placeLabel(o, deg) {
    const t = (deg * Math.PI) / 180, tx = Math.cos(t), ty = Math.sin(t);
    let k = 0, bd = -2;
    for (let j = 0; j < N; j++) {
      const dx = o.sx[j] - CX, dy = o.sy[j] - CY, d = Math.hypot(dx, dy) || 1, c = (dx * tx + dy * ty) / d;
      if (c > bd) { bd = c; k = j; }
    }
    return k;
  }
  function labelPath(o, k, text, cw) {
    // reading direction: the way the orbit runs left to right at k
    const nx = (k + 1) % N, dir = o.sx[nx] >= o.sx[k] ? 1 : -1;
    const w = cw * text.length, need = w / 2 + 4;
    const back = [], fwd = [];
    let acc = 0, j = k;
    while (acc < need && back.length < N / 2) { const i = (j - dir + N) % N; acc += Math.hypot(o.sx[i] - o.sx[j], o.sy[i] - o.sy[j]); back.push(i); j = i; }
    const half = acc; acc = 0; j = k;
    while (acc < need && fwd.length < N / 2) { const i = (j + dir + N) % N; acc += Math.hypot(o.sx[i] - o.sx[j], o.sy[i] - o.sy[j]); fwd.push(i); j = i; }
    const idx = [...back.reverse(), k, ...fwd];
    const pts = idx.map((i) => [o.sx[i], o.sy[i]]), cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    // the side away from the core, so the name sits outside its line
    const mid = [o.sx[k], o.sy[k]], tn = [o.sx[nx] - o.sx[k], o.sy[nx] - o.sy[k]];
    let nrm = [-tn[1] * dir, tn[0] * dir]; const nl = Math.hypot(nrm[0], nrm[1]) || 1; nrm = [nrm[0] / nl, nrm[1] / nl];
    const out = (mid[0] - CX) * nrm[0] + (mid[1] - CY) * nrm[1] >= 0 ? 1 : -1;
    return { pts, cum, start: half - w / 2, w, out, mid, nrm: [nrm[0] * out, nrm[1] * out] };
  }
  const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

  function frame(now, dt) {
    if (!started) { started = true; if (!reduce) { core = 0; ignite(now + 200); } }
    // camera: a slow turn, a gentle nod; a focus swings it round; the drag owns it while held
    if (!drag) {
      if (focus && now > focus.until) focus = null;
      vel += ease(AUTO * (0.3 + 0.7 * spd) * (focus ? 0.15 : 1) - vel, dt, focus ? 300 : 1100); ry += vel * dt;
      rx += ease(baseRx + (reduce ? 0 : Math.sin(now / 7000) * 0.05) - rx, dt, 900);
    }
    if (now > holdUntil) dimT = 0;
    if (reduce) { dim = dimT * 0.5; spd = spdT; core = coreT; }
    else { dim += ease(dimT - dim, dt, 420); spd += ease(spdT - spd, dt, 900); core += ease(coreT - core, dt, 500); }
    clock += (dt / 1000) * spd;
    for (const o of orbits) {
      if (now >= o.igniteAt) { o.onT = 1; o.flash = o.igniteAt; o.lit = true; o.igniteAt = Infinity; }
      if (reduce) o.on = o.onT; else o.on += ease(o.onT - o.on, dt, o.onT > o.on ? 260 : 700);
    }
    setRot(ry, rx); camOrbits();

    // project every orbit and bead
    for (const o of orbits) for (let j = 0; j < N; j++) { onOrbit(o, (j / N) * TAU, C); o.sx[j] = C[0]; o.sy[j] = C[1]; o.sz[j] = C[2]; }
    for (const b of beads) { b.a = angleOf(b); onOrbit(b.o, b.a, C); b.x = C[0]; b.y = C[1]; b.z = C[2]; b.q = depth(C[2]); }
    const lightAll = 1 - 0.5 * dim;

    // recall arcs: has each reached its page yet?
    for (let i = rays.length - 1; i >= 0; i--) {
      const r = rays[i], ra = age(r.t0, now);
      if (!r.hit && ra >= RAY) { r.hit = true; r.b.read = reduce ? 1 : now; r.b.tag = reduce ? 1 : now; r.b.o.gold = reduce ? 1 : now; }
      if (!reduce && ra > RAY + LIT) rays.splice(i, 1);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // dust
    for (const s of dust) {
      const x = ((((s.u + ry * 0.012 * s.d) % 1) + 1) % 1) * W, y = s.v * H;
      const tw = reduce ? 0.6 : 0.5 + 0.5 * Math.sin(now / 1300 + s.ph);
      ctx.fillStyle = css([150, 200, 235], (0.05 + 0.16 * tw) * s.d * (0.4 + 0.6 * core));
      ctx.beginPath(); ctx.arc(x, y, 0.5 + s.d * 0.6, 0, TAU); ctx.fill();
    }

    // the wave that wakes the orbits
    const sa = now - shell;
    if (!reduce && sa >= 0 && sa < WAVE + 500) {
      const t = sa / WAVE, R = t * 1.06 * S, a = (1 - smooth(0.6, 1.2, t)) * 0.5;
      ctx.globalCompositeOperation = "lighter";
      for (const [wd, al] of [[10, 0.08], [3, 0.25], [1.2, 0.7]]) {
        ctx.strokeStyle = css([120, 230, 255], a * al); ctx.lineWidth = wd;
        ctx.beginPath(); ctx.ellipse(CX, CY, R, R, 0, 0, TAU); ctx.stroke();
      }
      ctx.globalCompositeOperation = "source-over";
    }

    // orbits: back halves, then back beads, then the core, then front halves and front beads
    const orbitPass = (front) => {
      ctx.lineCap = "round";
      for (const o of orbits) {
        if (o.on < 0.01) continue;
        const fa = age(o.flash, now), fl = fa < 1500 ? Math.exp(-fa / 420) : 0;
        const ga = age(o.gold, now), gl = ga < LIT ? 1 - smooth(LIT * 0.55, LIT, ga) : 0;
        const col = gl ? mix(o.rgb, GOLD, gl * 0.45) : o.rgb;
        const focusLit = Math.max(fl, gl * 0.6);
        const L = o.on * (lightAll + (1 - lightAll) * focusLit);
        for (let j = 0; j < N; j += 3) {
          const j2 = Math.min(N, j + 3), m = (j + 1) % N, z = o.sz[m];
          if ((z >= 0) !== front) continue;
          const q = depth(z), a = (0.1 + 0.42 * q + fl * 0.55 + gl * 0.25) * L * occ(o.sx[m], o.sy[m], z);
          if (a < 0.008) continue;
          ctx.beginPath(); ctx.moveTo(o.sx[j], o.sy[j]);
          for (let i = j + 1; i <= j2; i++) ctx.lineTo(o.sx[i % N], o.sy[i % N]);
          if (front || fl > 0.05) {
            ctx.globalCompositeOperation = "lighter";
            ctx.strokeStyle = css(col, a * (0.16 + fl * 0.3)); ctx.lineWidth = (3.2 + fl * 4) * scale; ctx.stroke();
            ctx.globalCompositeOperation = "source-over";
          }
          ctx.strokeStyle = css(col, a); ctx.lineWidth = (0.8 + 0.6 * q + fl * 1.1) * scale; ctx.stroke();
        }
      }
    };

    const order = beads.slice().sort((a, b) => a.z - b.z);
    let hover = null, best = 15 * 15;
    const beadPass = (front) => {
      for (const b of order) {
        if ((b.z >= 0) !== front) continue;
        const o = b.o;
        if (o.on < 0.01) continue;
        const ba = b.born ? age(b.born, now) : 1e9, isNew = ba < BORN;
        const rdA = b.read ? age(b.read, now) : 1e9, isRead = rdA < LIT;
        const vis = Math.max(o.on, isNew || isRead ? 1 : 0);
        const L = isNew || isRead ? 1 : lightAll;
        const pop = isNew ? easeBack(clamp(ba / 650, 0, 1)) : 1;
        const rad = (1.5 + 2.5 * b.q) * scale * pop * (isRead ? 1.35 : 1) * (isNew ? 1.25 : 1);
        const al = (0.3 + 0.7 * b.q) * vis * L * occ(b.x, b.y, b.z);
        if (al < 0.01) continue;
        const col = isRead ? GOLD : o.rgb, spr = isRead ? GOLDS : o.spr;
        // a short tail of light behind it, along the orbit
        {
          const tl = 0.42 / Math.max(0.5, o.r), steps = 7;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) { onOrbit(o, b.a - (tl * s) / steps, C); if (s) ctx.lineTo(C[0], C[1]); else ctx.moveTo(C[0], C[1]); }
          const g = ctx.createLinearGradient(b.x, b.y, C[0], C[1]);
          g.addColorStop(0, css(col, al * 0.75)); g.addColorStop(1, css(col, 0));
          ctx.strokeStyle = g; ctx.lineWidth = rad * 0.9; ctx.lineCap = "round"; ctx.stroke();
        }
        ctx.globalCompositeOperation = "lighter";
        const gs = rad * (isRead || isNew ? 11 : 7.5);
        ctx.globalAlpha = clamp(al * (isRead || isNew ? 0.95 : 0.6), 0, 1);
        ctx.drawImage(spr, b.x - gs / 2, b.y - gs / 2, gs, gs);
        if (isNew && ba < 700) { const fs = rad * 26 * (1 - ba / 700) + rad * 6; ctx.globalAlpha = 1 - ba / 700; ctx.drawImage(WHITE, b.x - fs / 2, b.y - fs / 2, fs, fs); }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = css(mix(col, [255, 255, 255], 0.35 + 0.4 * b.q), al);
        ctx.beginPath(); ctx.arc(b.x, b.y, rad, 0, TAU); ctx.fill();
        // a new page: rings spread from it, and two pulses run off along its orbit
        if (isNew && !reduce) {
          for (const off of [0, 260]) {
            const t = (ba - off) / 1100; if (t < 0 || t > 1) continue;
            ctx.strokeStyle = css(mix(col, [255, 255, 255], 0.3), (1 - t) * 0.8); ctx.lineWidth = 1.4 * scale;
            ctx.beginPath(); ctx.arc(b.x, b.y, rad + 4 + easeOut(t) * 34 * scale, 0, TAU); ctx.stroke();
          }
          const t = ba / 1500;
          if (t < 1) {
            ctx.globalCompositeOperation = "lighter";
            for (const sg of [1, -1]) {
              onOrbit(o, b.a + sg * easeOut(t) * 2.2, C);
              const ps = (14 + 10 * depth(C[2])) * scale; ctx.globalAlpha = (1 - t) * 0.9 * occ(C[0], C[1], C[2]);
              ctx.drawImage(o.spr, C[0] - ps / 2, C[1] - ps / 2, ps, ps);
            }
            ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
          }
        }
        if (isRead) {
          const fade = 1 - smooth(LIT * 0.6, LIT, rdA);
          ctx.strokeStyle = css(GOLD, 0.75 * fade); ctx.lineWidth = 1.2 * scale;
          ctx.beginPath(); ctx.arc(b.x, b.y, rad + 5 * scale, 0, TAU); ctx.stroke();
          if (rdA < 900 && !reduce) { const t = rdA / 900; ctx.strokeStyle = css(GOLD, (1 - t) * 0.8); ctx.beginPath(); ctx.arc(b.x, b.y, rad + 5 + easeOut(t) * 26 * scale, 0, TAU); ctx.stroke(); }
        }
        if (mx >= 0) { const d = (mx - b.x) ** 2 + (my - b.y) ** 2; if (d < best && al > 0.15) { best = d; hover = b; } }
      }
    };

    const drawCore = () => {
      const br = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(now / 900);
      const fa = age(coreFlare, now), fl = fa < 1600 ? Math.exp(-fa / 380) : 0;
      const ha = age(coreHot, now), hot = ha < LIT ? 1 - smooth(LIT * 0.6, LIT, ha) : 0;
      const k = core * (1 + fl * 0.8);
      ctx.globalCompositeOperation = "lighter";
      const hs = rc * (6.2 + 0.5 * br + fl * 4);
      ctx.globalAlpha = clamp(0.75 * k, 0, 1); ctx.drawImage(HALO, CX - hs / 2, CY - hs / 2, hs, hs);
      if (hot) { ctx.globalAlpha = hot * 0.9; ctx.drawImage(HALO_HOT, CX - hs / 2, CY - hs / 2, hs, hs); }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      // a thin ring that breathes against the core
      ctx.strokeStyle = css(hot ? GOLD : [120, 230, 255], (0.28 + 0.12 * (1 - br)) * core);
      ctx.lineWidth = 1 * scale;
      ctx.beginPath(); ctx.arc(CX, CY, rc * (1.05 + 0.1 * (1 - br)), 0, TAU); ctx.stroke();
      ctx.fillStyle = css(hot ? [255, 240, 200] : [235, 252, 255], 0.95 * Math.min(1, core + 0.25));
      ctx.beginPath(); ctx.arc(CX, CY, rc * (0.34 + 0.04 * br), 0, TAU); ctx.fill();
      ctx.font = `500 ${W < 520 ? 10.5 : 11}px ${MONO}`; ctx.textAlign = "center"; ctx.textBaseline = "top";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(6,7,12,0.8)"; ctx.lineJoin = "round";
      const ly = CY + rc * 1.35 + 3;
      ctx.strokeText("index.md", CX, ly);
      ctx.fillStyle = css(hot ? GOLD : [234, 238, 246], (0.5 + 0.35 * core) * (hot ? 1 : 1));
      ctx.fillText("index.md", CX, ly);
    };

    orbitPass(false);
    beadPass(false);
    drawCore();
    orbitPass(true);
    beadPass(true);

    // recall: gold arcs from the core to the pages being read
    ctx.lineCap = "round";
    for (const r of rays) {
      const ra = age(r.t0, now), p = easeOut(clamp(ra / RAY, 0, 1));
      const fade = ra < RAY + LIT * 0.5 ? 1 : 1 - smooth(RAY + LIT * 0.5, RAY + LIT, ra);
      const bx = r.b.x, by = r.b.y, dx = bx - CX, dy = by - CY, len = Math.hypot(dx, dy) || 1;
      const qx = CX + dx / 2 - (dy / len) * len * 0.22, qy = CY + dy / 2 + (dx / len) * len * 0.22;
      const at = (t) => [(1 - t) * (1 - t) * CX + 2 * (1 - t) * t * qx + t * t * bx, (1 - t) * (1 - t) * CY + 2 * (1 - t) * t * qy + t * t * by];
      ctx.beginPath();
      const st = 28;
      for (let i = 0; i <= st; i++) { const [x, y] = at((i / st) * p); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = css(GOLD, 0.2 * fade); ctx.lineWidth = 7 * scale; ctx.stroke();
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = css(mix(GOLD, [255, 255, 255], 0.2), (r.hit ? 0.75 : 0.95) * fade); ctx.lineWidth = 1.6 * scale; ctx.stroke();
      if (!r.hit) {
        const [hx, hy] = at(p), hs = 30 * scale;
        ctx.globalCompositeOperation = "lighter"; ctx.drawImage(GOLDS, hx - hs / 2, hy - hs / 2, hs, hs);
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(hx, hy, 2.4 * scale, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      }
    }

    // tags first: the pages the chat just touched (three at most), on a dark pill by their bead
    const coreBox = [CX - rc * 2.4, CY - rc * 2, CX + rc * 2.4, CY + rc * 3.2];
    const placed = [...blocks, coreBox];
    const tagged = beads.filter((b) => b.tag && age(b.tag, now) < 4400 && b.o.on > 0.2).sort((a, b) => b.tag - a.tag).slice(0, 3);
    const tagFont = `500 ${W < 520 ? 11 : 11.5}px ${MONO}`;
    ctx.font = tagFont;
    const tags = [];
    for (const b of tagged) {
      const ta = age(b.tag, now), isNew = b.born && age(b.born, now) < 4400 && !b.read;
      const s = `${isNew ? "+ " : ""}${b.label.replace(/^.*\//, "")}`;
      const tw = ctx.measureText(s).width + 16, th = 22;
      let at = null;
      for (const [ox, oy] of [[14, -th - 8], [-14 - tw, -th - 8], [14, 10], [-14 - tw, 10], [18, -th / 2], [-18 - tw, -th / 2], [-tw / 2, -th - 16], [-tw / 2, 16]]) {
        const x = clamp(b.x + ox, 6, W - tw - 6), y = clamp(b.y + oy, 6, H - th - 6), box = [x - 3, y - 3, x + tw + 3, y + th + 3];
        if (!placed.some((p) => hits(p, box))) { at = { x, y, box }; break; }
        if (!at) at = { x, y, box };
      }
      placed.push(at.box);
      tags.push({ b, s, tw, th, x: at.x, y: at.y, col: isNew ? b.o.rgb : GOLD, ink: isNew ? [255, 255, 255] : GOLD, fade: clamp(ta / 220, 0, 1) * (1 - smooth(3600, 4400, ta)) });
    }

    // folder names written along their orbits, clear of the HUD, the core, the tags and each other
    ctx.font = labelFont(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    const cw = ctx.measureText("0").width + 0.9;
    const CAND = [0, 12, -12, 24, -24, 38, -38, 54, -54, 72, -72, 96, -96, 125, -125, 155, -155, 180];
    // each letter's place and angle along the path; null where the orbit bends too hard to read
    const glyphs = (lp, n) => {
      const { pts, cum, start, nrm } = lp, out = [];
      let seg = 0, a0 = null;
      for (let c = 0; c < n; c++) {
        const s = start + (c + 0.5) * cw;
        while (seg < cum.length - 2 && cum[seg + 1] < s) seg++;
        const s0 = cum[seg], s1_ = cum[seg + 1], t = s1_ > s0 ? clamp((s - s0) / (s1_ - s0), 0, 1) : 0;
        const A = pts[seg], B = pts[seg + 1];
        const ang = Math.atan2(B[1] - A[1], B[0] - A[0]);
        if (Math.cos(ang) < 0.55) return null; // steeper than ~57 degrees, or running backwards
        if (a0 === null) a0 = ang; else if (Math.abs(ang - a0) > 0.6) return null;
        out.push([A[0] + (B[0] - A[0]) * t + nrm[0] * 8, A[1] + (B[1] - A[1]) * t + nrm[1] * 8, ang]);
      }
      return out;
    };
    for (const o of orbits) {
      if (o.on < 0.05) continue;
      const text = o.name + "/";
      const tryK = (ci) => {
        const k = placeLabel(o, o.lab + CAND[ci]), lp = labelPath(o, k, text, cw);
        if (Math.abs(lp.nrm[0]) > 0.62) return null;
        const g = glyphs(lp, text.length); if (!g) return null;
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const [x, y] of g) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
        const box = [x0 - cw - 6, y0 - 9, x1 + cw + 6, y1 + 9];
        if (box[0] < 4 || box[2] > W - 4 || box[1] < 4 || box[3] > H - 4) return null;
        if (placed.some((p) => hits(p, box))) return null;
        return { g, box, k, mid: lp.mid };
      };
      let L = tryK(o.labK);
      if (!L) for (let ci = 0; ci < CAND.length && !L; ci++) { L = tryK(ci); if (L) o.labK = ci; }
      if (!L) continue;
      placed.push(L.box);
      const z = o.sz[L.k], a = (0.55 + 0.4 * depth(z)) * o.on * (0.55 + 0.45 * lightAll) * occ(L.mid[0], L.mid[1], z);
      L.g.forEach(([x, y, ang], c) => {
        ctx.setTransform(dpr * Math.cos(ang), dpr * Math.sin(ang), -dpr * Math.sin(ang), dpr * Math.cos(ang), x * dpr, y * dpr);
        ctx.lineWidth = 4; ctx.strokeStyle = css([6, 7, 12], 0.9 * Math.min(1, a * 1.6)); ctx.strokeText(text[c], 0, 0);
        ctx.fillStyle = css(o.text, a); ctx.fillText(text[c], 0, 0);
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    ctx.font = tagFont; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    for (const { b, s, tw, th, x, y, col, ink, fade } of tags) {
      // a hair from the bead to its tag
      const ax = clamp(b.x, x, x + tw), ay = clamp(b.y, y, y + th);
      ctx.strokeStyle = css(col, 0.5 * fade); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.shadowColor = css(col, 0.55 * fade); ctx.shadowBlur = 14;
      ctx.fillStyle = css([6, 7, 12], 0.92 * fade);
      ctx.beginPath(); ctx.roundRect(x, y, tw, th, 5); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = css(col, 0.85 * fade); ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = css(ink, fade);
      ctx.fillText(s, x + 8, y + th / 2 + 0.5);
    }

    if (hover) { tip.textContent = "wiki/" + hover.label; tip.style.left = hover.x + "px"; tip.style.top = hover.y + "px"; tip.style.opacity = 1; } else tip.style.opacity = 0;
    const lit = orbits.filter((o) => o.lit);
    const nP = lit.reduce((n, o) => n + o.beads.length, 0);
    if (nP !== nShown) { pagesEl.textContent = nP; nShown = nP; }
    if (lit.length !== dShown) { dirsEl.textContent = lit.length; dShown = lit.length; }
  }

  // every frame while on screen and the tab is visible; under reduced motion, one still frame per change
  let visible = false, raf = 0;
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden || !W) { last = 0; return; }
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    frame(now, reduce ? 0 : dt);
    if (!reduce) raf = requestAnimationFrame(loop);
  };
  function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (!visible) last = 0; kick(); }, { threshold: 0.02 }).observe(cv);
  document.addEventListener("visibilitychange", () => { last = 0; kick(); });
  fit();
  new ResizeObserver(fit).observe(cv);
  if (document.fonts) document.fonts.ready.then(fit);
  return api;
}

// The chat that feeds it.
const SCRIPT = [
  { you: "Recuerda que usamos Postgres 16. Nunca MySQL.", ai: "Anotado. Lo leeré antes de tocar la base de datos.", save: ["stack/postgres.md", "stack"] },
  { you: "Recuerda que el módulo de facturación no se toca.", ai: "Guardado como decisión: nadie toca facturación sin preguntar.", save: ["decisiones.md", "decisiones"] },
  { you: "Quiero exportar a CSV con los filtros del informe.", ai: "Primero la spec y los tickets. Luego el test.", save: ["specs/csv-export.md", "specs"] },
  { brk: "a la mañana siguiente · sesión nueva", boot: "Al abrir sesión se cargan solos: diario, lecciones y tu memoria." },
  { you: "Buenos días. ¿Por dónde íbamos?", read: ["index.md", "stack/postgres.md", "decisiones.md", "specs/csv-export.md"], ai: "Postgres 16 y la facturación no se toca. El CSV va por el ticket 3 de 5 en la rama feat/csv: toca probarlo con filtros reales." },
];

export function mountMemoryChat(chatRoot, brain, brainRoot) {
  const box = chatRoot.querySelector(".bh-msgs"), typing = chatRoot.querySelector(".bh-typing"), sessionEl = chatRoot.querySelector(".bh-session");
  const input = chatRoot.querySelector(".bh-input"); // one line, fixed height: long prompts scroll sideways
  const section = brainRoot.closest("section");
  const levels = section ? [...section.querySelectorAll(".levels li")] : [];
  // 0 wiki · 1 diario · 2 lecciones · 3 tu memoria (README, «La memoria»)
  const light = (i, ms = 2600) => {
    const li = levels[i]; if (!li) return;
    li.classList.remove("on"); void li.offsetWidth; li.classList.add("on");
    clearTimeout(li._t); li._t = setTimeout(() => li.classList.remove("on"), ms);
  };
  const setSession = (text) => { sessionEl.textContent = text; sessionEl.classList.remove("flip"); void sessionEl.offsetWidth; sessionEl.classList.add("flip"); };
  const trim = () => { while (box.children.length > 6) box.firstChild.remove(); };
  const bubble = (who) => {
    const b = document.createElement("div"); b.className = "bm " + who;
    b.innerHTML = `<span class="who">${who === "you" ? "tú" : "agente"}</span>`;
    box.appendChild(b); trim();
    return b;
  };
  // typed text for the eye, the whole sentence at once for screen readers
  async function say(b, text, ms = 14) {
    const sr = document.createElement("span"); sr.className = "sr"; sr.textContent = text;
    const t = document.createElement("span"); t.setAttribute("aria-hidden", "true");
    b.append(sr, t);
    if (reduce || !ms) { t.textContent = text; return; }
    for (let i = 0; i < text.length; i += 2) { t.textContent = text.slice(0, i + 2); await pause(ms); }
  }

  function fly(chip, label, cluster) {
    return new Promise((res) => {
      brain.focus(label, cluster);
      const fr = chip.getBoundingClientRect(), sx = fr.left + 12, sy = fr.top + fr.height / 2;
      const inView = (p) => p && p[0] >= 0 && p[0] <= innerWidth && p[1] >= 0 && p[1] <= innerHeight;
      const first = brain.screenOf(label, cluster);
      if (reduce || !inView([sx, sy]) || !inView(first)) { brain.learn(label, cluster); return res(); }
      const dot = document.createElement("div"); dot.className = "bh-fly";
      const ghosts = Array.from({ length: 7 }, (_, i) => { const d = document.createElement("div"); d.className = "bh-ghost"; d.style.opacity = (0.55 - i * 0.07).toFixed(2); document.body.appendChild(d); return d; });
      document.body.appendChild(dot);
      const hist = [], t0 = performance.now(), dur = 1150;
      (function step(now) {
        const p = Math.min(1, (now - t0) / dur), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const target = brain.screenOf(label, cluster) || first;
        const lift = Math.min(110, Math.hypot(target[0] - sx, target[1] - sy) * 0.3);
        const x = sx + (target[0] - sx) * e, y = sy + (target[1] - sy) * e - Math.sin(p * Math.PI) * lift;
        dot.style.transform = `translate(${x - 4.5}px, ${y - 4.5}px) scale(${1 + Math.sin(p * Math.PI) * 0.7})`;
        hist.unshift([x, y]);
        ghosts.forEach((gd, i) => { const h = hist[Math.min(hist.length - 1, (i + 1) * 2)]; gd.style.transform = `translate(${h[0] - 3}px, ${h[1] - 3}px)`; });
        if (p < 1) requestAnimationFrame(step);
        else { dot.remove(); ghosts.forEach((gd) => gd.remove()); brain.learn(label, cluster); res(); }
      })(t0);
    });
  }

  let visible = false;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0.1 }).observe(box);
  const onScreen = async () => { while (!visible) await pause(400); };

  async function step(s) {
    if (s.brk) {
      await wait(700);
      brain.sleep();
      const b = document.createElement("div"); b.className = "bm-break"; b.textContent = s.brk; box.appendChild(b); trim();
      await wait(1300);
      setSession("sesión 2"); brain.wake();
      const sys = document.createElement("div"); sys.className = "bm-sys"; sys.textContent = s.boot; box.appendChild(sys); trim();
      for (const i of [1, 2, 3]) { light(i, 3200); await wait(260); }
      await wait(900);
      return;
    }
    if (!reduce) { for (const ch of s.you) { typing.textContent += ch; input.scrollLeft = input.scrollWidth; await pause(26); } await pause(350); }
    typing.textContent = ""; input.scrollLeft = 0;
    await say(bubble("you"), s.you, 0);
    await wait(650);
    const a = bubble("ai");
    if (s.read) {
      // read first, then answer: each page lights its way from index.md
      const row = document.createElement("span"); row.className = "recalls"; a.appendChild(row);
      light(0, 4200);
      for (const l of s.read) {
        const c = document.createElement("span"); c.className = "recall"; c.textContent = "leído " + l; row.appendChild(c);
        brain.trace(l);
        await wait(620);
      }
      await wait(300);
      await say(a, s.ai);
      return;
    }
    await say(a, s.ai);
    if (s.save) {
      const chip = document.createElement("span"); chip.className = "saved"; chip.textContent = "→ docs/wiki/" + s.save[0];
      a.appendChild(chip); await wait(300);
      await fly(chip, s.save[0], s.save[1]);
      chip.textContent = "✓ guardado en docs/wiki/" + s.save[0]; chip.classList.add("done");
      light(0);
    }
  }

  (async function play() {
    if (reduce) {
      // no motion: the whole conversation, once, as it ends
      await onScreen();
      for (const s of SCRIPT) await step(s);
      return;
    }
    for (;;) {
      setSession("sesión 1");
      for (const s of SCRIPT) { await onScreen(); await step(s); await pause(1500); }
      await pause(4200);
      box.classList.add("out"); await pause(500);
      box.innerHTML = ""; box.classList.remove("out"); brain.reset();
    }
  })();
}
