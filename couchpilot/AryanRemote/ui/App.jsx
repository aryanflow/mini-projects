import React, { useState, useEffect, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import { CSS, Icon, HoldBtn, AppGlyph, NavKeys, buzz } from "./design-parts.jsx";
import Joystick from "./Joystick.jsx";
import { KEY, typeChar, parseDevice, parseApps } from "./protocol.js";

const android = !!window.AndroidBridge;
const web = !!window.WEB_REMOTE; // served to a browser by web/server.js
const post = (msg) => {
  const s = JSON.stringify(msg);
  if (android) window.AndroidBridge.post(s);
  else window.chrome?.webview?.postMessage(s);
};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const TABS = [{ k: "remote", l: "Remote", i: "remote" }, { k: "pad", l: "Touchpad", i: "pad" }, { k: "type", l: "Type", i: "kbd" }, { k: "apps", l: "Apps", i: "grid" }];

/* Connection to the TV. Order matters: the TV only answers a connect that follows a discovery. */
function useTv(onSpeech) {
  const [target, setTarget] = useState(() => load("tv", null));
  const [found, setFound] = useState([]);
  const [apps, setApps] = useState(() => load("apps", []));
  const [online, setOnline] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [off, setOff] = useState(() => load("off", false)); // disconnected by the user
  const c = useRef({ tv: load("tv", null), phoneIp: "", apps: false, timer: 0, off: load("off", false), blocked: false, hellos: 0, saidAt: 0, tries: 0 });

  const raw = (data) => post({ type: "send", data });
  const cmd = useCallback((s) => { if (c.current.tv) raw(c.current.phoneIp + "&" + s); }, []);
  // The TV shows a pop-up for every connect message, so send at most two per connection, well apart.
  const hello = useCallback(() => {
    const s = c.current;
    if (!s.tv || s.hellos >= 2 || Date.now() - s.saidAt < 8000) return;
    s.hellos++; s.saidAt = Date.now();
    cmd("TVIP=" + s.tv.ip + "&" + (android ? "Android phone" : web ? "Web remote" : "Windows PC"));
  }, [cmd]);

  const connect = useCallback((tv) => {
    Object.assign(c.current, { tv, apps: false, hellos: 0, saidAt: 0, tries: 0 }); clearTimeout(c.current.timer);
    setTarget(tv); setOnline(false);
    c.current.off = false; setOff(false); save("off", false);
    if (tv) { save("tv", tv); post({ type: "probe", ip: tv.ip }); }
    else raw("POSTIP");
  }, []);

  const disconnect = useCallback(() => {
    cmd("mousemode=false"); cmd("i will disconnect");
    clearTimeout(c.current.timer);
    if (c.current.tv) save("lastTv", c.current.tv);
    c.current = { ...c.current, tv: null, apps: false, off: true };
    setTarget(null); setApps([]); setOnline(false); setOff(true);
    save("tv", null); save("off", true);
  }, [cmd]);

  useEffect(() => {
    window.onNative = (m) => {
      const s = c.current;
      if (m.type === "port") {
        const freed = s.blocked && m.ok;
        s.blocked = !m.ok; setBlocked(!m.ok);
        if (freed && !s.off && !s.apps) connect(s.tv);
      }
      if (m.type === "speech") onSpeech.current(m.text);
      if (m.type === "resume" && !s.off && !s.apps) connect(s.tv); // already connected: no new pop-up
      if (m.type === "pause" && s.tv) cmd("mousemode=false");
      if (m.type === "phoneIp") {
        s.phoneIp = m.ip; cmd("i will disconnect"); raw("POSTIP");
        s.timer = setTimeout(() => { if (!s.apps) hello(); }, 1500);
      }
      if (m.type !== "udp") return;
      const dev = parseDevice(m.data);
      if (dev) {
        setFound((f) => [...f.filter((x) => x.ip !== dev.ip), dev]);
        if (!s.tv) { if (!s.off) connect(dev); }
        else if (dev.ip === s.tv.ip) {
          clearTimeout(s.timer); setOnline(true); setTarget(dev); s.tv = dev; save("tv", dev);
          if (!s.apps) hello();
        }
      } else if (s.tv && m.from === s.tv.ip) {
        const list = parseApps(m.data, s.phoneIp);
        if (list) { s.apps = true; setApps(list); setOnline(true); save("apps", list); }
      }
    };
    post({ type: "ready" });
  }, []);

  // The TV sometimes ignores several messages, so search again a few times. A search shows nothing on the TV.
  useEffect(() => {
    const retry = setInterval(() => {
      const s = c.current;
      if (s.off || s.apps || s.blocked || !s.tv || !s.phoneIp || document.hidden || s.tries++ >= 10) return;
      raw("POSTIP");
    }, 3000);
    return () => clearInterval(retry);
  }, []);

  return { target, found, apps, online, blocked, off, cmd, connect, disconnect, search: () => raw("POSTIP") };
}

function Volume({ send, muted }) {
  return (
    <div className="key rounded-2xl h-[60px] grid grid-cols-[64px_1fr_64px] items-center !transform-none" style={{ background: "var(--surface)" }}>
      <HoldBtn aria-label="Volume down" className="h-full grid place-items-center rounded-l-2xl active:bg-[var(--press)]" onFire={() => send("Vol -")}><Icon n="minus" s={20} w={2.2} /></HoldBtn>
      <button type="button" aria-label="Mute" aria-pressed={muted} onClick={() => send("Mute")} className="h-full flex items-center justify-center gap-2.5 border-x transition-all duration-200"
        style={muted ? { borderColor: "#F04438", background: "rgba(240,68,56,.2)", color: "#F04438", boxShadow: "0 0 22px rgba(240,68,56,.65), inset 0 0 14px rgba(240,68,56,.35)" } : { borderColor: "var(--line)", color: "var(--muted)" }}>
        <Icon n="volx" s={17} /><span className="text-[12.5px] font-semibold">{muted ? "Muted" : "Mute"}</span>
      </button>
      <HoldBtn aria-label="Volume up" className="h-full grid place-items-center rounded-r-2xl active:bg-[var(--press)]" onFire={() => send("Vol +")}><Icon n="plus" s={20} w={2.2} /></HoldBtn>
    </div>
  );
}

function Touchpad({ send, cmd }) {
  const ref = useRef(); const last = useRef(null); const start = useRef(null); const moved = useRef(false);
  const [pointer, setPointer] = useState(false);
  const [dot, setDot] = useState(null);
  useEffect(() => { if (!pointer) return; cmd("mousemode=true"); return () => cmd("mousemode=false"); }, [pointer]);
  const pos = (e) => { const r = ref.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e) => { ref.current.setPointerCapture(e.pointerId); const p = pos(e); last.current = start.current = p; moved.current = false; setDot(p); };
  const move = (e) => {
    if (!last.current) return;
    const p = pos(e); setDot(p);
    if (Math.hypot(p.x - start.current.x, p.y - start.current.y) > 8) moved.current = true;
    const dx = p.x - last.current.x, dy = p.y - last.current.y;
    if (pointer) {
      const clamp = (v) => Math.max(-99, Math.min(99, Math.round(v * 2)));
      if (moved.current && (clamp(dx) || clamp(dy))) { cmd(`key=mouseaction;${clamp(dx)}=${clamp(dy)}`); last.current = p; }
    } else if (Math.hypot(dx, dy) > 44) {
      last.current = p;
      send(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "Right" : "Left") : (dy > 0 ? "Down" : "Up"));
    }
  };
  const up = () => {
    if (last.current && !moved.current) pointer ? cmd("key=clickmouse") : send("OK");
    last.current = null; setDot(null);
  };
  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="key rounded-2xl grid grid-cols-2 p-1 !transform-none">
        {["Swipe", "Pointer"].map((l, i) => (
          <button key={l} type="button" aria-pressed={pointer === !!i} onClick={() => setPointer(!!i)} className="h-9 rounded-xl text-[13px] font-semibold"
            style={pointer === !!i ? { background: "var(--accent)", color: "#fff" } : { color: "var(--muted)" }}>{l}</button>
        ))}
      </div>
      <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="application" aria-label="Touchpad"
        className="relative flex-1 rounded-[28px] ring-pad overflow-hidden touch-none select-none"
        style={{ backgroundImage: "radial-gradient(var(--dot) 1px, transparent 1.2px)", backgroundSize: "18px 18px" }}>
        {!dot && <div className="absolute inset-0 grid place-items-center pointer-events-none text-center"><div>
          <p className="text-[15px] font-medium">{pointer ? "Drag to move the pointer" : "Swipe to move"}</p>
          <p className="text-[13px] muted mt-1">{pointer ? "Tap to click" : "Tap anywhere to select"}</p>
        </div></div>}
        {dot && <span className="absolute w-14 h-14 rounded-full pointer-events-none" style={{ left: dot.x, top: dot.y, transform: "translate(-50%,-50%)", background: "var(--accent-soft)", border: "1.5px solid var(--accent)" }} />}
      </div>
      <NavKeys send={send} />
    </div>
  );
}

