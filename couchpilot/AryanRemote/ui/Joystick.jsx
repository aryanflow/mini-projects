import React, { useState, useRef, useEffect } from "react";
import { Icon, HoldBtn, buzz } from "./design-parts.jsx";

/* The OK button is a gooey stick: drag to move (hold to repeat), tap to select. The ring arrows still work. */
const DIRS = [
  { k: "Up", clip: "polygon(50% 50%,0 0,100% 0)", rot: 180, pos: { top: "9%", left: "50%" } },
  { k: "Right", clip: "polygon(50% 50%,100% 0,100% 100%)", rot: 270, pos: { top: "50%", left: "91%" } },
  { k: "Down", clip: "polygon(50% 50%,100% 100%,0 100%)", rot: 0, pos: { top: "91%", left: "50%" } },
  { k: "Left", clip: "polygon(50% 50%,0 100%,0 0)", rot: 90, pos: { top: "50%", left: "9%" } },
];
const REACH = 25; // how far the stick travels, in percent of the pad

export default function Joystick({ send }) {
  const pad = useRef();
  const [at, setAt] = useState({ x: 0, y: 0 });
  const [held, setHeld] = useState(false);
  const [dir, setDir] = useState(null);
  const g = useRef({ start: null, dir: null, moved: false, wait: 0, repeat: 0 });
  const fire = useRef(send); fire.current = send;

  const stopRepeat = () => { clearTimeout(g.current.wait); clearInterval(g.current.repeat); };
  useEffect(() => stopRepeat, []);

  const steer = (next) => {
    if (next === g.current.dir) return;
    stopRepeat(); g.current.dir = next; setDir(next);
    if (!next) return;
    fire.current(next);
    g.current.wait = setTimeout(() => { g.current.repeat = setInterval(() => fire.current(next), 140); }, 380);
  };
  const down = (e) => {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    g.current.start = { x: e.clientX, y: e.clientY }; g.current.moved = false; setHeld(true); buzz();
  };
  const move = (e) => {
    const s = g.current.start;
    if (!s) return;
    const size = pad.current.getBoundingClientRect().width;
    let x = ((e.clientX - s.x) / size) * 100, y = ((e.clientY - s.y) / size) * 100;
    const length = Math.hypot(x, y);
    if (length > 3) g.current.moved = true;
    if (length > REACH) { x *= REACH / length; y *= REACH / length; }
    setAt({ x, y });
    steer(length < REACH * 0.5 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? "Right" : "Left") : (y > 0 ? "Down" : "Up"));
  };
  const up = (e) => {
    if (!g.current.start) return;
    if (!g.current.moved && e.type === "pointerup") fire.current("OK");
    g.current.start = null; steer(null); setHeld(false); setAt({ x: 0, y: 0 });
  };

  const spring = held ? "transform .05s linear" : "transform .45s cubic-bezier(.3,1.9,.45,1)";
  const shift = (part) => ({ transform: `translate(${at.x * part}px, ${at.y * part}px)`, transition: spring });
  return (
    <div ref={pad} className="relative mx-auto aspect-square rounded-full ring-pad" style={{ width: "min(76vw, 292px, 37vh)" }}>
      {DIRS.map((d) => (
        <HoldBtn key={d.k} aria-label={d.k} className="absolute inset-0 rounded-full" style={{ clipPath: d.clip }} onFire={() => send(d.k)} />
      ))}
      {DIRS.map((d) => (
        <span key={d.k + "i"} className="absolute pointer-events-none" style={{ ...d.pos, transform: `translate(-50%,-50%) rotate(${d.rot}deg) scale(${dir === d.k ? 1.35 : 1})`, color: dir === d.k ? "var(--accent)" : "var(--muted)", transition: "transform .2s, color .2s" }}>
          <Icon n="down" s={22} w={2.4} />
        </span>
      ))}
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" aria-hidden="true">
        <defs>
          <filter id="goo" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation="2.6" />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
          </filter>
        </defs>
        <g filter="url(#goo)" fill="var(--accent)">
          <circle cx="50" cy="50" r={held ? 14 : 18} style={{ transition: "r .2s" }} />
          <circle cx="50" cy="50" r="10" style={shift(0.35)} />
          <circle cx="50" cy="50" r="11" style={shift(0.68)} />
          <circle cx="50" cy="50" r="19.5" style={shift(1)} />
        </g>
      </svg>
      <button type="button" aria-label="OK. Drag to move." onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}
        className="absolute rounded-full grid place-items-center text-[17px] font-semibold tracking-wide text-white touch-none select-none"
        style={{ left: `${30 + at.x}%`, top: `${30 + at.y}%`, width: "40%", height: "40%", transition: held ? "none" : "left .45s cubic-bezier(.3,1.9,.45,1), top .45s cubic-bezier(.3,1.9,.45,1)",
          filter: "drop-shadow(0 8px 14px rgba(80,60,220,.35))" }}>OK</button>
    </div>
  );
}
