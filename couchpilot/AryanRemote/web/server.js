// Web version of the TV remote: serves the interface and relays its messages to the TV over UDP.
// No login, by choice: anyone on this network who opens the page can control the TV.
import http from "node:http";
import dgram from "node:dgram";
import os from "node:os";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import sea from "node:sea";

const PORT = Number(process.env.PORT || 8765), TV_PORT = 10030;
const types = { "index.html": "text/html; charset=utf-8", "app.js": "text/javascript", "web.js": "text/javascript", "app.css": "text/css", "tw.css": "text/css" };
// Inside TvRemoteWeb.exe the pages are embedded; run from source they are read from ./public.
const read = sea.isSea() ? (n) => Buffer.from(sea.getAsset(n)) : (n) => readFileSync(new URL("./public/" + n, import.meta.url));
const files = Object.fromEntries(Object.keys(types).map((n) => [n, read(n)]));
const openPage = () => sea.isSea() && !process.env.NO_BROWSER && spawn("cmd", ["/c", "start", "", `http://localhost:${PORT}`], { windowsHide: true });

const addresses = () => Object.values(os.networkInterfaces()).flat().filter((a) => a.family === "IPv4" && !a.internal).map((a) => a.address);
const viewers = new Set();
const emit = (m) => viewers.forEach((res) => res.write(`data: ${JSON.stringify(m)}\n\n`));

let portOk = false, local = null;
const replies = dgram.createSocket("udp4");
replies.on("message", (data, from) => emit({ type: "udp", data: data.toString("utf8"), from: from.address }));
replies.on("error", () => { portOk = false; console.log("Port 10030 is busy: close the other TV Remote app, then restart."); });
replies.bind(TV_PORT, () => { portOk = true; });

// A broadcast must leave from the adapter that faces the TV, so bind one socket per address.
const senders = new Map();
function broadcast(data) {
  for (const ip of local ? [local] : addresses()) {
    let s = senders.get(ip);
    if (!s) {
      s = dgram.createSocket("udp4");
      s.ready = new Promise((done) => s.bind(0, ip, () => { s.setBroadcast(true); done(); }));
      s.on("error", () => senders.delete(ip));
      senders.set(ip, s);
    }
    s.ready.then(() => s.send(data, TV_PORT, "255.255.255.255", () => {}));
  }
}

const isIp = (s) => typeof s === "string" && /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split(".").every((n) => n < 256);
const probe = (ip) => new Promise((done, fail) => {
  const s = dgram.createSocket("udp4");
  s.on("error", fail);
  s.connect(TV_PORT, ip, () => { const me = s.address().address; s.close(); done(me); });
});

async function handle(m) {
  if (m.type === "ready") { emit({ type: "port", ok: portOk }); return { type: "resume" }; }
  if (m.type === "probe" && isIp(m.ip)) { local = await probe(m.ip); return { type: "phoneIp", ip: local }; }
  if (m.type === "send" && typeof m.data === "string" && m.data.length < 2000) broadcast(Buffer.from(m.data, "utf8"));
  return null;
}

http.createServer((req, res) => {
  // Accept only this machine's own addresses as Host, so other web sites cannot reach the TV through a visitor's browser.
  const host = (req.headers.host || "").replace(/:\d+$/, "").toLowerCase();
  if (![...addresses(), "localhost", "127.0.0.1", os.hostname().toLowerCase()].includes(host)) return res.writeHead(403).end();
  const path = req.url.split("?")[0].slice(1) || "index.html";
  if (req.method === "GET" && path === "events") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
    res.write(": connected\n\n");
    viewers.add(res);
    return req.on("close", () => viewers.delete(res));
  }
  if (req.method === "POST" && path === "send" && req.headers["content-type"] === "application/json") {
    let body = "";
    req.on("data", (c) => { body += c; if (body.length > 8000) req.destroy(); });
    return req.on("end", async () => {
      try {
        const reply = await handle(JSON.parse(body));
        if (reply) res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(reply));
        else res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
  }
  if (req.method === "GET" && Object.hasOwn(files, path)) return res.writeHead(200, { "Content-Type": types[path], "Cache-Control": "no-cache" }).end(files[path]);
  res.writeHead(404).end();
}).on("error", (e) => {
  if (e.code !== "EADDRINUSE") throw e;
  console.log(`Port ${PORT} is already in use. If TV Remote is already running, use its page.`);
  openPage();
  setTimeout(() => process.exit(1), 4000);
}).listen(PORT, "0.0.0.0", () => {
  console.log(`TV Remote on this PC:  http://localhost:${PORT}`);
  for (const ip of addresses()) console.log(`On your Wi-Fi:        http://${ip}:${PORT}`);
  console.log("Close this window to stop the web remote.");
  openPage();
});
