// Screenshots: full-page PNGs of local pages at common widths (360, 768, 1366, 1920) in the light
// and dark themes, with real device emulation (a plain headless window can't be narrower than about 500 px).
// Also reports pages wider than the screen. No external pages; start the local server first.
//
//   node scripts/screenshots.mjs <name>=<path> [...]   (QA_BASE_URL, default http://localhost:3100)
//   QA_WIDTHS=360,1366 QA_THEMES=light node scripts/screenshots.mjs home=/
//   QA_STORAGE='{"munshi-cart": [...]}' sets browser storage first (a cart, saved items).
//   QA_PERF=1 also prints LCP and CLS under slow-4G / 4x CPU (Lighthouse-like, not Lighthouse).
//   QA_EVAL='<expression>' also prints that expression's value for each page (for measuring).
// Output: .qa/screens/<name>-<width>-<theme>.png
import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const base = process.env.QA_BASE_URL || "http://localhost:3100";
const executable = process.env.QA_BROWSER || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const widths = (process.env.QA_WIDTHS || "360,768,1366,1920").split(",").map(Number);
const themes = (process.env.QA_THEMES || "light,dark").split(",");
const pages = process.argv.slice(2).map((arg) => arg.split(/=(.*)/s)).filter(([name, url]) => name && url?.startsWith("/"));
if (!pages.length) throw new Error("Give pages as name=/path");

const out = path.resolve(".qa", "screens");
const profile = path.resolve(".qa", `edge-shots-${Date.now()}`);
await mkdir(out, { recursive: true });
await mkdir(profile, { recursive: true });
const browser = spawn(executable, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-background-networking", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { windowsHide: true, stdio: "ignore" });
let socket;
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]; } catch { await delay(100); }
  }
  if (!port) throw new Error("The browser did not start");
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let nextId = 0;
  const pending = new Map();
  const events = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    } else if (message.method && events.has(message.method)) events.get(message.method)(message.params);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const loaded = () => new Promise((resolve) => events.set("Page.loadEventFired", resolve));
  await send("Page.enable");
  await send("Runtime.enable");
  // QA_PERF=1: Lighthouse-like mobile conditions (slow 4G, 4x CPU slowdown) and the page's own largest-element time
  // (LCP) and layout shift (CLS), read from the browser's performance timeline. Not Lighthouse itself.
  const perf = process.env.QA_PERF === "1";
  if (perf) {
    await send("Network.enable");
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
    await send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await send("Page.addScriptToEvaluateOnNewDocument", { source: `window.__perf={lcp:0,el:"",cls:0};new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__perf.lcp=e.startTime;window.__perf.el=e.element?(e.element.tagName+"."+(e.element.className&&e.element.className.baseVal===undefined?e.element.className:"")).slice(0,80):""}}).observe({type:"largest-contentful-paint",buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries()){if(!e.hadRecentInput)window.__perf.cls+=e.value}}).observe({type:"layout-shift",buffered:true});` });
  }
  const problems = [];
  for (const theme of themes) {
    for (const width of widths) {
      const mobile = width < 768;
      await send("Emulation.setDeviceMetricsOverride", { width, height: mobile ? 780 : width >= 1900 ? 1080 : 768, deviceScaleFactor: 1, mobile });
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
      for (const [name, url] of pages) {
        // The site's head script reads the stored choice first, so set it on the origin before loading.
        await send("Page.navigate", { url: `${base}/robots.txt` });
        await delay(300);
        await send("Runtime.evaluate", { expression: `localStorage.setItem("munshi-theme", ${JSON.stringify(theme)})` });
        // QA_STORAGE: more browser storage for the page (for example a cart), as a JSON object of key → value.
        if (process.env.QA_STORAGE) {
          for (const [key, value] of Object.entries(JSON.parse(process.env.QA_STORAGE))) {
            await send("Runtime.evaluate", { expression: `localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(typeof value === "string" ? value : JSON.stringify(value))})` });
          }
        }
        const done = loaded();
        await send("Page.navigate", { url: base + url });
        await Promise.race([done, delay(20_000)]);
        await delay(1200);
        const { result } = await send("Runtime.evaluate", { expression: "JSON.stringify({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })", returnByValue: true });
        const size = JSON.parse(result.value);
        if (size.w > width + 1) {
          // The outermost elements that reach past the screen's right edge (class names only).
          const { result: wide } = await send("Runtime.evaluate", { returnByValue: true, expression: `JSON.stringify([...document.querySelectorAll("body *")].filter(e => e.getBoundingClientRect().right > ${width} + 1 && !(e.parentElement && e.parentElement.getBoundingClientRect().right > ${width} + 1)).slice(0, 5).map(e => e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "") + " " + Math.round(e.getBoundingClientRect().right) + "px"))` });
          problems.push(`${name} ${width}px ${theme}: page is ${size.w}px wide (${JSON.parse(wide.value).join(", ")})`);
        }
        if (perf) {
          await delay(4000);
          const { result: value } = await send("Runtime.evaluate", { expression: "JSON.stringify(window.__perf)", returnByValue: true });
          const p = JSON.parse(value.value);
          const { result: nav } = await send("Runtime.evaluate", { expression: "Math.round(performance.getEntriesByType(\"navigation\")[0].responseStart)", returnByValue: true });
          console.log(`PERF ${name} ${width}px ${theme}: LCP ${Math.round(p.lcp)} ms (${p.el}), CLS ${p.cls.toFixed(3)}, server response ${nav.value} ms`);
        }
        if (process.env.QA_EVAL) {
          const { result: value } = await send("Runtime.evaluate", { expression: process.env.QA_EVAL, returnByValue: true });
          console.log(`${name} ${width}px ${theme}:`, JSON.stringify(value.value));
        }
        const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.min(size.h, 6000), scale: 1 } });
        const file = path.join(out, `${name}-${width}-${theme}.png`);
        await writeFile(file, Buffer.from(shot.data, "base64"));
        console.log(file);
      }
    }
  }
  console.log(problems.length ? `Overflow:\n${problems.join("\n")}` : "No horizontal overflow.");
} finally {
  socket?.close();
  browser.kill();
  await delay(500);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
