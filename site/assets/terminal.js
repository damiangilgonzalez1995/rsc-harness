// Mini terminals that feel alive: a window title that follows the script, a command typed with a
// live cursor, output that streams in (spinners, progress bars, typed answers), a status bar with
// a running clock, and smooth scrolling when the output outgrows the window.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, reduce ? 0 : ms));
const SPIN = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
const LINE_DELAY = 380, SPIN_MS = 1100, BAR_MS = 1400;
const typeDelay = (ch) => (ch === " " ? 80 : 26 + Math.random() * 44);
const CHECK = '<span class="t-ok">✓</span>';

/*
 * A script is { title?, foot?, prompt?, cmd, hint?, busy?, lines: [item] }.
 * An item is one of:
 *   "html"                         a plain line            [html, delayMs]  the same, with its own delay
 *   { k, v }                       a key / value row that wraps cleanly on small screens
 *   { spin, done?, mark?, ms? }    a spinner that resolves into a ✓ line
 *   { bar, done?, ms? }            a progress bar that fills, then resolves into a ✓ line
 *   { q, a }                       a question whose answer gets typed, then ticked
 * Any object item may also carry { delay } (ms before it appears) and { cls } (extra line class).
 */
const norm = (item) =>
  typeof item === "string" ? { html: item } : Array.isArray(item) ? { html: item[0], delay: item[1] } : item;

/** Rough length of one run in ms, so a tab's progress bar can match it. */
export function estimate(script) {
  let t = 300 + script.cmd.length * 52 + 420;
  for (const raw of script.lines) {
    const it = norm(raw);
    t += it.delay ?? LINE_DELAY;
    if (it.spin) t += it.ms ?? SPIN_MS;
    if (it.bar) t += it.ms ?? BAR_MS;
    if (it.q) t += 380 + String(it.a).length * 80 + 320;
  }
  return t;
}

/**
 * Plays scripts in a terminal body (a .term-body inside a .term window).
 * Returns play(script, { onStart }) — call it again to switch; the previous run stops.
 */
