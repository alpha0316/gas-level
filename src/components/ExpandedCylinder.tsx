import type React from 'react';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { CloseIcon } from './Icons';
import { clamp } from '../lib/gas';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The small card this view grows out of and shrinks back into. */
  card: React.RefObject<HTMLElement>;
  /** Holds the one live cylinder. It is moved between the card and this view, so the liquid never restarts. */
  host: HTMLElement;
  hint: string;
  children: React.ReactNode;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** How large the engine draws the cylinder in a given box (see resize() in engine/cylinder.ts). */
const fit = (w: number, h: number) => Math.min(h / 2.62, w / 1.2);

/** The full view. One number, p, runs from 0 (the card) to 1 (full), so it can be reversed or dragged at any point. */
export function ExpandedCylinder({ open, onClose, card, host, hint, children }: Props) {
  const root = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null), closeBtn = useRef<HTMLButtonElement>(null);
  const p = useRef(0), raf = useRef(0), openRef = useRef(open);
  const drag = useRef({ id: -1, y0: 0, p0: 1, lastY: 0, lastT: 0, v: 0 });
  openRef.current = open;

  const apply = (v: number) => {
    p.current = v;
    const el = panel.current!, c = card.current;
    root.current!.style.visibility = v > 0 ? 'visible' : 'hidden';
    scrim.current!.style.opacity = String(v);
    const late = String(clamp((v - 0.55) / 0.45, 0, 1));
    el.querySelectorAll<HTMLElement>('[data-late]').forEach(x => { x.style.opacity = late; });
    el.classList.toggle('settled', v >= 1);
    if (v >= 1 || !c) { el.style.clipPath = ''; host.style.transform = ''; return; }
    // measured every frame, so it still lands on the card if the page scrolls or the phone turns
    const L = el.getBoundingClientRect(), C = c.getBoundingClientRect(), D = (c.closest('.dash') ?? c).getBoundingClientRect();
    const k = 1 - v;
    const top = Math.max(C.top, D.top) - L.top, bottom = L.bottom - Math.min(C.bottom, D.bottom);
    el.style.clipPath = `inset(${Math.max(0, top) * k}px ${Math.max(0, L.right - C.right) * k}px ${Math.max(0, bottom) * k}px ${Math.max(0, C.left - L.left) * k}px round 24px)`;
    const s = slot.current!, sw = s.offsetWidth, sh = s.offsetHeight;
    const sx = L.left + el.clientLeft + s.offsetLeft + sw / 2, sy = L.top + el.clientTop + s.offsetTop + sh / 2;
    const scale = lerp(fit(C.width, C.height) / fit(sw, sh), 1, v);
    host.style.transform = `translate(${(C.left + C.width / 2 - sx) * k}px, ${(C.top + C.height / 2 - sy) * k}px) scale(${scale})`;
  };
  const raise = () => { if (host.parentElement !== slot.current) slot.current!.appendChild(host); };
  const land = () => { host.style.transform = ''; card.current?.appendChild(host); };
  const run = (to: 0 | 1) => {
    cancelAnimationFrame(raf.current);
    const from = p.current, ms = (to ? 560 : 440) * Math.max(0.45, Math.abs(to - from));
    const finish = () => { apply(to); if (!to) { land(); if (!reducedMotion()) card.current?.querySelector('.expand')?.animate([{ opacity: 0 }, { opacity: 1 }], 220); } };
    if (reducedMotion() || from === to) { finish(); return; }
    let last = 0, spent = 0;
    const step = (now: number) => {
      // a slow frame (resizing the canvas is one) pauses the movement instead of skipping part of it
      spent += last ? Math.min(34, now - last) : 0;
      last = now;
      const t = Math.min(1, spent / ms);
      if (t >= 1) { finish(); return; }
      apply(lerp(from, to, 1 - Math.pow(1 - t, to ? 4 : 3)));
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  };

  useLayoutEffect(() => {
    if (open) { raise(); apply(Math.max(p.current, 0.0001)); run(1); }
    else if (p.current > 0) run(0);
    else land();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus({ preventScroll: true });
    return () => back?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const release = () => { drag.current.id = -1; run(1); };
  const handlers = {
    onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
      if (!openRef.current || drag.current.id !== -1) return;
      cancelAnimationFrame(raf.current);
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, y0: e.clientY, p0: p.current, lastY: e.clientY, lastT: e.timeStamp, v: 0 };
    },
    onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      if (e.pointerId !== d.id) return;
      d.v = d.v * 0.4 + ((e.clientY - d.lastY) / Math.max(1, e.timeStamp - d.lastT)) * 0.6;
      d.lastY = e.clientY; d.lastT = e.timeStamp;
      apply(clamp(d.p0 - (e.clientY - d.y0) / (panel.current!.offsetHeight * 0.6), 0.02, 1));
    },
    onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      if (e.pointerId !== d.id) return;
      const flick = e.timeStamp - d.lastT < 80 ? d.v : 0;
      if (flick > 0.5 || (p.current < 0.65 && flick > -0.3)) { d.id = -1; onClose(); } else release();
    },
    onPointerCancel(e: React.PointerEvent<HTMLDivElement>) { if (e.pointerId === drag.current.id) release(); },
  };

  return (
    <div ref={root} className={'full' + (open ? ' open' : '')} aria-hidden={!open}>
      <div ref={scrim} className="scrim" />
      <div ref={panel} className="fcard">
        <div ref={slot} className="cyl-slot" />
        <div className="fgrab" data-late {...handlers}><div className="grab" /><p className="fhint">{hint}</p></div>
        <button ref={closeBtn} className="round-btn close" data-late aria-label="Close the full view" onClick={onClose}><CloseIcon /></button>
        <div className="fhud" data-late>{children}</div>
      </div>
    </div>
  );
}
