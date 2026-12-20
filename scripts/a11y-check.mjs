// Keyboard and accessibility checks in a real browser (headless Edge, the DevTools protocol; no packages).
// For each page: every <img> has an alt attribute; Tab reaches the given controls and each shows a visible focus ring;
// optionally the carousel: Enter on "Next" changes the slide, banners rotate by themselves only without reduced motion.
//   node scripts/a11y-check.mjs   (QA_BASE_URL, default http://localhost:3100; start the server first)
// Prints one line per check and "ALL PASSED" or the failures. No external pages.
import { spawn } from "node:child_process";
import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const base = process.env.QA_BASE_URL || "http://localhost:3100";
const executable = process.env.QA_BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const PAGES = [
  { name: "homepage banners", url: "/?promo_mock=3", targets: [".promo-arrow", ".promo-dot", ".deals-chip"], carousel: true },
  { name: "Deals filters", url: "/deals", targets: ['select[name="family"]', 'select[name="min"]', 'select[name="sort"]', 'input[name="soon"]', 'input[name="bulk"]', ".deals-filters button"] },
];

const profile = path.resolve(".qa", `edge-a11y-${Date.now()}`);
await mkdir(profile, { recursive: true });
const browser = spawn(executable, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
const failures = [];
const ok = (cond, text) => { console.log(`${cond ? "PASS" : "FAIL"}  ${text}`); if (!cond) failures.push(text); };
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) { try { port = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; } catch { await delay(100); } }
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let id = 0; const pending = new Map(); const events = new Map();
  socket.onmessage = (e) => { const m = JSON.parse(String(e.data)); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } else if (m.method && events.has(m.method)) events.get(m.method)(m.params); };
  const send = (method, params = {}) => new Promise((resolve) => { const n = ++id; pending.set(n, resolve); socket.send(JSON.stringify({ id: n, method, params })); });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  const open = async (url, reduced) => {
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
    const loaded = new Promise((resolve) => events.set("Page.loadEventFired", resolve));
    await send("Page.navigate", { url: base + url });
    await Promise.race([loaded, delay(20_000)]);
    await delay(1500);
  };
  const tab = () => send("Input.dispatchKeyEvent", { type: "keyDown", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }).then(() => send("Input.dispatchKeyEvent", { type: "keyUp", key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 }));
  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });

  for (const page of PAGES) {
    await open(page.url, false);
    const images = await evaluate(`JSON.stringify([...document.images].filter(i => !i.hasAttribute("alt")).map(i => i.src.slice(0, 80)))`);
    ok(JSON.parse(images).length === 0, `${page.name}: every picture has alt text ${images === "[]" ? "" : images}`);
    // Tab through the page and record, for each target, whether it was focused and showed a focus ring.
    const seen = Object.fromEntries(page.targets.map((t) => [t, { focused: false, ring: false }]));
    for (let i = 0; i < 160; i++) {
      await tab();
      const info = JSON.parse(await evaluate(`(() => { const e = document.activeElement; if (!e || e === document.body) return "null";
        const s = getComputedStyle(e); const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== "none");
        return JSON.stringify({ matches: ${JSON.stringify(page.targets)}.filter(t => e.matches(t)), ring }); })()`) || "null");
      if (info) for (const t of info.matches) { seen[t].focused = true; seen[t].ring ||= info.ring; }
      if (Object.values(seen).every((v) => v.focused && v.ring)) break;
    }
    for (const [t, v] of Object.entries(seen)) ok(v.focused && v.ring, `${page.name}: Tab reaches ${t}${v.focused ? (v.ring ? " with a visible focus ring" : " but shows NO focus ring") : " (never focused)"}`);

    if (page.carousel) {
      const active = `(() => { const c = document.querySelector(".promo-main"); return c ? [...c.querySelectorAll(".promo-item")].findIndex(i => i.classList.contains("active")) : -1; })()`;
      // Enter on "Next" moves to the next slide.
      await evaluate(`document.querySelector(".promo-main").dispatchEvent(new MouseEvent("mouseenter"))`);
      const before = await evaluate(active);
      await evaluate(`document.querySelector(".promo-main .promo-arrow.next").focus()`);
      await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, text: "\r" });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await delay(300);
      const after = await evaluate(active);
      ok(after === (before + 1) % 3, `homepage banners: Enter on the Next arrow shows the next slide (${before} -> ${after})`);
      // Rotation by itself: yes without reduced motion (mouse away, nothing focused), no with it.
      for (const reduced of [false, true]) {
        await open(page.url, reduced);
        const start = await evaluate(active);
        await delay(7500);
        const moved = (await evaluate(active)) !== start;
        ok(reduced ? !moved : moved, `homepage banners: ${reduced ? "with reduced motion they stay still" : "without reduced motion they rotate by themselves"}`);
      }
    }
  }
  console.log(failures.length ? `\n${failures.length} FAILED` : "\nALL PASSED");
} finally {
  socket?.close();
  browser.kill();
  await delay(500);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