export function terminal(body) {
  const win = body.closest(".term") ?? body.parentElement;
  const titleEl = win.querySelector(".term-title") ?? win.querySelector(".term-top span");
  titleEl?.classList.add("term-title");

  let status = win.querySelector(".term-status");
  if (!status) {
    status = document.createElement("div");
    status.className = "term-status";
    status.setAttribute("aria-hidden", "true");
    status.innerHTML = '<span class="ts-state"><i></i><b>listo</b><em></em></span><span class="ts-hint"></span>';
    win.appendChild(status);
  }
  const stateEl = status.querySelector(".ts-state");
  const stateText = stateEl.querySelector("b");
  const clock = stateEl.querySelector("em");
  const hintEl = status.querySelector(".ts-hint");

  let run = 0, visible = false, t0 = 0, ticking = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.15 }).observe(body);
  // real timeout here (not sleep): with reduced motion sleep is 0 and this would spin
  const whenVisible = async () => { while (!visible) await new Promise((r) => setTimeout(r, 300)); };

  const setState = (mode, text) => {
    stateEl.dataset.mode = mode;
    stateText.textContent = text;
    clearInterval(ticking);
    if (mode === "idle") return;
    const tick = () => { clock.textContent = `${((performance.now() - t0) / 1000).toFixed(1)}s`; };
    tick();
    if (!reduce) ticking = setInterval(tick, 100);
  };

  const setTitle = (text) => {
    if (!titleEl || !text || titleEl.textContent === text) return;
    titleEl.classList.remove("swap");
    void titleEl.offsetWidth; // restart the swap animation
    titleEl.textContent = text;
    titleEl.classList.add("swap");
  };

  // Keep the newest line in view; fade the top edge once something has scrolled away.
  const follow = () => {
    const max = body.scrollHeight - body.clientHeight;
    body.classList.toggle("scrolled", max > 2);
    if (max > body.scrollTop + 1) body.scrollTo({ top: max, behavior: reduce ? "auto" : "smooth" });
  };
  const add = (cls, html = "") => {
    const line = document.createElement("div");
    line.className = `tl ${cls}`.trim();
    line.innerHTML = html;
    body.appendChild(line);
    follow();
    return line;
  };
  const resolve = (line, html) => {
    line.innerHTML = html;
    line.classList.add("tl-done");
    follow();
  };

  async function spinner(it, alive) {
    const line = add(`tl-spin ${it.cls ?? ""}`, `<span class="t-spin">${SPIN[0]}</span><span class="t-dim">${it.spin}</span>`);
    const glyph = line.firstChild;
    const end = performance.now() + (reduce ? 0 : it.ms ?? SPIN_MS);
    for (let f = 1; performance.now() < end; f++) {
      await sleep(80);
      if (!alive()) return false;
      glyph.textContent = SPIN[f % SPIN.length];
    }
    resolve(line, `<span class="t-spin">${it.mark ?? CHECK}</span><span>${it.done ?? it.spin}</span>`);
    return true;
  }

  async function progress(it, alive) {
    const line = add(`tl-bar ${it.cls ?? ""}`, `<span class="t-dim">${it.bar}</span><span class="bar"><i></i></span><span class="pct">0%</span>`);
    const fill = line.querySelector(".bar i"), pct = line.querySelector(".pct");
    const ms = reduce ? 0 : it.ms ?? BAR_MS;
    const start = performance.now();
    for (let p = 0; p < 1; ) {
      await sleep(60);
      if (!alive()) return false;
      p = ms ? Math.min(1, (performance.now() - start) / ms) : 1;
      // ease in-out with a small stall in the middle, like a real install
      const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      fill.style.width = `${e * 100}%`;
      pct.textContent = `${Math.round(e * 100)}%`;
    }
    await sleep(220);
    if (!alive()) return false;
    resolve(line, `<span class="t-spin">${CHECK}</span><span>${it.done ?? it.bar}</span>`);
    return true;
  }

  async function question(it, alive) {
    const line = add(`tl-q ${it.cls ?? ""}`, `<span class="t-q">?</span><span class="qq">${it.q}</span><span><span class="t-a"></span><span class="caret"></span></span>`);
    const answer = line.querySelector(".t-a");
    const mode = stateEl.dataset.mode, text = stateText.textContent;
    setState("typing", "tu turno");
    await sleep(380);
    for (const ch of String(it.a)) {
      if (!alive()) return false;
      answer.textContent += ch;
      await sleep(50 + Math.random() * 60);
    }
    await sleep(320);
    if (!alive()) return false;
    line.querySelector(".caret").remove();
    const mark = line.querySelector(".t-q");
    mark.textContent = "✓";
    mark.className = "t-ok";
    line.classList.add("tl-done");
    setState(mode, text);
    return true;
  }

  return async function play(script, { onStart } = {}) {
    const me = ++run;
    const alive = () => me === run;
    body.innerHTML = "";
    body.scrollTop = 0;
    body.classList.remove("scrolled");
    setTitle(script.title);
    hintEl.textContent = script.foot ?? "";
    setState("idle", "esperando");
    clock.textContent = "";
    await whenVisible();
    if (!alive()) return false;
    onStart?.();
    t0 = performance.now();

    const prompt = script.prompt ?? "$";
    const cmd = add("tl-cmd", `<span class="tp">${prompt}</span><span class="tc"></span><span class="caret"></span>`);
    const tc = cmd.querySelector(".tc");
    setState("typing", "escribiendo");
    await sleep(300);
    let hint = null;
    for (const ch of script.cmd) {
      if (!alive()) return false;
      tc.textContent += ch;
      if (script.hint && !hint && tc.textContent.length >= 2) hint = add("tl-hint", script.hint);
      await sleep(typeDelay(ch));
    }
    await sleep(420);
    if (!alive()) return false;
    hint?.remove();
    cmd.querySelector(".caret").remove();
    setState("busy", script.busy ?? "trabajando");

    for (const raw of script.lines) {
      const it = norm(raw);
      await sleep(it.delay ?? LINE_DELAY);
      if (!alive()) return false;
      let ok = true;
      if (it.spin) ok = await spinner(it, alive);
      else if (it.bar) ok = await progress(it, alive);
      else if (it.q) ok = await question(it, alive);
      else if (it.k) add(`tl-kv ${it.cls ?? ""}`, `<span class="tk">${it.k}</span><span>${it.v}</span>`);
      else add(it.cls ?? "", it.html);
      if (!ok) return false;
    }

    setState("idle", "listo");
    add("tl-cmd tl-end", `<span class="tp">${prompt}</span><span class="caret"></span>`);
    return alive();
  };
}

/** A terminal with tabs that cycle on their own; a click or the arrow keys pick one. */
export function tabbedTerminal(root, scripts) {
  const body = root.querySelector(".term-body");
  const tabs = [...root.querySelectorAll("[data-tab]")];
  const play = terminal(body);
  let token = 0;
  const show = async (k, manual = false) => {
    const me = ++token;
    const pause = manual ? 6000 : 2600;
    const script = scripts[tabs[k].dataset.tab];
    tabs.forEach((t, j) => {
      const on = j === k;
      t.classList.toggle("on", on);
      t.classList.remove("run");
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
    });
    tabs[k].style.setProperty("--dur", `${estimate(script) + pause}ms`);
    // on small screens the tabs are a horizontal strip: bring the active one into view
    const strip = tabs[k].parentElement;
    if (strip.scrollWidth > strip.clientWidth) {
      strip.scrollTo({ left: tabs[k].offsetLeft - strip.offsetLeft - 8, behavior: reduce ? "auto" : "smooth" });
    }
    const finished = await play(script, { onStart: () => tabs[k].classList.add("run") });
    if (!finished || me !== token || reduce) return;
    await sleep(pause);
    if (me === token) show((k + 1) % tabs.length);
  };
  tabs.forEach((t, k) => {
    t.addEventListener("click", () => show(k, true));
    t.addEventListener("keydown", (e) => {
      const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const n = (k + step + tabs.length) % tabs.length;
      tabs[n].focus();
      show(n, true);
    });
  });
  show(0);
}

/** A terminal that plays one script forever (once, when motion is reduced). */
export function loopTerminal(body, script, pause = 3500) {
  const play = terminal(body);
  (async () => {
    for (;;) {
      await play(script);
      if (reduce) return;
      await sleep(pause);
    }
  })();
}
