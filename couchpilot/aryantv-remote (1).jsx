const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
.rt{font-family:Inter,system-ui,sans-serif;-webkit-tap-highlight-color:transparent;-webkit-font-smoothing:antialiased;}
.rt.dark{--bg:#0B0B0E;--surface:#141418;--surface-2:#1A1A20;--press:#23232B;--line:rgba(255,255,255,.07);--text:#F2F2F5;--muted:#83838E;--accent:#6E5BFF;--accent-soft:rgba(110,91,255,.18);--shadow:inset 0 1px 0 rgba(255,255,255,.04),0 10px 30px rgba(0,0,0,.35);--outer:#050507;--dot:rgba(255,255,255,.06)}
.rt.light{--bg:#F4F4F7;--surface:#FFFFFF;--surface-2:#ECECF1;--press:#E4E4EA;--line:rgba(17,17,20,.07);--text:#111114;--muted:#6B6B76;--accent:#5B48F5;--accent-soft:rgba(91,72,245,.12);--shadow:0 1px 2px rgba(17,17,20,.04),0 8px 24px rgba(17,17,20,.06);--outer:#D9D9E0;--dot:rgba(17,17,20,.07)}
.key{background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow);color:var(--text);transition:transform .12s ease,background .15s ease;touch-action:manipulation;user-select:none}
.key:active,.key[data-down="true"]{transform:scale(.96);background:var(--press)}
.key-accent{background:var(--accent);color:#fff;border:1px solid transparent;transition:transform .12s ease,filter .15s ease;user-select:none}
.key-accent:active{transform:scale(.96);filter:brightness(.92)}
.rt button:focus-visible,.rt textarea:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.muted{color:var(--muted)}
.ring-pad{background:var(--surface);border:1px solid var(--line);box-shadow:var(--shadow)}
@keyframes ripple{from{transform:translate(-50%,-50%) scale(.2);opacity:.55}to{transform:translate(-50%,-50%) scale(1);opacity:0}}
@keyframes bar{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
@keyframes pop{from{opacity:0;transform:translateY(-4px) scale(.98)}to{opacity:1;transform:none}}
@keyframes up{from{transform:translateY(100%)}to{transform:none}}
@keyframes wave{0%{transform:scale(.6);opacity:.7}100%{transform:scale(1.6);opacity:0}}
@media (prefers-reduced-motion:reduce){.rt *{transition:none!important;animation:none!important}}
`;

const P = {
  power: <><path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></>,
  moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>,
  back: <><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></>,
  home: <><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
  input: <><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/></>,
  minus: <path d="M5 12h14"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  vol: <><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></>,
  volx: <><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="m22 9-6 6M16 9l6 6"/></>,
  remote: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></>,
  pad: <><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 15h18M12 15v5"/></>,
  kbd: <><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M7 15h10"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
  mic: <><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10a7 7 0 0 1-14 0M12 17v5"/></>,
  del: <><path d="M10 5h10a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H10l-7-7z"/><path d="m13 9 5 6M18 9l-5 6"/></>,
  enter: <><path d="M9 10 4 15l5 5"/><path d="M20 4v7a4 4 0 0 1-4 4H4"/></>,
  x: <path d="M18 6 6 18M6 6l12 12"/>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></>,
  down: <path d="m6 9 6 6 6-6"/>,
  tv: <><rect x="2" y="7" width="20" height="14" rx="2"/><path d="m17 2-5 5-5-5"/></>,
  check: <path d="M20 6 9 17l-5-5"/>,
  cast: <><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 1 8 8M2 16a5 5 0 0 1 4 4M2 20h.01"/></>,
};
const Icon = ({ n, s = 20, w = 1.8, className = "" }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{P[n]}</svg>
);

const APPS = [
  { n: "YouTube", c: "#FF0033" }, { n: "Netflix", c: "#E50914" }, { n: "Prime Video", s: "Prime", c: "#00A8E1" },
  { n: "Hotstar", c: "#1F80E0" }, { n: "Spotify", c: "#1DB954" }, { n: "Disney+", c: "#113CCF" },
  { n: "Twitch", c: "#9146FF" }, { n: "Plex", c: "#E5A00D" }, { n: "Browser", c: "#64748B" },
];
const DEVICES = [{ name: "AryanTV", ip: "192.168.0.104" }, { name: "Bedroom TV", ip: "192.168.0.112" }];
const TABS = [{ k: "remote", l: "Remote", i: "remote" }, { k: "pad", l: "Touchpad", i: "pad" }, { k: "type", l: "Type", i: "kbd" }, { k: "apps", l: "Apps", i: "grid" }];

const buzz = () => { try { navigator.vibrate && navigator.vibrate(8); } catch (e) {} };

/* Fires once on press, then repeats while held */
function HoldBtn({ onFire, onPress, onRelease, children, ...rest }) {
  const fn = useRef(onFire); fn.current = onFire;
  const t = useRef(); const iv = useRef();
  const stop = () => { clearTimeout(t.current); clearInterval(iv.current); onRelease && onRelease(); };
  useEffect(() => () => { clearTimeout(t.current); clearInterval(iv.current); }, []);
  return (
    <button
      type="button"
      onPointerDown={(e) => { e.preventDefault(); onPress && onPress(); fn.current(); clearTimeout(t.current); clearInterval(iv.current); t.current = setTimeout(() => { iv.current = setInterval(() => fn.current(), 110); }, 420); }}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn.current(); } }}
      onContextMenu={(e) => e.preventDefault()}
      {...rest}
    >{children}</button>
  );
}

function AppGlyph({ app, size = 20 }) {
  const L = LOGOS[app.n];
  return (
    <span className="grid place-items-center shrink-0 overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.28, background: L.bg, boxShadow: "inset 0 0 0 1px rgba(255,255,255,.08), 0 6px 16px -6px rgba(0,0,0,.5)" }}>
      <svg viewBox="0 0 24 24" width={size * 0.72} height={size * 0.72} aria-hidden="true">{L.svg}</svg>
    </span>
  );
}

const W = "#fff";
const LOGOS = {
  YouTube: { bg: "#FF0033", svg: <><rect x="2.5" y="5.5" width="19" height="13" rx="4" fill={W}/><path d="M10 9v6l5.2-3z" fill="#FF0033"/></> },
  Netflix: { bg: "#000", svg: <><path d="M7 3h3.2v18H7zM13.8 3H17v18h-3.2z" fill="#B1060F"/><path d="M7 3h3.2L17 21h-3.2z" fill="#E50914"/></> },
  "Prime Video": { bg: "#00A8E1", svg: <><text x="12" y="12.5" textAnchor="middle" fontSize="7.2" fontWeight="800" fill={W} fontFamily="Inter, sans-serif" letterSpacing="-.2">prime</text><path d="M5.5 15.2c3.8 2.4 9 2.4 12.6.1" stroke={W} strokeWidth="1.3" fill="none" strokeLinecap="round"/><path d="M16.3 14.4l1.9.8-.5 1.9" stroke={W} strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/></> },
  Hotstar: { bg: "linear-gradient(140deg,#1F80E0,#0C1445)", svg: <path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" fill={W}/> },
  Spotify: { bg: "#121212", svg: <><circle cx="12" cy="12" r="9.5" fill="#1ED760"/><g stroke="#121212" strokeLinecap="round" fill="none"><path d="M6.8 9.3c3.4-1.1 7.3-.8 10.4 1" strokeWidth="1.9"/><path d="M7.5 12.4c2.8-.8 5.9-.5 8.4.9" strokeWidth="1.6"/><path d="M8.2 15.3c2.2-.6 4.5-.4 6.4.7" strokeWidth="1.3"/></g></> },
  "Disney+": { bg: "linear-gradient(160deg,#13306B,#060D24)", svg: <><path d="M4 13.5C6.5 7 16.5 6 20.5 11" stroke="#8FD8FF" strokeWidth="1" fill="none" strokeLinecap="round"/><text x="2.8" y="15.8" textLength="13.4" lengthAdjust="spacingAndGlyphs" fontSize="5.4" fontWeight="700" fontStyle="italic" fill={W} fontFamily="Georgia, serif">Disney</text><path d="M20 12.9v3.6M18.2 14.7h3.6" stroke={W} strokeWidth="1.2" strokeLinecap="round"/></> },
  Twitch: { bg: "#9146FF", svg: <><path d="M6 2.5 3.5 6.5v12.5h4.5v3h3l3-3h3.8l4.7-4.7V2.5z" fill={W}/><path d="M7.5 4.5h12.5v8.8l-2.8 2.8h-3.9l-3 3v-3H7.5z" fill="#9146FF"/><path d="M11.3 7.5v4.3M15.5 7.5v4.3" stroke={W} strokeWidth="1.8"/></> },
  Plex: { bg: "#1F1F1F", svg: <path d="M7.5 3.5h4.8L17 12l-4.7 8.5H7.5L12.2 12z" fill="#EBAF00"/> },
  Browser: { bg: "linear-gradient(150deg,#64748B,#334155)", svg: <g stroke={W} strokeWidth="1.5" fill="none"><circle cx="12" cy="12" r="8.5"/><ellipse cx="12" cy="12" rx="3.7" ry="8.5"/><path d="M3.5 12h17M5.2 7.5h13.6M5.2 16.5h13.6"/></g> },
};

function DPad({ send }) {
  const [act, setAct] = useState(null);
  const dirs = [
    { k: "Up", clip: "polygon(50% 50%,0 0,100% 0)", rot: 0, pos: { top: "9%", left: "50%" } },
    { k: "Right", clip: "polygon(50% 50%,100% 0,100% 100%)", rot: 90, pos: { top: "50%", left: "91%" } },
    { k: "Down", clip: "polygon(50% 50%,100% 100%,0 100%)", rot: 180, pos: { top: "91%", left: "50%" } },
    { k: "Left", clip: "polygon(50% 50%,0 100%,0 0)", rot: 270, pos: { top: "50%", left: "9%" } },
  ];
  const a = dirs.find((d) => d.k === act);
  return (
    <div className="relative mx-auto aspect-square rounded-full ring-pad" style={{ width: "min(74vw, 276px)" }}>
      <div className="absolute inset-0 rounded-full pointer-events-none transition-opacity duration-150"
        style={{ opacity: a ? 1 : 0, transform: `rotate(${a ? a.rot : 0}deg)`, background: "conic-gradient(from -45deg, var(--accent-soft) 0 90deg, transparent 90deg)", WebkitMask: "radial-gradient(circle, transparent 33%, #000 33.5%)", mask: "radial-gradient(circle, transparent 33%, #000 33.5%)" }} />
      {dirs.map((d) => (
        <HoldBtn key={d.k} aria-label={d.k} className="absolute inset-0 rounded-full" style={{ clipPath: d.clip }}
          onFire={() => send(d.k)} onPress={() => setAct(d.k)} onRelease={() => setAct((x) => (x === d.k ? null : x))} />
      ))}
      {dirs.map((d) => (
        <span key={d.k + "i"} className="absolute pointer-events-none transition-colors duration-150"
          style={{ ...d.pos, transform: `translate(-50%,-50%) rotate(${d.rot + 180}deg)`, color: act === d.k ? "var(--accent)" : "var(--muted)" }}>
          <Icon n="down" s={22} w={2.4} />
        </span>
      ))}
      <button type="button" aria-label="OK" onClick={() => send("OK")}
        className="key-accent absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full grid place-items-center text-[17px] font-semibold tracking-wide"
        style={{ width: "40%", height: "40%", boxShadow: "0 10px 30px -8px var(--accent)" }}>OK</button>
    </div>
  );
}

function NavKeys({ send }) {
  const keys = [["Back", "back"], ["Home", "home"], ["Menu", "menu"], ["Input", "input"]];
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {keys.map(([l, i]) => (
        <button key={l} type="button" onClick={() => send(l)} className="key rounded-2xl h-[62px] flex flex-col items-center justify-center gap-1">
          <Icon n={i} s={19} /><span className="text-[11.5px] font-medium muted">{l}</span>
        </button>
      ))}
    </div>
  );
}

function Volume({ vol, setVol, muted, setMuted, send }) {
  const bars = 12, lit = muted ? 0 : Math.round((vol / 100) * bars);
  return (
    <div className="key rounded-2xl h-[60px] grid grid-cols-[64px_1fr_64px] items-center !transform-none" style={{ background: "var(--surface)" }}>
      <HoldBtn aria-label="Volume down" className="h-full grid place-items-center rounded-l-2xl active:bg-[var(--press)] transition-colors"
        onFire={() => { setMuted(false); setVol((v) => Math.max(0, v - 2)); send("Vol -"); }}><Icon n="minus" s={20} w={2.2} /></HoldBtn>
      <button type="button" aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted} onClick={() => { setMuted((m) => !m); send(muted ? "Unmute" : "Mute"); }}
        className="h-full flex items-center justify-center gap-3 border-x" style={{ borderColor: "var(--line)" }}>
        <Icon n={muted ? "volx" : "vol"} s={17} className={muted ? "" : "muted"} />
        <span className="flex items-end gap-[3px] h-4" aria-hidden="true">
          {Array.from({ length: bars }).map((_, i) => (
            <span key={i} className="w-[3px] rounded-full transition-colors duration-150" style={{ height: 6 + i * 0.85, background: i < lit ? "var(--accent)" : "var(--surface-2)" }} />
          ))}
        </span>
        <span className="text-[12px] font-semibold tabular-nums w-6 text-left muted">{muted ? "Off" : vol}</span>
      </button>
      <HoldBtn aria-label="Volume up" className="h-full grid place-items-center rounded-r-2xl active:bg-[var(--press)] transition-colors"
        onFire={() => { setMuted(false); setVol((v) => Math.min(100, v + 2)); send("Vol +"); }}><Icon n="plus" s={20} w={2.2} /></HoldBtn>
    </div>
  );
}

function Touchpad({ send }) {
  const ref = useRef(); const anchor = useRef(null); const moved = useRef(false);
  const [dot, setDot] = useState(null); const [rip, setRip] = useState([]);
  const pos = (e) => { const r = ref.current.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const down = (e) => { ref.current.setPointerCapture(e.pointerId); const p = pos(e); anchor.current = p; moved.current = false; setDot(p); };
  const move = (e) => {
    if (!anchor.current) return;
    const p = pos(e); setDot(p);
    const dx = p.x - anchor.current.x, dy = p.y - anchor.current.y;
    if (Math.hypot(dx, dy) > 44) {
      moved.current = true; anchor.current = p;
      send(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "Right" : "Left") : (dy > 0 ? "Down" : "Up"));
    }
  };
  const up = (e) => {
    if (anchor.current && !moved.current) {
      const p = pos(e), id = Date.now(); send("OK");
      setRip((r) => [...r, { id, ...p }]); setTimeout(() => setRip((r) => r.filter((x) => x.id !== id)), 520);
    }
    anchor.current = null; setDot(null);
  };
  return (
    <div className="flex flex-col gap-3 h-full">
      <div ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="application" aria-label="Touchpad. Swipe to move, tap to select."
        className="relative flex-1 rounded-[28px] ring-pad overflow-hidden touch-none select-none"
        style={{ backgroundImage: "radial-gradient(var(--dot) 1px, transparent 1.2px)", backgroundSize: "18px 18px" }}>
        <div className="absolute inset-0 grid place-items-center pointer-events-none transition-opacity duration-200" style={{ opacity: dot ? 0 : 1 }}>
          <div className="text-center">
            <p className="text-[15px] font-medium">Swipe to move</p>
            <p className="text-[13px] muted mt-1">Tap anywhere to select</p>
          </div>
        </div>
        {dot && <span className="absolute w-14 h-14 rounded-full pointer-events-none" style={{ left: dot.x, top: dot.y, transform: "translate(-50%,-50%)", background: "var(--accent-soft)", border: "1.5px solid var(--accent)" }} />}
        {rip.map((r) => <span key={r.id} className="absolute w-40 h-40 rounded-full pointer-events-none" style={{ left: r.x, top: r.y, background: "var(--accent)", animation: "ripple .5s ease-out forwards" }} />)}
      </div>
      <NavKeys send={send} />
    </div>
  );
}

function TypePanel({ send, device }) {
  const [text, setText] = useState(""); const [listening, setListening] = useState(false);
  const ta = useRef(); const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const speak = () => {
    if (listening) { clearTimeout(timer.current); setListening(false); return; }
    setListening(true); send("Listening");
    timer.current = setTimeout(() => { setListening(false); setText((t) => t || "Interstellar"); }, 1800);
  };
  const keys = [
    { l: listening ? "Stop" : "Speak", i: "mic", f: speak, on: listening },
    { l: "Delete", i: "del", hold: () => setText((t) => t.slice(0, -1)) },
    { l: "Enter", i: "enter", f: () => send("Enter") },
    { l: "Clear", i: "x", f: () => { setText(""); ta.current && ta.current.focus(); } },
  ];
  return (
    <div className="flex flex-col gap-3 h-full">
      <div className="relative flex-1 rounded-[28px] ring-pad p-5 flex flex-col">
        <textarea ref={ta} value={text} onChange={(e) => setText(e.target.value)} placeholder="What do you want to watch?" aria-label="Text to send"
          className="flex-1 w-full resize-none bg-transparent outline-none text-[22px] leading-snug font-medium placeholder:text-[var(--muted)] placeholder:opacity-70" style={{ color: "var(--text)" }} />
        <div className="flex items-center justify-between text-[12px] muted pt-3">
          {listening ? (
            <span className="flex items-center gap-2" style={{ color: "var(--accent)" }}>
              <span className="flex items-center gap-[3px] h-3.5">{[0, 1, 2, 3].map((i) => <span key={i} className="w-[3px] h-full rounded-full origin-bottom" style={{ background: "var(--accent)", animation: `bar .9s ${i * 0.12}s ease-in-out infinite` }} />)}</span>
              Listening…
            </span>
          ) : <span>Live on {device}</span>}
          <span className="tabular-nums">{text.length}</span>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {keys.map((k) => {
          const cls = "rounded-2xl h-[62px] flex flex-col items-center justify-center gap-1 " + (k.on ? "key-accent" : "key");
          const inner = <><Icon n={k.i} s={19} /><span className={"text-[11.5px] font-medium " + (k.on ? "" : "muted")}>{k.l}</span></>;
          return k.hold
            ? <HoldBtn key={k.l} aria-label={k.l} className={cls} onFire={k.hold}>{inner}</HoldBtn>
            : <button key={k.l} type="button" aria-pressed={k.on || undefined} onClick={k.f} className={cls}>{inner}</button>;
        })}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={!text} onClick={() => send("Typed")} className="key rounded-2xl h-[54px] flex items-center justify-center gap-2 text-[14.5px] font-semibold disabled:opacity-40"><Icon n="tv" s={18} />Type on TV</button>
        <button type="button" disabled={!text} onClick={() => send(`Search "${text.slice(0, 14)}"`)} className="key-accent rounded-2xl h-[54px] flex items-center justify-center gap-2 text-[14.5px] font-semibold disabled:opacity-40"><Icon n="search" s={18} w={2.1} />Search</button>
      </div>
    </div>
  );
}

function AppsPanel({ send }) {
  return (
    <div className="h-full overflow-y-auto -mx-1 px-1">
      <p className="text-[12px] font-semibold uppercase tracking-[.08em] muted mb-3 px-1">Installed</p>
      <div className="grid grid-cols-3 gap-2.5">
        {APPS.map((a) => (
          <button key={a.n} type="button" onClick={() => send(`Opening ${a.s || a.n}`)} className="key rounded-[22px] aspect-[1/1.05] flex flex-col items-center justify-center gap-2.5">
            <AppGlyph app={a} size={52} />
            <span className="text-[12.5px] font-medium">{a.n}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function CastSheet({ device, cast, secs, audio, setAudio, onStart, onStop, onClose }) {
  const live = cast === "live", starting = cast === "starting";
  const mm = String(Math.floor(secs / 60)).padStart(2, "0"), ss = String(secs % 60).padStart(2, "0");
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Screencast">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative rounded-t-[32px] ring-pad px-5 pt-3 pb-6" style={{ animation: "up .28s cubic-bezier(.3,.7,.2,1)" }}>
        <div className="mx-auto w-10 h-1 rounded-full mb-5" style={{ background: "var(--surface-2)" }} />
        <div className="flex items-start justify-between mb-5">
          <div>
            <h2 className="text-[19px] font-semibold tracking-[-0.01em]">Screencast</h2>
            <p className="text-[13px] muted mt-0.5">Mirror your phone screen to {device}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="key w-9 h-9 rounded-full grid place-items-center"><Icon n="x" s={16} w={2.2} /></button>
        </div>

        <div className="relative rounded-3xl h-40 grid place-items-center mb-4 overflow-hidden" style={{ background: "var(--surface-2)" }}>
          {(live || starting) && [0, 1].map((i) => (
            <span key={i} className="absolute w-28 h-28 rounded-full" style={{ border: "1.5px solid var(--accent)", animation: `wave 2s ${i}s ease-out infinite` }} />
          ))}
          <div className="relative text-center" style={{ color: live ? "var(--accent)" : "var(--muted)" }}>
            <Icon n="cast" s={34} w={1.6} className="mx-auto" />
            <p className="text-[13px] font-medium mt-2" style={{ color: live ? "var(--text)" : undefined }}>
              {live ? <>Live on {device} · <span className="tabular-nums">{mm}:{ss}</span></> : starting ? "Connecting…" : "Not casting"}
            </p>
          </div>
        </div>

        <button type="button" role="switch" aria-checked={audio} onClick={() => setAudio((a) => !a)} className="w-full flex items-center justify-between rounded-2xl px-4 h-14 mb-4" style={{ background: "var(--surface-2)" }}>
          <span className="flex items-center gap-3 text-[14px] font-medium"><Icon n="vol" s={18} className="muted" />Play audio on TV</span>
          <span className="w-11 h-6 rounded-full p-0.5 transition-colors" style={{ background: audio ? "var(--accent)" : "var(--press)" }}>
            <span className="block w-5 h-5 rounded-full bg-white transition-transform" style={{ transform: audio ? "translateX(20px)" : "none" }} />
          </span>
        </button>

        {live
          ? <button type="button" onClick={onStop} className="w-full h-[54px] rounded-2xl text-[15px] font-semibold text-white" style={{ background: "#F04438" }}>Stop casting</button>
          : <button type="button" disabled={starting} onClick={onStart} className="key-accent w-full h-[54px] rounded-2xl text-[15px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60"><Icon n="cast" s={18} w={2} />{starting ? "Connecting…" : "Start casting"}</button>}
      </div>
    </div>
  );
}

export default function App() {
  const [cast, setCast] = useState("idle"); // idle | starting | live
  const [castOpen, setCastOpen] = useState(false);
  const [castSecs, setCastSecs] = useState(0);
  const [castAudio, setCastAudio] = useState(true);
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState(0);
  const [vol, setVol] = useState(36);
  const [muted, setMuted] = useState(false);
  const [on, setOn] = useState(true);
  const [dev, setDev] = useState(0);
  const [picker, setPicker] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [last, setLast] = useState(null);
  const lt = useRef();

  const send = useCallback((label) => {
    buzz(); setLast(label);
    clearTimeout(lt.current); lt.current = setTimeout(() => setLast(null), 1300);
  }, []);

  useEffect(() => {
    const h = (e) => {
      if (TABS[tab].k !== "remote" || !on || /TEXTAREA|INPUT/.test(e.target.tagName)) return;
      const map = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Escape: "Back", Backspace: "Back" };
      if (map[e.key]) { e.preventDefault(); send(map[e.key]); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [tab, on, send]);

  const switchDevice = (i) => {
    setPicker(false); if (i === dev) return;
    setDev(i); setConnecting(true); setTimeout(() => setConnecting(false), 900);
  };

  // Screencast: replace the timeout with your real cast/mirror call
  useEffect(() => {
    if (cast !== "live") return;
    const iv = setInterval(() => setCastSecs((s) => s + 1), 1000);
    return () => clearInterval(iv);
  }, [cast]);
  const castT = useRef();
  useEffect(() => { if (!on) { clearTimeout(castT.current); setCast("idle"); } }, [on]);
  const startCast = () => { setCast("starting"); setCastSecs(0); buzz(); castT.current = setTimeout(() => setCast("live"), 1200); };
  const stopCast = () => { clearTimeout(castT.current); setCast("idle"); buzz(); };
  const castLive = cast === "live";

  const d = DEVICES[dev];
  const status = !on ? "Standby" : connecting ? "Connecting…" : last ? last : "Connected";
  const dotColor = !on ? "var(--muted)" : connecting ? "#F5A524" : "#22C55E";

  return (
    <div className={"rt min-h-screen w-full grid place-items-center sm:p-6 " + (dark ? "dark" : "light")} style={{ background: "var(--outer)" }}>
      <style>{CSS}</style>
      <main className="relative w-full sm:w-[400px] h-[100dvh] sm:h-[min(860px,calc(100dvh-48px))] sm:rounded-[44px] overflow-hidden flex flex-col px-5 pt-6 pb-4 gap-5"
        style={{ background: "var(--bg)", color: "var(--text)", boxShadow: "0 40px 80px -30px rgba(0,0,0,.45)" }}>

        {/* Header */}
        <header className="flex items-start justify-between relative z-20">
          <div className="relative">
            <button type="button" onClick={() => setPicker((p) => !p)} aria-expanded={picker} aria-haspopup="listbox" className="text-left rounded-xl -m-1 p-1">
              <span className="flex items-center gap-1.5 text-[22px] font-semibold tracking-[-0.02em]">{d.name}<Icon n="down" s={16} w={2.2} className={"muted transition-transform " + (picker ? "rotate-180" : "")} /></span>
              <span className="flex items-center gap-2 text-[12.5px] muted mt-0.5">
                <span className="relative flex w-2 h-2">
                  {on && !connecting && <span className="absolute inset-0 rounded-full animate-ping opacity-40" style={{ background: dotColor, animationDuration: "2.4s" }} />}
                  <span className="relative w-2 h-2 rounded-full" style={{ background: dotColor }} />
                </span>
                <span className="tabular-nums">{d.ip}</span><span>·</span>
                <span key={status} style={{ color: last && on ? "var(--text)" : undefined, animation: "pop .18s ease-out" }}>{status}</span>
              </span>
            </button>
            {picker && (
              <div role="listbox" className="absolute left-0 top-full mt-2 w-60 rounded-2xl ring-pad p-1.5" style={{ animation: "pop .16s ease-out" }}>
                {DEVICES.map((x, i) => (
                  <button key={x.ip} role="option" aria-selected={i === dev} type="button" onClick={() => switchDevice(i)} className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-[var(--surface-2)]">
                    <span><span className="block text-[14px] font-medium">{x.name}</span><span className="block text-[12px] muted tabular-nums">{x.ip}</span></span>
                    {i === dev && <span style={{ color: "var(--accent)" }}><Icon n="check" s={18} w={2.2} /></span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="Screencast" disabled={!on} onClick={() => setCastOpen(true)}
              className={(castLive ? "key-accent" : "key") + " w-11 h-11 rounded-full grid place-items-center disabled:opacity-40"}><Icon n="cast" s={18} /></button>
            <button type="button" aria-label={dark ? "Light theme" : "Dark theme"} onClick={() => setDark((v) => !v)} className="key w-11 h-11 rounded-full grid place-items-center"><Icon n={dark ? "sun" : "moon"} s={18} /></button>
            <button type="button" aria-label={on ? "Turn TV off" : "Turn TV on"} aria-pressed={on} onClick={() => { setOn((v) => !v); buzz(); }}
              className="key w-11 h-11 rounded-full grid place-items-center" style={{ color: on ? "#F04438" : "var(--muted)" }}><Icon n="power" s={18} w={2.1} /></button>
          </div>
        </header>
        {picker && <div className="absolute inset-0 z-10" onClick={() => setPicker(false)} />}

        {/* Content */}
        {castLive && (
          <button type="button" onClick={() => setCastOpen(true)} className="-mt-1 flex items-center justify-between rounded-2xl px-4 h-11 text-[13px] font-medium"
            style={{ background: "var(--accent-soft)", color: "var(--text)", animation: "pop .2s ease-out" }}>
            <span className="flex items-center gap-2.5"><span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "var(--accent)" }} />Casting to {d.name}</span>
            <span className="tabular-nums muted">{String(Math.floor(castSecs / 60)).padStart(2, "0")}:{String(castSecs % 60).padStart(2, "0")}</span>
          </button>
        )}
        <section className="relative flex-1 min-h-0">
          <div className={"h-full transition-opacity duration-200 " + (on ? "" : "opacity-25 pointer-events-none")} aria-hidden={!on}>
            {tab === 0 && (
              <div className="h-full flex flex-col gap-3">
                <div className="flex-1 grid place-items-center min-h-[240px]"><DPad send={send} /></div>
                <NavKeys send={send} />
                <Volume vol={vol} setVol={setVol} muted={muted} setMuted={setMuted} send={send} />
              </div>
            )}
            {tab === 1 && <Touchpad send={send} />}
            {tab === 2 && <TypePanel send={send} device={d.name} />}
            {tab === 3 && <AppsPanel send={send} />}
          </div>
          {!on && (
            <div className="absolute inset-0 grid place-items-center">
              <div className="text-center">
                <p className="text-[17px] font-semibold">{d.name} is in standby</p>
                <p className="text-[13px] muted mt-1 mb-5">Wake it to start controlling</p>
                <button type="button" onClick={() => { setOn(true); buzz(); }} className="key-accent rounded-full h-12 px-6 inline-flex items-center gap-2 text-[14.5px] font-semibold"><Icon n="power" s={18} w={2.1} />Turn on</button>
              </div>
            </div>
          )}
        </section>

        {/* Tab bar */}
        <nav className="relative rounded-[22px] ring-pad p-1.5 grid grid-cols-4" aria-label="Modes">
          <span className="absolute top-1.5 bottom-1.5 left-1.5 rounded-[17px] transition-transform duration-300 ease-[cubic-bezier(.3,.7,.2,1)]"
            style={{ width: "calc((100% - 12px) / 4)", transform: `translateX(${tab * 100}%)`, background: "var(--accent)" }} />
          {TABS.map((t, i) => (
            <button key={t.k} type="button" onClick={() => setTab(i)} aria-current={tab === i ? "page" : undefined}
              className="relative z-10 h-[54px] flex flex-col items-center justify-center gap-1 rounded-[17px] transition-colors duration-200"
              style={{ color: tab === i ? "#fff" : "var(--muted)" }}>
              <Icon n={t.i} s={19} w={tab === i ? 2 : 1.8} />
              <span className="text-[11px] font-semibold">{t.l}</span>
            </button>
          ))}
        </nav>
        {castOpen && (
          <CastSheet device={d.name} cast={cast} secs={castSecs} audio={castAudio} setAudio={setCastAudio}
            onStart={startCast} onStop={stopCast} onClose={() => setCastOpen(false)} />
        )}
      </main>
    </div>
  );
}