function TypePanel({ text, setText, send, cmd, note, device }) {
  const keys = [
    ...(android ? [{ l: "Speak", i: "mic", f: () => post({ type: "speak" }) }] : []),
    { l: "Delete", i: "del", hold: () => send("Delete") },
    { l: "Enter", i: "enter", f: () => send("Enter") },
    { l: "Clear", i: "x", f: () => setText("") },
  ];
  const typeOnTv = () => { for (const ch of text) cmd(typeChar(ch)); note("Typed"); };
  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="relative flex-1 rounded-[28px] ring-pad p-5 flex flex-col">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you want to watch?" aria-label="Text to send"
          className="flex-1 w-full resize-none bg-transparent outline-none text-[22px] leading-snug font-medium placeholder:text-[var(--muted)] placeholder:opacity-70" style={{ color: "var(--text)" }} />
        <div className="flex items-center justify-between text-[12px] muted pt-3"><span>Sends to {device}</span><span className="tabular-nums">{text.length}</span></div>
      </div>
      <div className={"grid gap-2.5 " + (android ? "grid-cols-4" : "grid-cols-3")}>
        {keys.map((k) => {
          const cls = "key rounded-2xl h-[62px] flex flex-col items-center justify-center gap-1";
          const inner = <><Icon n={k.i} s={19} /><span className="text-[11.5px] font-medium muted">{k.l}</span></>;
          return k.hold ? <HoldBtn key={k.l} aria-label={k.l} className={cls} onFire={k.hold}>{inner}</HoldBtn>
            : <button key={k.l} type="button" onClick={k.f} className={cls}>{inner}</button>;
        })}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={!text} onClick={typeOnTv} className="key rounded-2xl h-[54px] flex items-center justify-center gap-2 text-[14.5px] font-semibold disabled:opacity-40"><Icon n="tv" s={18} />Type on TV</button>
        <button type="button" disabled={!text} onClick={() => { cmd("key=search=" + text.trim()); note("Search sent"); }} className="key-accent rounded-2xl h-[54px] flex items-center justify-center gap-2 text-[14.5px] font-semibold disabled:opacity-40"><Icon n="search" s={18} w={2.1} />Search</button>
      </div>
    </div>
  );
}

