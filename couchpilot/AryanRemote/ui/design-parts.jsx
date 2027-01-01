// Generated from "aryantv-remote (1).jsx"
import React, { useState, useEffect, useRef } from "react";
const CSS = `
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
  const L = LOGOS[app.name === "Hotstar" ? "Hotstar" : app.name];
  return (
    <span className="grid place-items-center shrink-0 overflow-hidden" style={{ width: size, height: size, borderRadius: size * 0.28, background: L ? L.bg : "var(--surface-2)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.08), 0 6px 16px -6px rgba(0,0,0,.5)" }}>
      {L ? <svg viewBox="0 0 24 24" width={size * 0.72} height={size * 0.72} aria-hidden="true">{L.svg}</svg>
         : <span style={{ fontSize: size * 0.42, fontWeight: 700, color: "var(--accent)" }}>{app.name[0].toUpperCase()}</span>}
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
    <div className="relative mx-auto aspect-square rounded-full ring-pad" style={{ width: "min(74vw, 276px, 36vh)" }}>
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


export { CSS, Icon, HoldBtn, AppGlyph, DPad, NavKeys, buzz };
