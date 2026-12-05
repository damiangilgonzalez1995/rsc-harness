// Memory: a 3D graph of the project's wiki (docs/wiki/) fed by a chat.
// Session 1 asks the agent to remember things; each one flies into the graph and is born as a page.
// Session 2 starts blank: the agent reads those pages back, and their path from index.md lights up.
// Adapted from the brain graph on the original rsc-harness site (MIT).

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = (ms) => pause(reduce ? 0 : ms);
const TAU = Math.PI * 2;
const easeBack = (t) => { const c = 1.7, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };
const ease = (k, dt, tau) => k * (1 - Math.exp(-dt / tau));
const turn = (from, to) => { let d = (to - from) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hexA = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
};
const FONT = "11px 'Geist Mono', ui-monospace, Menlo, monospace";

const CL = [
  { name: "decisiones", col: "#28e1ff", pages: ["decisiones.md", "log.md", "gaps.md"] },
  { name: "stack", col: "#7fd4ff", pages: ["stack/postgres.md", "stack/nextjs.md", "stack/deploy.md"] },
  { name: "specs", col: "#9d8cff", pages: ["specs/login.md", "specs/csv-export.md", "specs/pagos.md"] },
  { name: "adr", col: "#c6a8ff", pages: ["adr/0001-sesiones.md", "adr/0002-colas.md"] },
  { name: "glosario", col: "#5ef2c6", pages: ["glosario.md"] },
  { name: "producto", col: "#dfe6f2", pages: ["producto/precios.md", "producto/usuarios.md"] },
  { name: "raw", col: "#5e687c", pages: ["raw/reunion-10-09.md", "raw/entrevista-ana.md"] },
];
const INBOX = ["inbox/notas-llamada.pdf", "inbox/precios-v3.xlsx", "inbox/daily-10-11.txt", "inbox/contrato.docx", "inbox/errores-api.log", "inbox/roadmap-q4.md"];

// one soft radial sprite per colour: cheap bloom with additive blending
const sprites = new Map();
function sprite(col) {
  let c = sprites.get(col);
  if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, hexA(col, 0.85)); gr.addColorStop(0.22, hexA(col, 0.32)); gr.addColorStop(1, hexA(col, 0));
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  sprites.set(col, c);
  return c;
}

