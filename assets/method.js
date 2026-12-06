// 01 · El método. One pipe through the big-work chain (README §3):
// grill-with-docs → to-spec → to-tickets → implement-spec → code-review → pr.
// A hook fires, an idea enters, bounces as questions, becomes a spec, splits into tickets,
// three agents build them at once, the review checks the merge and a PR takes off. In a loop.
//
// render(t) is a pure function of the loop time, so the trails are just the same tokens a few
// milliseconds earlier. The stage has a fixed height (landing.css); nothing here changes layout.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ── icons (lucide-style, 24px grid, stroke) ─────────── */
const ICON = {
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  idea: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  ask: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  q: '<path d="M8.6 8.4a3.5 3.5 0 0 1 6.8 1.2c0 2.3-3.4 3.2-3.4 4.9" stroke-width="2.4"/><path d="M12 19h.01" stroke-width="3"/>',
  doc: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  spec: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  commit: '<circle cx="12" cy="12" r="3"/><path d="M3 12h6"/><path d="M15 12h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  pr: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M6 9v12"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;
const CK = `<b class="mf-ck">${svg("check")}</b>`;

/* ── the loop (ms) ───────────────────────────────────── */
const CYCLE = 13400;
const RESET = 12600; // stations go dark again
const ARRIVE = [6700, 6800, 6900]; // tickets reach their agents
const DONE = [7950, 8550, 8200]; // each agent finishes on its own
const OUT = DONE.map((d) => [d + 150, d + 950]); // its commit travels to code-review
const STATIONS = [ // [on, off] — after off the station stays "done" until RESET
  [1250, 3000], [3800, 4600], [5400, 6000], [6700, Math.max(...DONE) + 100], [9500, 10400], [11200, RESET],
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const easeIn = (u) => u * u;

export function mountMethod(root) {
  const mf = root.querySelector(".mf");
  if (!mf) return;
  const pipe = mf.querySelector(".mf-pipe");
  const toksBox = mf.querySelector(".mf-toks");
  const hook = mf.querySelector(".mf-hook");
  const lis = [...mf.querySelectorAll(".mf-line li")];
  const slots = [...mf.querySelectorAll(".mf-slot")];

  // icons into the static markup
  hook.querySelector(".mf-node").innerHTML = svg("zap");
  for (const n of mf.querySelectorAll(".mf-node[data-ic]")) n.innerHTML = svg(n.dataset.ic) + (n.dataset.ic === "search" ? CK : "");
  for (const s of slots) s.innerHTML = svg("bot") + CK;

  /* geometry: node centres → pipe paths → lookup tables */
  let G = null;
  const center = (el, box) => { const r = el.getBoundingClientRect(); return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 }; };
  const measure = () => {
    const box = mf.getBoundingClientRect();
    if (!box.width) return false;
    const H = center(hook.querySelector(".mf-node"), box);
    const S = lis.map((li) => center(li.querySelector(".mf-node"), box));
    const L = slots.map((s) => center(s, box));
    const vertical = Math.abs(S[1].y - S[0].y) > Math.abs(S[1].x - S[0].x);
    const curve = (P, Q) => {
      if (vertical) { const m = (P.y + Q.y) / 2; return `M${P.x} ${P.y}C${P.x} ${m} ${Q.x} ${m} ${Q.x} ${Q.y}`; }
      const m = (P.x + Q.x) / 2; return `M${P.x} ${P.y}C${m} ${P.y} ${m} ${Q.y} ${Q.x} ${Q.y}`;
    };
    const segs = { h: [H, S[0]], a: [S[0], S[1]], b: [S[1], S[2]], c: [S[4], S[5]] };
    L.forEach((p, k) => { segs["l" + k] = [S[2], p]; segs["o" + k] = [p, S[4]]; });
    pipe.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    const keys = Object.keys(segs);
    pipe.innerHTML = keys.map((k) => {
      const d = curve(...segs[k]);
      const ok = k === "c" || k[0] === "o" ? " ok" : "";
      return `<path class="p-base" d="${d}"/><path class="p-flow" d="${d}"/><path class="p-lit${ok}" data-k="${k}" pathLength="1" d="${d}" style="stroke-dashoffset:1"/>`;
    }).join("");
    const lut = {}, lit = {};
    for (const k of keys) {
      const el = pipe.querySelector(`.p-lit[data-k="${k}"]`);
      const base = el.previousElementSibling.previousElementSibling;
      const len = base.getTotalLength();
      const pts = [];
      for (let i = 0; i <= 64; i++) { const p = base.getPointAtLength((len * i) / 64); pts.push([p.x, p.y]); }
      lut[k] = pts;
      lit[k] = { el, last: -1 };
    }
    // questions fan out across the flow; the rocket leaves along it, a little to the side
    const R = vertical ? 40 : 58;
    G = { H, S, L, vertical, lut, lit, R, away: vertical ? [-1, 0] : [0, -1], fly: vertical ? [62, -62] : [56, -96] };
    return true;
  };
  const at = (k, u) => {
    const pts = G.lut[k], f = clamp(u) * 64, i = Math.min(63, Math.floor(f)), r = f - i;
    return { x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * r, y: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * r };
  };

  /* tokens: each one is a function of the loop time */
  const NONE = { o: 0 };
  const ride = (k, t, a, b, ic, c) => ({ ...at(k, ease(prog(t, a, b))), o: 1, s: 1, ic, c });
  const pop = (P, t, a, b) => ease(prog(t, a, b)); // 0 → 1 scale-in
  const T = [];
  const token = (fn, trail = true) => T.push({ fn, trail });

  // 1 · the hook lets an idea in
  token((t) => {
    if (t < 150 || t > 1500) return NONE;
    if (t < 300) { const s = pop(null, t, 150, 300); return { ...G.H, o: s, s, ic: "idea", c: "warn" }; }
    if (t < 1250) return ride("h", t, 300, 1250, "idea", "warn");
    const f = 1 - prog(t, 1250, 1500);
    return { ...G.S[0], o: f, s: 0.6 + 0.4 * f, ic: "idea", c: "warn" };
  });
  // 2 · questions bounce out of grill-with-docs and back
  for (let k = 0; k < 3; k++) {
    token((t) => {
      const a = 1400 + k * 170, b = 2850;
      if (t < a || t > b) return NONE;
      const ang = (k - 1) * 0.8, [dx, dy] = G.away;
      const vx = dx * Math.cos(ang) - dy * Math.sin(ang), vy = dx * Math.sin(ang) + dy * Math.cos(ang);
      const r = G.R * Math.abs(Math.sin((Math.PI * (t - a)) / 560)) * (1 - easeIn(prog(t, b - 250, b)));
      const o = clamp(r / 20);
      return { x: G.S[0].x + vx * r, y: G.S[0].y + vy * r, o, s: 0.55 + 0.45 * o, ic: "q", c: "violet" };
    }, false);
  }
  // 3 · a document leaves, to-spec turns it into the spec, it goes to to-tickets
  token((t) => {
    if (t < 2850 || t > 5650) return NONE;
    if (t < 3050) { const s = pop(null, t, 2850, 3050); return { ...G.S[0], o: s, s, ic: "doc", c: "cyan" }; }
    if (t < 3800) return ride("a", t, 3050, 3800, "doc", "cyan");
    if (t < 4600) { const s = 1 + 0.18 * Math.sin(prog(t, 3800, 4600) * Math.PI); return { ...G.S[1], o: 1, s, ic: t < 4200 ? "doc" : "spec", c: "cyan" }; }
    if (t < 5400) return ride("b", t, 4600, 5400, "spec", "cyan");
    const f = 1 - prog(t, 5400, 5650);
    return { ...G.S[2], o: f, s: 0.6 + 0.4 * f, ic: "spec", c: "cyan" };
  });
  // 4 · three tickets, each to its own agent
  for (let k = 0; k < 3; k++) {
    token((t) => {
      const a = ARRIVE[k] - 800, b = ARRIVE[k];
      if (t < 5500 || t > b + 250) return NONE;
      if (t < a) {
        const s = pop(null, t, 5500 + k * 60, 5750 + k * 60), off = (k - 1) * 24 * s;
        const [px, py] = G.vertical ? [1, 0] : [0, 1];
        return { x: G.S[2].x + px * off, y: G.S[2].y + py * off, o: s, s, ic: "ticket", c: "cyan" };
      }
      if (t < b) return ride("l" + k, t, a, b, "ticket", "cyan");
      const f = 1 - prog(t, b, b + 250);
      return { ...G.L[k], o: f, s: 0.6 + 0.4 * f, ic: "ticket", c: "cyan" };
    });
  }
  // 5 · each finished piece flows into code-review as soon as it is done
  for (let k = 0; k < 3; k++) {
    token((t) => {
      const [a, b] = OUT[k];
      if (t < a - 150 || t > b + 200) return NONE;
      if (t < a) { const s = pop(null, t, a - 150, a); return { ...G.L[k], o: s, s, ic: "commit", c: "ok" }; }
      if (t < b) return ride("o" + k, t, a, b, "commit", "ok");
      const f = 1 - prog(t, b, b + 200);
      return { ...G.S[4], o: f, s: 0.6 + 0.4 * f, ic: "commit", c: "ok" };
    });
  }
  // 6 · reviewed: the PR goes to pr and takes off
  token((t) => {
    if (t < 10250 || t > 12600) return NONE;
    if (t < 10400) { const s = pop(null, t, 10250, 10400); return { ...G.S[4], o: s, s, ic: "pr", c: "ok" }; }
    if (t < 11200) return ride("c", t, 10400, 11200, "pr", "ok");
    if (t < 11450) { const s = 1 + 0.25 * Math.sin(prog(t, 11200, 11450) * Math.PI); return { ...G.S[5], o: 1, s, ic: t < 11320 ? "pr" : "rocket", c: "ok" }; }
    const u = easeIn(prog(t, 11450, 12550));
    return { x: G.S[5].x + G.fly[0] * u, y: G.S[5].y + G.fly[1] * u, o: 1 - clamp((u - 0.55) / 0.45), s: 1 + 0.15 * u, ic: "rocket", c: "ok" };
  });

  // DOM for tokens + trails
  const TRAIL = 5, GAP = 34;
  toksBox.innerHTML = T.map((d) => `<i class="mf-tok"></i>${d.trail ? '<i class="mf-tr"></i>'.repeat(TRAIL) : ""}`).join("");
  let el = toksBox.firstElementChild;
  for (const d of T) {
    d.el = el; el = el.nextElementSibling; d.last = {};
    d.tr = [];
    if (d.trail) for (let i = 0; i < TRAIL; i++) { d.tr.push({ el, last: {} }); el = el.nextElementSibling; }
  }
  const place = (node, last, p, scale = 1, alpha = 1) => {
    const o = Math.round((p.o ?? 0) * alpha * 100) / 100;
    if (o !== last.o) { node.style.opacity = o; last.o = o; }
    if (o > 0) {
      const tr = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${((p.s ?? 1) * scale).toFixed(3)})`;
      if (tr !== last.tr) { node.style.transform = tr; last.tr = tr; }
    }
    if (p.c && p.c !== last.c) { node.dataset.c = p.c; last.c = p.c; }
  };

  /* states over the loop time */
  const toggle = (node, cls, on, cache, key) => { if (cache[key] !== on) { node.classList.toggle(cls, on); cache[key] = on; } };
  const cache = {};
  const render = (t) => {
    if (!G) return;
    toggle(hook, "fire", t < 900, cache, "fire");
    lis.forEach((li, i) => {
      const [on, off] = STATIONS[i];
      const last = i === 5;
      toggle(li, "on", t >= on && t < off && !last, cache, "on" + i);
      toggle(li, "done", t >= off && t < RESET, cache, "done" + i);
      if (last) toggle(li, "ok", t >= on && t < RESET, cache, "ok" + i);
    });
    toggle(lis[4], "ck", t >= 10150 && t < RESET, cache, "ck");
    slots.forEach((s, k) => {
      const st = t >= DONE[k] && t < RESET ? "ok" : t >= ARRIVE[k] && t < DONE[k] ? "work" : "";
      if (cache["s" + k] !== st) { s.dataset.s = st; cache["s" + k] = st; }
      if (st === "work") s.style.setProperty("--p", prog(t, ARRIVE[k], DONE[k]).toFixed(3));
    });
    // the pipe lights up behind the tokens, then fades for the next lap
    const fade = 1 - prog(t, RESET - 300, RESET + 300);
    const lit = { h: prog(t, 300, 1250), a: prog(t, 3050, 3800), b: prog(t, 4600, 5400), c: prog(t, 10400, 11200) };
    for (let k = 0; k < 3; k++) { lit["l" + k] = prog(t, ARRIVE[k] - 800, ARRIVE[k]); lit["o" + k] = prog(t, ...OUT[k]); }
    for (const k in G.lit) {
      const L = G.lit[k], u = ease(lit[k]), v = Math.round((1 - u) * 500) / 500, o = Math.round(fade * 50) / 50;
      if (v !== L.last) { L.el.style.strokeDashoffset = v; L.last = v; }
      if (o !== L.op) { L.el.style.opacity = o; L.op = o; }
    }
    for (const d of T) {
      const p = d.fn(t);
      if (p.ic && p.ic !== d.last.ic) { d.el.innerHTML = svg(p.ic); d.last.ic = p.ic; }
      place(d.el, d.last, p);
      d.tr.forEach((r, i) => {
        const q = d.fn(t - GAP * (i + 1));
        // a trail only shows where the token is moving
        const moving = q.o && p.o && Math.hypot(q.x - p.x, q.y - p.y) > 6 ? 1 : 0;
        place(r.el, r.last, { ...q, c: p.c || q.c }, 0.9 - i * 0.13, moving * (0.55 - i * 0.1));
      });
    }
  };

  // the finished chain, for reduced motion
  const still = () => {
    if (!G) return;
    hook.classList.remove("fire");
    lis.forEach((li, i) => { li.classList.remove("on"); li.classList.toggle("done", i < 5); li.classList.toggle("ok", i === 5); });
    lis[4].classList.add("ck");
    slots.forEach((s) => { s.dataset.s = "ok"; });
    for (const k in G.lit) { G.lit[k].el.style.strokeDashoffset = 0; G.lit[k].el.style.opacity = 1; }
    for (const d of T) { d.el.style.opacity = 0; d.tr.forEach((r) => { r.el.style.opacity = 0; }); }
  };

  let t = 0;
  const relayout = () => {
    if (!measure()) return;
    for (const k in cache) delete cache[k];
    for (const d of T) { d.last = {}; d.tr.forEach((r) => { r.last = {}; }); }
    if (reduce) still(); else render(t);
  };
  new ResizeObserver(relayout).observe(mf);
  document.fonts?.ready.then(relayout);

  if (reduce) { root.classList.add("m-still"); return; }

  // run only while on screen and the tab is visible
  let visible = false, raf = 0, last = 0;
  const frame = (now) => {
    raf = 0;
    if (!visible || document.hidden) { mf.classList.remove("run"); return; }
    t = (t + Math.min(100, now - (last || now))) % CYCLE;
    last = now;
    render(t);
    raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    const go = visible && !document.hidden;
    mf.classList.toggle("run", go);
    if (go && !raf) { last = 0; raf = requestAnimationFrame(frame); }
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { rootMargin: "80px 0px" }).observe(root);
  document.addEventListener("visibilitychange", kick);
}
