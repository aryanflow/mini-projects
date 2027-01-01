import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import os from "node:os";
import path from "node:path";
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ["--headless=new", "--disable-gpu", "--remote-debugging-port=9333", "--user-data-dir=" + path.join(os.tmpdir(), "aryan-ui-test"), "--window-size=500,860", "about:blank"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
setTimeout(() => { edge.kill(); console.log("timed out"); process.exit(1); }, 60000);
let page;
for (let i = 0; i < 40 && !page; i++) {
  await sleep(300);
  page = await fetch("http://127.0.0.1:9333/json").then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const waiting = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m.result); };
const call = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 830, deviceScaleFactor: 1.5, mobile: true });
await call("Page.navigate", { url: pathToFileURL(path.resolve("shot/g.html")).href });
let title = "";
for (let i = 0; i < 60 && !title.startsWith("RESULT"); i++) {
  await sleep(500);
  title = (await call("Runtime.evaluate", { expression: "document.title" }))?.result?.value || "";
}
console.log(title.replaceAll(" ; ", "\n") || "no result");
writeFileSync("shot/joy.png", Buffer.from((await call("Page.captureScreenshot")).data, "base64"));
await call("Browser.close"); process.exit(0);