export function mountBrain(root) {
  const cv = root.querySelector("canvas");
  const c2 = cv.getContext("2d");
  const $ = (s) => root.querySelector(s);
  const feed = $(".brain-feed"), tip = $(".brain-tip"), pagesEl = $(".b-pages"), linksEl = $(".b-links");
  const small = innerWidth < 620;
  const GROW = reduce ? 1 : 950;
  const R = Math.random;
  const g = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };

  const nodes = [], links = [];
  let started = false;
  const add = (n, parent, t0) => {
    Object.assign(n, { parent: parent || null, adj: [], deg: 0, ph: R() * TAU, t0: t0 ?? (reduce ? -1e9 : Infinity), cur: { x: n.x, y: n.y, z: n.z } });
    nodes.push(n);
    return n;
  };
  const link = (a, b) => { const l = { a, b, ph: R(), lit: -1e9 }; links.push(l); a.adj.push(l); b.adj.push(l); a.deg++; b.deg++; return l; };
  const edge = (a, b) => a.adj.find((l) => l.a === b || l.b === b);

  // the wiki: index.md, one hub per folder, pages around it
  const hub = add({ x: 0, y: 0, z: 0, r: 7, label: "index.md", col: "#28e1ff", hub: true });
  CL.forEach((cl, i) => {
    const t = (i / CL.length) * TAU, p = Math.acos(2 * ((i + 0.5) / CL.length) - 1);
    const cx = Math.sin(p) * Math.cos(t) * 1.05, cy = Math.cos(p) * 0.9, cz = Math.sin(p) * Math.sin(t) * 1.05;
    const h = add({ x: cx, y: cy, z: cz, r: 5, label: cl.name + "/", col: cl.col, hub: true, ci: i }, hub);
    link(hub, h); cl.h = h; cl.members = [h];
    const count = small ? 18 + Math.floor(R() * 10) : 40 + Math.floor(R() * 20);
    for (let k = 0; k < count; k++) {
      const named = cl.pages[k];
      const parent = k % 3 === 0 ? h : cl.members[Math.floor(R() * cl.members.length)];
      const n = add({ x: cx + g() * 0.22, y: cy + g() * 0.22, z: cz + g() * 0.22, r: named ? 3 : 1.5 + R() * 1.2, label: named || `${cl.name}/nota-${k + 1}.md`, col: cl.col }, parent);
      link(parent, n); cl.members.push(n);
      if (R() < 0.12) { const o = CL[Math.floor(R() * CL.length)]; if (o.members) link(n, o.members[Math.floor(R() * o.members.length)]); }
    }
  });
  $(".brain-legend").innerHTML = CL.map((cl) => `<span><i style="background:${cl.col}"></i>${cl.name}</span>`).join("");

  // dust far behind the graph: parallax gives the space its depth
  const stars = Array.from({ length: small ? 110 : 240 }, () => {
    const t = R() * TAU, p = Math.acos(2 * R() - 1), r = 1.9 + R() * 1.3;
    return { x: r * Math.sin(p) * Math.cos(t), y: r * Math.cos(p) * 0.75, z: r * Math.sin(p) * Math.sin(t), ph: R() * TAU, s: 0.4 + R() * 0.6 };
  });

  // big bang: index.md first, then every page grows out of the one it links from
  function birth(now) {
    started = true;
    if (reduce) { nodes.forEach((n) => { n.t0 = -1e9; }); return; }
    for (const n of nodes) {
      if (n.t0 !== Infinity) continue;
      if (!n.parent) n.t0 = now + 150;
      else if (n.hub) n.t0 = n.parent.t0 + 260 + n.ci * 120;
      else n.t0 = Math.min(now + 4200, n.parent.t0 + 140 + R() * 650);
    }
  }

  let W = 0, H = 0, dirty = true;
  const size = () => {
    const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; c2.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = true; kick();
  };

  // camera
  const AUTO = reduce ? 0 : 0.00013;               // rad per ms, the original's slow spin
  let ry = 0.4, rx = -0.22, vel = AUTO, zoom = reduce ? 1 : 0.7, zoomT = 1;
  let drag = null, focus = null, mx = -1, my = -1, hover = null;
  let awake = 1, awakeT = 1, dim = 0, dimT = 0, holdUntil = 0, busyUntil = 0;

  cv.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, ry, rx, lx: e.clientX, lt: performance.now() }; focus = null; cv.setPointerCapture(e.pointerId); kick(); });
  cv.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    if (drag) {
      const t = performance.now();
      ry = drag.ry + (e.clientX - drag.x) * 0.006; rx = clamp(drag.rx + (e.clientY - drag.y) * 0.004, -1.2, 1.2);
      if (t > drag.lt) vel = clamp(((e.clientX - drag.lx) * 0.006) / (t - drag.lt), -0.004, 0.004);
      drag.lx = e.clientX; drag.lt = t;
    }
    dirty = true; kick();
  });
  const release = () => { drag = null; if (reduce) vel = 0; };
  cv.addEventListener("pointerup", release);
  cv.addEventListener("pointercancel", release);
  cv.addEventListener("pointerleave", () => { mx = -1; hover = null; tip.style.opacity = 0; dirty = true; kick(); });

  const log = (text) => {
    const line = document.createElement("div"); line.className = "new"; line.textContent = text; feed.prepend(line);
    setTimeout(() => line.classList.remove("new"), 1400);
    while (feed.children.length > 4) feed.lastChild.remove();
  };
  const flash = () => { root.classList.remove("pulse"); void root.offsetWidth; root.classList.add("pulse"); };

  // documents from the inbox fly in and become pages
  const flying = []; let inboxI = 0;
  const spawn = () => {
    if (nodes.length > (small ? 260 : 520)) return;
    const cl = CL[Math.floor(R() * (CL.length - 1))], target = cl.members[Math.floor(R() * cl.members.length)];
    const a = R() * TAU;
    flying.push({ x: Math.cos(a) * 2.4, y: (R() - 0.5) * 1.6, z: Math.sin(a) * 2.4, t: 0, target, cl, name: INBOX[inboxI++ % INBOX.length] });
  };
  const arrive = (f, now) => {
    const label = f.cl.name + "/" + f.name.replace("inbox/", "").replace(/\.\w+$/, ".md");
    const n = add({ x: f.target.x + g() * 0.12, y: f.target.y + g() * 0.12, z: f.target.z + g() * 0.12, r: 2.4, label, col: f.cl.col }, f.target, now);
    n.ring = now; link(f.target, n); f.cl.members.push(n);
    log(`${f.name}  →  wiki/${label}`);
  };

  function proj(p) {
    const cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx);
    let x = p.x * cy - p.z * sy, z = p.x * sy + p.z * cy;
    const y = p.y * cx - z * sx; z = p.y * sx + z * cx;
    const base = Math.min(W, H) * 0.29, d = 3.4, s = base * zoom * d / (d - z);
    return [W / 2 + x * s, H / 2 + y * s, z, s / base];
  }
  const find = (label) => nodes.find((x) => x.label === label);
  const faceTo = (n, ms) => { if (reduce) return; focus = { ry: Math.atan2(n.x, n.z), until: performance.now() + ms }; };

  // recall: a comet runs index.md → folder → page, lighting every link it crosses
  const trails = [];
  const SEG = reduce ? 0 : 300;
  function trace(label) {
    const n = find(label); if (!n) return;
    const path = []; for (let p = n; p; p = p.parent) path.unshift(p);
    const now = performance.now();
    trails.push({ path, t0: now });
    dimT = 1; zoomT = 1.08; holdUntil = Math.max(holdUntil, now + path.length * SEG + 4200);
    busyUntil = Math.max(busyUntil, holdUntil + 600);
    if (n !== hub) faceTo(n, 2400);
    dirty = true; kick();
  }

  const api = {
    // where a page is on screen; a page that does not exist yet lands on its folder
    screenOf(label, clusterName) {
      const cl = CL.find((c) => c.name === clusterName);
      const n = find(label) || (cl && cl.h); if (!n || !W) return null;
      const r = cv.getBoundingClientRect(), p = proj(n.cur);
      return [r.left + p[0], r.top + p[1]];
    },
    focus(label, clusterName) {
      const cl = CL.find((c) => c.name === clusterName);
      const n = find(label) || (cl && cl.h); if (n) faceTo(n, 2600);
      zoomT = 1.06; holdUntil = Math.max(holdUntil, performance.now() + 2600); kick();
    },
    learn(label, clusterName) {
      const cl = CL.find((c) => c.name === clusterName) || CL[0];
      const now = performance.now();
      let n = find(label);
      if (!n) {
        n = add({ x: cl.h.x + g() * 0.16, y: cl.h.y + g() * 0.16, z: cl.h.z + g() * 0.16, r: 3.4, label, col: cl.col }, cl.h, started ? now : undefined);
        link(cl.h, n); cl.members.push(n);
        for (let k = 0; k < 3; k++) {
          const m = add({ x: n.x + g() * 0.09, y: n.y + g() * 0.09, z: n.z + g() * 0.09, r: 1.6, label: label.replace(".md", "") + "#" + (k + 1), col: cl.col }, n, started ? now + 380 + k * 160 : undefined);
          link(n, m);
        }
      } else if (started) n.t0 = Math.min(n.t0, now);
      n.r = Math.max(n.r, 3.4); n.ring = now; n.boom = now; n.tag = now; n.hot = now;
      faceTo(n, 2200); zoomT = 1.1; holdUntil = Math.max(holdUntil, now + 2200); busyUntil = Math.max(busyUntil, now + 3600);
      log(`chat  →  wiki/${label}`); flash(); dirty = true; kick();
    },
    trace,
    recall(labels) { labels.forEach((l, i) => setTimeout(() => trace(l), reduce ? 0 : i * 520)); },
    // the night between sessions: the graph dims and slows; the morning wakes it from index.md
    sleep() { awakeT = 0.22; root.classList.add("asleep"); busyUntil = performance.now() + 1200; kick(); },
    wake() {
      const now = performance.now();
      awakeT = 1; root.classList.remove("asleep");
      hub.ring = now; CL.forEach((cl, i) => { cl.h.ring = now + 180 + i * 90; });
      busyUntil = now + 2400; kick();
    },
  };

  function frame(now, dt) {
    // camera
    if (!drag) {
      if (focus && now < focus.until) { ry += ease(turn(ry, focus.ry), dt, 420); vel = AUTO * awake; }
      else { focus = null; vel += ease(AUTO * (0.25 + 0.75 * awake) - vel, dt, 1100); ry += vel * dt; }
      if (!reduce) rx += ease(-0.22 + Math.sin(now / 6500) * 0.12 - rx, dt, 900);
    }
    if (now > holdUntil) { dimT = 0; zoomT = 1; }
    if (reduce) { zoom = zoomT; awake = awakeT; dim = dimT; }
    else { zoom += ease(zoomT - zoom, dt, 650); awake += ease(awakeT - awake, dt, 500); dim += ease(dimT - dim, dt, 400); }
    if (!reduce && started && awakeT === 1 && now - lastSpawn > 2600) { spawn(); lastSpawn = now; }

    // positions: each node grows out of its parent, then floats a little
    const wob = reduce ? 0 : 0.012;
    let nVis = 0;
    for (const n of nodes) {
      n.vis = now >= n.t0;
      if (!n.vis) continue;
      nVis++;
      const e = n.parent ? easeBack(clamp((now - n.t0) / GROW, 0, 1)) : 1;
      const P = n.parent ? n.parent.cur : n;
      const fx = n.x + Math.sin(now / 1700 + n.ph) * wob, fy = n.y + Math.cos(now / 2100 + n.ph) * wob;
      n.cur.x = P.x + (fx - P.x) * e; n.cur.y = P.y + (fy - P.y) * e; n.cur.z = P.z + (n.z - P.z) * e;
    }

    c2.clearRect(0, 0, W, H);
    const P = new Map();
    for (const n of nodes) if (n.vis) P.set(n, proj(n.cur));

    // dust
    for (const s of stars) {
      const [x, y, z, k] = proj(s);
      if (z > 2.4 || x < 0 || x > W || y < 0 || y > H) continue;
      const a = (0.1 + 0.32 * s.s * (0.6 + 0.4 * Math.sin(now / 900 + s.ph))) * clamp((z + 3) / 4, 0.2, 1) * (0.5 + 0.5 * awake);
      c2.fillStyle = `rgba(170,225,255,${a.toFixed(3)})`;
      const d = Math.max(0.6, s.s * 1.3 * k); c2.fillRect(x - d / 2, y - d / 2, d, d);
    }

    // links, coloured by the page they lead to, faded with depth
    const LIT = 4200, hot = [];
    let lVis = 0;
    c2.lineWidth = 1;
    for (const l of links) {
      const A = P.get(l.a), B = P.get(l.b);
      if (!A || !B) continue;
      lVis++;
      const lit = now - l.lit < LIT, hov = hover && (l.a === hover.n || l.b === hover.n);
      if (lit || hov) { hot.push(l); continue; }
      const alpha = (0.04 + 0.2 * clamp(((A[2] + B[2]) / 2 + 1.4) / 2.8, 0, 1)) * awake * (1 - 0.7 * dim);
      c2.strokeStyle = hexA(l.b.col, alpha);
      c2.beginPath(); c2.moveTo(A[0], A[1]); c2.lineTo(B[0], B[1]); c2.stroke();
      if (!reduce && (l.a.hub || l.b.hub)) {
        const t = (now / 2400 + l.ph) % 1; c2.fillStyle = `rgba(170,240,255,${(0.75 * awake * (1 - 0.6 * dim)).toFixed(2)})`;
        c2.fillRect(A[0] + (B[0] - A[0]) * t - 1, A[1] + (B[1] - A[1]) * t - 1, 2, 2);
      }
    }
    if (hot.length) {
      c2.globalCompositeOperation = "lighter";
      for (const l of hot) {
        const A = P.get(l.a), B = P.get(l.b);
        const q = now - l.lit < LIT ? 1 - (now - l.lit) / LIT : 0.6;
        c2.strokeStyle = `rgba(120,235,255,${(0.25 * q).toFixed(3)})`; c2.lineWidth = 5;
        c2.beginPath(); c2.moveTo(A[0], A[1]); c2.lineTo(B[0], B[1]); c2.stroke();
        c2.strokeStyle = `rgba(220,250,255,${(0.9 * q).toFixed(3)})`; c2.lineWidth = 1.4;
        c2.beginPath(); c2.moveTo(A[0], A[1]); c2.lineTo(B[0], B[1]); c2.stroke();
      }
      c2.lineWidth = 1; c2.globalCompositeOperation = "source-over";
    }

    // nodes, back to front
    const order = nodes.filter((n) => n.vis).sort((a, b) => P.get(a)[2] - P.get(b)[2]);
    let best = 14; hover = null;
    const near = hover0 ? new Set(hover0.n.adj.map((l) => (l.a === hover0.n ? l.b : l.a))) : null;
    for (const n of order) {
      const [x, y, z, k] = P.get(n);
      const fresh = clamp(1 - (now - n.t0) / 1700, 0, 1);
      const boom = n.boom ? clamp(1 - (now - n.boom) / 1800, 0, 1) : 0;
      const isHot = n.hot && now - n.hot < LIT + 800;
      const r = (n.r + Math.min(3, n.deg * 0.15)) * k * (1 + Math.max(fresh * 0.8, boom * (n.hub ? 0.7 : 1.8)));
      if (!Number.isFinite(x) || !Number.isFinite(y) || !(r > 0)) continue;
      const lift = isHot || boom || n === hover0?.n || near?.has(n) ? 1 : 0;
      const a = (0.3 + 0.7 * clamp((z + 1.4) / 2.8, 0, 1)) * (lift ? 1 : awake * (1 - 0.72 * dim));
      if (n.hub || fresh > 0.05 || boom || isHot) {
        const s = r * (n.hub ? 6 : 9) * (1 + boom * (n.hub ? 0.3 : 1));
        c2.globalCompositeOperation = "lighter"; c2.globalAlpha = clamp(a * (n.hub ? 0.55 : 0.4) + boom * 0.6 + (isHot ? 0.35 : 0), 0, 1);
        c2.drawImage(sprite(n.col), x - s / 2, y - s / 2, s, s);
        c2.globalCompositeOperation = "source-over";
      }
      c2.globalAlpha = a; c2.fillStyle = n.col; c2.beginPath(); c2.arc(x, y, Math.max(0.8, r), 0, TAU); c2.fill();
      if (fresh > 0.05 || boom) { c2.globalAlpha = Math.max(fresh, boom) * 0.9; c2.fillStyle = "#ffffff"; c2.beginPath(); c2.arc(x, y, Math.max(0.6, r * 0.55), 0, TAU); c2.fill(); }
      c2.globalAlpha = 1;
      if (n.ring && now >= n.ring && now - n.ring < 2600) {
        const q = (now - n.ring) / 2600;
        c2.lineWidth = 1.5;
        for (const off of [0, 0.22]) {
          const qq = q - off; if (qq < 0) continue;
          c2.strokeStyle = hexA(n.col, (1 - qq) * 0.9); c2.beginPath(); c2.arc(x, y, r + 5 + (reduce ? 4 : qq * (n === hub ? 60 : 30)), 0, TAU); c2.stroke();
        }
        c2.lineWidth = 1;
      }
      if (mx >= 0) { const dd = Math.hypot(mx - x, my - y); if (dd < best) { best = dd; hover = { n, x, y }; } }
      if (n.hub && k > 0.85 && !n.tagOn) {
        c2.font = FONT; c2.fillStyle = `rgba(234,238,246,${(a * 0.85).toFixed(2)})`; c2.fillText(n.label, x + r + 6, y + 4);
      }
      n.sx = x; n.sy = y; n.sr = r;
    }

    // comets of recall
    for (let i = trails.length - 1; i >= 0; i--) {
      const tr = trails[i], segs = tr.path.length - 1, el = Math.max(0, now - tr.t0);   // rAF time can trail performance.now()
      const idx = SEG && Number.isFinite(el) ? Math.min(segs, Math.floor(el / SEG)) : segs;
      for (let s = 0; s < idx; s++) { const l = edge(tr.path[s], tr.path[s + 1]); if (l) l.lit = now; }
      const end = tr.path[segs];
      if (idx >= segs) {
        if (!tr.done) { tr.done = true; end.ring = now; end.boom = now; end.hot = now; end.tag = now; tr.path.forEach((p) => { p.hot = now; }); }
        if (el > segs * SEG + 300) trails.splice(i, 1);
        continue;
      }
      const A = tr.path[idx], B = tr.path[idx + 1];
      if (!A || !B || !A.vis || !B.vis) continue;
      const u = (el - idx * SEG) / SEG, x = A.sx + (B.sx - A.sx) * u, y = A.sy + (B.sy - A.sy) * u;
      c2.globalCompositeOperation = "lighter";
      c2.drawImage(sprite("#28e1ff"), x - 22, y - 22, 44, 44);
      c2.fillStyle = "#ffffff"; c2.beginPath(); c2.arc(x, y, 2.4, 0, TAU); c2.fill();
      c2.globalCompositeOperation = "source-over";
    }

    // name tags for the pages the chat just touched
    c2.font = FONT;
    for (const n of order) {
      n.tagOn = false;
      if (!n.tag || now - n.tag > 3800 || !(n.sr > 0)) continue;
      const q = (now - n.tag) / 3800, a = q < 0.08 ? q / 0.08 : q > 0.75 ? (1 - q) / 0.25 : 1;
      const tw = c2.measureText(n.label).width, px = clamp(n.sx + 14, 4, W - tw - 16), py = n.sy - 16 - (1 - a) * 6;
      c2.globalAlpha = a;
      c2.strokeStyle = hexA(n.col, 0.7); c2.beginPath(); c2.moveTo(n.sx, n.sy); c2.lineTo(px, py + 4); c2.stroke();
      c2.fillStyle = "rgba(6,7,12,0.82)"; c2.fillRect(px - 2, py - 9, tw + 14, 18);
      c2.strokeStyle = hexA(n.col, 0.55); c2.strokeRect(px - 2 + 0.5, py - 9 + 0.5, tw + 13, 17);
      c2.fillStyle = "#eaf6ff"; c2.fillText(n.label, px + 5, py + 4);
      c2.globalAlpha = 1; n.tagOn = true;
    }

    // inbox documents flying in
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i]; f.t += dt / 1400; const e = 1 - Math.pow(1 - Math.min(1, f.t), 3);
      const tg = f.target.cur;
      const p = { x: f.x + (tg.x - f.x) * e, y: f.y + (tg.y - f.y) * e, z: f.z + (tg.z - f.z) * e };
      const [x, y] = proj(p), [x0, y0] = proj({ x: f.x, y: f.y, z: f.z });
      const gr = c2.createLinearGradient(x0, y0, x, y); gr.addColorStop(0, "rgba(255,214,120,0)"); gr.addColorStop(1, "rgba(255,214,120,0.45)");
      c2.strokeStyle = gr; c2.beginPath(); c2.moveTo(x0, y0); c2.lineTo(x, y); c2.stroke();
      c2.globalCompositeOperation = "lighter"; c2.drawImage(sprite("#ffd678"), x - 12, y - 12, 24, 24); c2.globalCompositeOperation = "source-over";
      c2.fillStyle = "#ffd678"; c2.fillRect(x - 3, y - 4, 6, 8);
      if (f.t >= 1) { arrive(f, now); flying.splice(i, 1); }
    }

    if (hover) { tip.textContent = hover.n.label; tip.style.left = hover.x + "px"; tip.style.top = hover.y + "px"; tip.style.opacity = 1; } else tip.style.opacity = 0;
    hover0 = hover;
    pagesEl.textContent = nVis; linksEl.textContent = lVis;
  }

  // run only while on screen and the tab is visible; under reduced motion, draw only when something changed
  let visible = false, raf = 0, last = 0, lastSpawn = 0, hover0 = null;
  const loop = (now) => {
    raf = 0;
    if (!visible || document.hidden || !W) return;
    const dt = Math.min(48, now - (last || now)); last = now;
    if (!started) birth(now);
    frame(now, dt);
    if (reduce && !dirty && !drag && now > busyUntil) return;
    dirty = false;
    raf = requestAnimationFrame(loop);
  };
  function kick() { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }, { threshold: 0.05 }).observe(cv);
  document.addEventListener("visibilitychange", kick);
  size(); new ResizeObserver(size).observe(cv);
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
    if (!reduce) { for (const ch of s.you) { typing.textContent += ch; await pause(26); } await pause(350); }
    typing.textContent = "";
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
      box.innerHTML = ""; box.classList.remove("out");
    }
  })();
}