function AppsPanel({ apps, open, retry }) {
  if (!apps.length) return (
    <div className="h-full grid place-items-center text-center"><div>
      <p className="text-[15px] font-medium">No app list yet</p>
      <p className="text-[13px] muted mt-1 mb-5">The TV sends it after connecting.</p>
      <button type="button" onClick={retry} className="key-accent rounded-full h-12 px-6 text-[14.5px] font-semibold">Try again</button>
    </div></div>
  );
  return (
    <div className="h-full overflow-y-auto -mx-1 px-1">
      <p className="text-[12px] font-semibold uppercase tracking-[.08em] muted mb-3 px-1">On your TV</p>
      <div className="grid grid-cols-3 gap-2.5">
        {apps.map((a) => (
          <button key={a.pkg} type="button" onClick={() => open(a)} className="key rounded-[22px] aspect-[1/1.05] flex flex-col items-center justify-center gap-2.5">
            <AppGlyph app={a} size={52} /><span className="text-[12.5px] font-medium px-1 truncate max-w-full">{a.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Sheet({ title, sub, onClose, children }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative rounded-t-[32px] ring-pad px-5 pt-5 pb-6" style={{ animation: "up .28s cubic-bezier(.3,.7,.2,1)" }}>
        <div className="flex items-start justify-between mb-5">
          <div><h2 className="text-[19px] font-semibold">{title}</h2><p className="text-[13px] muted mt-0.5">{sub}</p></div>
          <button type="button" aria-label="Close" onClick={onClose} className="key w-9 h-9 rounded-full grid place-items-center"><Icon n="x" s={16} w={2.2} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function App() {
  const [dark, setDark] = useState(() => load("dark", window.matchMedia("(prefers-color-scheme: dark)").matches));
  const [tab, setTab] = useState(0);
  const [text, setText] = useState("");
  const [picker, setPicker] = useState(false);
  const [castOpen, setCastOpen] = useState(false);
  const [ip, setIp] = useState("");
  const [last, setLast] = useState(null);
  const lt = useRef(); const onSpeech = useRef(); onSpeech.current = setText;
  const tv = useTv(onSpeech);
  // The TV does not report mute, so this follows the buttons pressed here.
  const [muted, setMuted] = useState(() => load("muted", false));
  useEffect(() => save("muted", muted), [muted]);

  const note = useCallback((label) => {
    buzz(); setLast(label);
    clearTimeout(lt.current); lt.current = setTimeout(() => setLast(null), 1300);
  }, []);
  const send = useCallback((label) => {
    tv.cmd(String(KEY[label])); note(label);
    if (label === "Mute") setMuted((m) => !m);
    else if (label.startsWith("Vol")) setMuted(false);
  }, [tv.cmd, note]);
  const open = (a) => { tv.cmd("key=listopen;" + a.pkg); note("Opening " + a.name); };

  useEffect(() => { save("dark", dark); document.documentElement.style.colorScheme = dark ? "dark" : "light"; post({ type: "theme", dark }); }, [dark]);
  useEffect(() => {
    const h = (e) => {
      if (tab !== 0 || /TEXTAREA|INPUT/.test(e.target.tagName)) return;
      const map = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Enter: "OK", Escape: "Back", Backspace: "Back", h: "Home", "+": "Vol +", "-": "Vol -", m: "Mute" };
      if (map[e.key]) { e.preventDefault(); send(map[e.key]); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [tab, send]);

  const name = tv.target?.name || "Choose a TV";
  const status = tv.blocked ? "Sending only" : last || (tv.online ? "Connected" : tv.off ? "Disconnected" : "Looking…");
  const dot = tv.off ? "var(--muted)" : tv.online && !tv.blocked ? "#22C55E" : "#F5A524";

  const cast = () => {
    const receiver = tv.apps.find((a) => /miracast|mirror|screen ?(cast|share)/i.test(a.name));
    if (receiver) tv.cmd("key=listopen;" + receiver.pkg);
    post({ type: "cast" });
    setCastOpen(false);
  };

  return (
    <div className={"rt h-screen w-full " + (dark ? "dark" : "light")}>
      <style>{CSS}</style>
      <main className="relative h-full max-w-[460px] mx-auto overflow-hidden flex flex-col px-5 pt-5 pb-4 gap-4" style={{ background: "var(--bg)", color: "var(--text)" }}>
        <header className="flex items-start justify-between gap-3">
          <button type="button" onClick={() => { setPicker(true); tv.search(); }} className="text-left rounded-xl min-w-0">
            <span className="flex items-center gap-1.5 text-[22px] font-semibold tracking-[-0.02em]">{name}<Icon n="down" s={16} w={2.2} className="muted" /></span>
          </button>
          <div className="flex gap-1.5 shrink-0">
            <button type="button" aria-label="Screencast" onClick={() => setCastOpen(true)} className="key w-10 h-10 rounded-full grid place-items-center"><Icon n="cast" s={18} /></button>
            <button type="button" aria-label={dark ? "Light theme" : "Dark theme"} onClick={() => setDark((v) => !v)} className="key w-10 h-10 rounded-full grid place-items-center"><Icon n={dark ? "sun" : "moon"} s={18} /></button>
            <button type="button" aria-label="TV power" onClick={() => send("Power")} className="key w-10 h-10 rounded-full grid place-items-center" style={{ color: "#F04438" }}><Icon n="power" s={18} w={2.1} /></button>
          </div>
        </header>

        <div className="flex items-center justify-between gap-3 -mt-2">
          <span className="flex items-center gap-2 text-[12.5px] muted min-w-0">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: dot }} />
            <span className="truncate">{tv.target && <span className="tabular-nums">{tv.target.ip} · </span>}{status}</span>
          </span>
          {tv.target
            ? <button type="button" onClick={tv.disconnect} className="key rounded-full h-8 px-3.5 shrink-0 text-[12px] font-semibold" style={{ color: "#F04438" }}>Disconnect</button>
            : <button type="button" onClick={() => { const l = load("lastTv", null); if (l) tv.connect(l); else { setPicker(true); tv.search(); } }} className="key-accent rounded-full h-8 px-4 shrink-0 text-[12px] font-semibold">Connect</button>}
        </div>

        {tv.blocked && (
          <div className="rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px] font-medium" style={{ background: "rgba(245,165,36,.14)" }}>
            <span>Another remote app is blocking the TV's replies.</span>
            {android && <button type="button" onClick={() => post({ type: "otherapp" })} className="key rounded-full h-8 px-3 shrink-0 font-semibold">Force stop it</button>}
          </div>
        )}

        <section className="relative flex-1 min-h-0">
          {tab === 0 && (
            <div className="h-full flex flex-col gap-3">
              <div className="flex-1 grid place-items-center min-h-0"><Joystick send={send} /></div>
              <NavKeys send={send} />
              <Volume send={send} muted={muted} />
            </div>
          )}
          {tab === 1 && <Touchpad send={send} cmd={tv.cmd} />}
          {tab === 2 && <TypePanel text={text} setText={setText} send={send} cmd={tv.cmd} note={note} device={name} />}
          {tab === 3 && <AppsPanel apps={tv.apps} open={open} retry={() => tv.connect(tv.target)} />}
        </section>

        <nav className="relative rounded-[22px] ring-pad p-1.5 grid grid-cols-4" aria-label="Modes">
          <span className="absolute top-1.5 bottom-1.5 left-1.5 rounded-[17px] transition-transform duration-300" style={{ width: "calc((100% - 12px) / 4)", transform: `translateX(${tab * 100}%)`, background: "var(--accent)" }} />
          {TABS.map((t, i) => (
            <button key={t.k} type="button" onClick={() => setTab(i)} aria-current={tab === i ? "page" : undefined}
              className="relative z-10 h-[54px] flex flex-col items-center justify-center gap-1 rounded-[17px]" style={{ color: tab === i ? "#fff" : "var(--muted)" }}>
              <Icon n={t.i} s={19} w={tab === i ? 2 : 1.8} /><span className="text-[11px] font-semibold">{t.l}</span>
            </button>
          ))}
        </nav>

        {picker && (
          <Sheet title="Choose a TV" sub="Your last TV and any that answered" onClose={() => setPicker(false)}>
            {[...tv.found, ...[tv.target || load("lastTv", null)].filter((l) => l && !tv.found.some((f) => f.ip === l.ip))].map((x) => (
              <button key={x.ip} type="button" onClick={() => { setPicker(false); tv.connect(x); }} className="key w-full flex items-center justify-between rounded-2xl px-4 py-3 mb-2 text-left">
                <span><span className="block text-[14px] font-medium">{x.name}</span><span className="block text-[12px] muted">{x.ip}</span></span>
                {x.ip === tv.target?.ip && <span style={{ color: "var(--accent)" }}><Icon n="check" s={18} w={2.2} /></span>}
              </button>
            ))}
            {tv.target && (
              <button type="button" onClick={() => { setPicker(false); tv.disconnect(); }} className="key w-full h-12 rounded-2xl text-[14px] font-semibold mt-1" style={{ color: "#F04438" }}>Disconnect from {tv.target.name}</button>
            )}
            <form className="flex gap-2 mt-3" onSubmit={(e) => { e.preventDefault(); if (/^(\d{1,3}\.){3}\d{1,3}$/.test(ip.trim())) { setPicker(false); const at = ip.trim(), l = load("lastTv", load("tv", null)); tv.connect({ name: l?.ip === at ? l.name : "TV", ip: at }); } }}>
              <input value={ip} onChange={(e) => setIp(e.target.value)} inputMode="decimal" placeholder="Or enter an IP address" aria-label="TV IP address"
                className="flex-1 min-w-0 h-12 rounded-2xl px-4 text-[14px] outline-none" style={{ background: "var(--surface-2)", color: "var(--text)" }} />
              <button type="submit" className="key-accent rounded-2xl h-12 px-5 text-[14px] font-semibold">Connect</button>
            </form>
          </Sheet>
        )}
        {castOpen && (
          <Sheet title="Screencast" sub={`Mirror this ${android ? "phone" : web ? "device" : "PC"} to ${name}`} onClose={() => setCastOpen(false)}>
            <p className="text-[13px] muted mb-4">{web ? "This opens screen sharing on the TV. Then start screen mirroring from your device's own settings and pick your TV." : `This opens screen sharing on the TV and the cast screen on your ${android ? "phone" : "PC"}. Pick your TV there.`}</p>
            <button type="button" onClick={cast} className="key-accent w-full h-[54px] rounded-2xl text-[15px] font-semibold flex items-center justify-center gap-2"><Icon n="cast" s={18} w={2} />Open screen sharing</button>
          </Sheet>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
