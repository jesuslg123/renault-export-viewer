// Opens index.html in headless Chrome and checks it with the invented export. No dependencies: Node 22 and Chrome.
//   node tests/run.mjs [screenshot folder]
import {spawn} from "node:child_process";
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {pathToFileURL} from "node:url";

const chrome = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(p => p && existsSync(p));
if (!chrome) throw new Error("Chrome not found: set CHROME to its path.");
const wait = ms => new Promise(r => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), "viewer-")), page = pathToFileURL(join(import.meta.dirname, "..", "index.html")).href;
const browser = spawn(chrome, ["--headless", "--disable-gpu", "--no-sandbox", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"],
  {stdio: "ignore", env: {...process.env, TZ: "Europe/Madrid"}});
let failed = 0;
try {
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await wait(100);
  await wait(200);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === "page");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => socket.onopen = r);
  const waiting = {}, requests = [], errors = [];
  let id = 0, loaded = () => {}, dialog = null, accept = false;
  const send = (method, params = {}) => new Promise((done, fail) => { waiting[++id] = [done, fail]; socket.send(JSON.stringify({id, method, params})); });
  socket.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) { const [done, fail] = waiting[d.id]; d.error ? fail(new Error(d.error.message)) : done(d.result); }
    if (d.method === "Page.loadEventFired") loaded();
    if (d.method === "Page.javascriptDialogOpening") { dialog = d.params.message; send("Page.handleJavaScriptDialog", {accept}); }
    if (d.method === "Network.requestWillBeSent") requests.push(d.params.request.url);
    if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  for (const domain of ["Page", "Runtime", "Network"]) await send(`${domain}.enable`);

  const run = async code => {
    const r = await send("Runtime.evaluate", {expression: `(async () => {${code}})()`, awaitPromise: true, returnByValue: true});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const helpers = `
    window.files = (change = t => t, D = example()) => Object.entries(D).map(([k, rows]) => new File([change(rows.map(r => JSON.stringify(r)).join("\\n"))], k + "_TEST.json"));
    window.section = t => [...document.querySelectorAll("section")].find(s => s.textContent.startsWith(t));
    window.tab = i => document.querySelectorAll(".tabs button")[i].click();
    window.tiles = () => [...document.querySelectorAll(".tile b")].map(e => e.textContent);
    window.kmBySpeed = () => [...section("Km recorridos a").querySelectorAll(".curve.grow small")].reduce((a, e) => a + +e.textContent, 0);
    window.pause = (ms = 150) => new Promise(r => setTimeout(r, ms));
    window.pixels = c => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i++) h = h * 31 + d[i] | 0; return h; };`;
  const open = async (code = "", width = 1200, phone = false) => {
    await send("Emulation.setDeviceMetricsOverride", {width, height: 800, deviceScaleFactor: 1, mobile: phone});
    await send("Emulation.setTouchEmulationEnabled", {enabled: phone, maxTouchPoints: 5});
    const ready = new Promise(r => loaded = r);
    await send("Page.navigate", {url: "about:blank"});
    await ready;
    const again = new Promise(r => loaded = r);
    await send("Page.navigate", {url: page});
    await again;
    return run(helpers + code);
  };
  const box = title => run(`const s = section("${title}"); s.scrollIntoView({block: "center"}); await pause(); const r = s.querySelector("canvas").getBoundingClientRect(); return {x: r.x, y: r.y, w: r.width, scroll: scrollY, look: pixels(s.querySelector("canvas"))}`);
  const mouse = async (from, to) => {
    for (const [type, [x, y]] of [["mousePressed", from], ["mouseMoved", to], ["mouseReleased", to]]) await send("Input.dispatchMouseEvent", {type, x, y, button: "left", buttons: 1, clickCount: 1});
    await wait(150);
  };
  const swipe = async (from, to) => {
    const points = list => list.map(([x, y], i) => ({x, y, id: i}));
    await send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: points(from)});
    for (let i = 1; i <= 10; i++) { await send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: points(from.map(([x, y], j) => [x + (to[j][0] - x) * i / 10, y + (to[j][1] - y) * i / 10]))}); await wait(20); }
    await send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []});
    await wait(500);
  };
  const same = (got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
  const yes = (ok, why) => { if (!ok) throw new Error(why); };
  const test = async (name, body) => {
    errors.length = 0;
    try { await body(); same(errors, []); console.log(`ok    ${name}`); } catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message}`); }
  };
  const range = () => run(`return document.querySelector(".range").textContent`);
  const HINT = "Arrastra sobre la gráfica para ver un tramo.";

  let first;
  await test("the example opens on Resumen, says it is invented and adds up", async () => {
    const r = await open(`document.getElementById("example").click(); await pause(); return {badge: document.getElementById("badge").textContent, on: document.querySelector(".tabs [aria-pressed=true]").textContent, tiles: tiles(), km: kmBySpeed()}`);
    same([r.badge, r.on, r.tiles[2]], ["Ejemplo: datos inventados", "Resumen", "8"]);
    yes(Math.abs(+r.tiles[1] - r.km) <= 5, `${r.tiles[1]} km in trips but ${r.km} by speed`);
    first = r;
  });
  await test("files give the same figures as the example, and the same export twice does not double them", async () => {
    same(await open(`await load(files()); return tiles()`), first.tiles);
    same(await open(`await load([...files(), ...files()]); return [tiles(), kmBySpeed()]`), [first.tiles, first.km]);
    same(await run(`return document.getElementById("badge").textContent`), "🔒 Todo en tu dispositivo");
  });
  await test("a zip gives the same figures", async () => {
    same(await open(`
      const parts = [], dir = []; let at = 0;
      for (const f of files()) {
        const name = new TextEncoder().encode("export/" + f.name), body = new Uint8Array(await new Response(f.stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
        const head = new DataView(new ArrayBuffer(30)); head.setUint32(0, 0x04034b50, true); head.setUint16(8, 8, true); head.setUint32(18, body.length, true); head.setUint32(22, f.size, true); head.setUint16(26, name.length, true);
        const entry = new DataView(new ArrayBuffer(46)); entry.setUint32(0, 0x02014b50, true); entry.setUint16(10, 8, true); entry.setUint32(20, body.length, true); entry.setUint32(24, f.size, true); entry.setUint16(28, name.length, true); entry.setUint32(42, at, true);
        parts.push(head, name, body); dir.push(entry, name); at += 30 + name.length + body.length;
      }
      const end = new DataView(new ArrayBuffer(22)); end.setUint32(0, 0x06054b50, true); end.setUint16(10, dir.length / 2, true); end.setUint32(12, new Blob(dir).size, true); end.setUint32(16, at, true);
      await load([new File([...parts, ...dir, end], "export.zip")]); return tiles()`), first.tiles);
  });
  await test("files that are not an export get a message", async () => {
    same(await open(`await load([new File(["hello"], "a.json")]); const a = document.getElementById("status").textContent; await load([new File(["hello"], "a.zip")]); return [a, document.getElementById("status").textContent]`),
      ["a.json no tiene el formato del export.", "a.zip no parece un zip."]);
  });
  await test("every file opens on its own, in every tab", async () => {
    for (let i = 0; i < 5; i++) await open(`await load([files()[${i}]]); for (let t = 0; t < 4; t++) { tab(t); await pause(50); if (!document.getElementById("main").innerText) throw new Error("empty tab " + t); }`);
  });
  await test("a long export opens", async () => {
    yes(await open(`
      const rows = Array.from({length: 40000}, (_, i) => ({vehicleCollectionTime: new Date(174e10 + i * 15000).toISOString(), triggerOrContext: "trgPeriodic1Second", engineRpm: JSON.stringify(Array(15).fill(1000 + i % 9))}));
      await load(files(t => t, {"extended-driving": rows})); tab(3); await pause(); return !!section("En el tiempo").querySelector("canvas")`), "no chart in Todos los datos");
  });
  await test("a real warning is raised; the AdBlue level and the hazard lights are not", async () => {
    const banner = change => open(`await load(files(t => t.replaceAll('"oilPressureWarning":"0"', '${change}'))); tab(1); return document.querySelector(".banner").textContent`);
    yes((await banner('"oilPressureWarning":"1"')).includes("Tienes 1 alerta activa: Presión de aceite baja"), "oil pressure not raised");
    yes((await banner('"oilPressureWarning":"0","statusScrUreaLevel":"3","lightingWarningLightsStatus":"1"')).includes("No tienes alertas"), "raised without a warning");
  });
  await test("the tab counts the warnings that are on, and tells them from one that came and went", async () => {
    const mark = change => open(`await load(files(t => ${change})); const m = document.querySelector(".mark"); return m && [m.className, m.firstChild.textContent]`);
    same(await mark("t"), null);
    same(await mark(`t.replaceAll('Warning":"0"', 'Warning":"1"')`), ["mark on", "2"]);
    same(await mark(`t.replace('"oilPressureWarning":"0"', '"oilPressureWarning":"1"')`), ["mark", "!"]);
  });
  await test("without engine speed it says so instead of showing the engine running", async () => {
    const r = await open(`await load(files(t => t.replaceAll('"engineRpm"', '"other"'))); return [document.querySelectorAll(".bar i.none").length, section("Todos tus").querySelector(".legend").textContent.includes("Sin datos del motor"), tiles()[0]]`);
    same(r, [6, true, "– %"]);
  });
  await test("a resize keeps the search box and the map view", async () => {
    same(await open(`await load(files()); tab(3); const i = document.querySelector("input[type=search]"); i.focus(); dispatchEvent(new Event("resize")); await pause(300); return document.activeElement === i`), true);
    same(await open(`await load(files()); await pause(); const m = section("Todos tus"), c = m.querySelector("canvas"); [...m.querySelectorAll("button")].find(b => b.textContent === "+").click(); const zoomed = pixels(c); dispatchEvent(new Event("resize")); await pause(300); return c.isConnected && pixels(c) === zoomed`), true);
  });
  await test("the odometer zooms with a drag, not with a shaky click, and goes back", async () => {
    await open(`await load(files())`);
    let b = await box("Cuentak");
    await mouse([b.x + 400, b.y + 50], [b.x + 403, b.y + 50]);
    same(await range(), HINT);
    await mouse([b.x + 300, b.y + 50], [b.x + 700, b.y + 50]);
    yes((await range()).startsWith("Del "), "the drag did not zoom");
    await run(`document.querySelector(".range button").click()`);
    same(await range(), HINT);
  });
  await test("bars and charts say their values on tap and with the keyboard", async () => {
    await open(`await load(files())`, 375, true);
    const bar = await run(`const r = document.querySelector(".bar").getBoundingClientRect(), all = document.querySelector(".bars").getBoundingClientRect(), b = [...document.querySelectorAll(".bar")].at(-1); b.scrollIntoView({block: "center"}); await pause(); const q = b.getBoundingClientRect(); return [q.x + q.width / 2, q.bottom - 30]`);
    await swipe([bar], [bar]);
    yes(/km, .* con el motor parado/.test(await run(`const b = document.querySelector(".bubble"); return b.style.display === "block" ? b.textContent : ""`)), "no figures after tapping a bar");
    const b = await box("Cuentak");
    await swipe([[b.x + 200, b.y + 60]], [[b.x + 200, b.y + 60]]);
    const tip = `const t = section("Cuentak").querySelector(".tip"); return t.style.display === "block" ? t.textContent : ""`;
    yes(/ km$/.test(await run(tip)), "no value after tapping the chart");
    const keys = await run(`const c = section("Cuentak").querySelector("canvas"), t = section("Cuentak").querySelector(".tip"); const press = key => { c.dispatchEvent(new KeyboardEvent("keydown", {key})); return t.textContent; }; return [press("Home"), press("ArrowRight"), press("End")]`);
    same(new Set(keys).size, 3);
  });
  await test("one finger scrolls the page; two move the map", async () => {
    await open(`await load(files())`, 375, true);
    let b = await box("Cuentak");
    await swipe([[180, b.y + 120]], [[180, b.y - 60]]);
    yes(await run(`return scrollY`) > b.scroll, "a chart stopped the page");
    same(await range(), HINT);
    b = await box("Todos tus");
    await swipe([[180, b.y + 350]], [[180, b.y + 200]]);
    same(await run(`return [scrollY > ${b.scroll}, pixels(section("Todos tus").querySelector("canvas")) === ${b.look}]`), [true, true]);
    b = await box("Todos tus");
    await swipe([[160, b.y + 230], [200, b.y + 230]], [[90, b.y + 230], [270, b.y + 230]]);
    same(await run(`return [scrollY === ${b.scroll}, pixels(section("Todos tus").querySelector("canvas")) === ${b.look}]`), [true, false]);
  });
  await test("no tab is wider than a phone", async () => {
    same(await open(`const wide = () => document.documentElement.scrollWidth > document.documentElement.clientWidth; const r = [wide()]; await load(files()); for (let t = 0; t < 4; t++) { tab(t); await pause(); r.push(wide()); } return r`, 375, true), [false, false, false, false, false]);
  });
  await test("load another asks first, but not from the example", async () => {
    await open(`await load(files())`);
    dialog = null; accept = false;
    await run(`document.querySelector(".again").click()`);
    yes(dialog, "it did not ask");
    yes(await run(`return tiles().length > 0`), "the data went away");
    await open(`document.getElementById("example").click()`);
    dialog = null;
    const back = new Promise(r => loaded = r);
    await send("Runtime.evaluate", {expression: `document.querySelector(".again").click()`});
    await back;
    same([dialog, await run(`return !!document.getElementById("drop")`)], [null, true]);
  });
  await test("nothing was requested or stored", async () => {
    same(requests.filter(u => u !== page && !/^(about|data|blob):/.test(u)), []);
    same(await run(`return document.cookie`), "");
    yes(!/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon/.test(readFileSync(new URL(page), "utf8")), "the page can store or send data");
  });

  if (process.argv[2]) {
    const shot = async (file, w, h, scale, code) => {
      await open(code, w, w < 700);
      await send("Emulation.setDeviceMetricsOverride", {width: w, height: h, deviceScaleFactor: scale, mobile: w < 700});
      await wait(400);
      writeFileSync(join(process.argv[2], file), Buffer.from((await send("Page.captureScreenshot", {format: "png"})).data, "base64"));
    };
    const start = `document.getElementById("example").click();`;
    await shot("captura.png", 1200, 1520, 2, `document.querySelector("[data-tema=oscuro]").click(); ${start}`);
    await shot("inicio-movil.png", 375, 1100, 1, "");
    await shot("resumen-movil.png", 375, 1100, 1, start + `point(document.querySelectorAll(".bar")[2]);`);
    await shot("trayectos.png", 1200, 1100, 1, start + `tab(2);`);
    await shot("alertas.png", 1200, 700, 1, start + `tab(1);`);
  }
} finally {
  browser.kill();
  await new Promise(r => browser.exitCode == null && browser.signalCode == null ? browser.once("exit", r) : r());
  // Chrome's helpers can still be writing here for a moment. A leftover temporary folder is not a failed test.
  try { rmSync(profile, {recursive: true, force: true, maxRetries: 10, retryDelay: 300}); } catch (e) { console.log(`Left behind: ${profile} (${e.code})`); }
}
console.log(failed ? `${failed} failed` : "All passed");
process.exit(failed ? 1 : 0);
