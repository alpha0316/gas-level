import type React from 'react';
import { useEffect, useRef } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  variant?: 'how';
  children: React.ReactNode;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A sheet that slides up from the bottom of the app, grows or shrinks smoothly when its content changes,
 * and slides away again. Escape, a tap on the dimmed area or a swipe down on its top edge closes it.
 */
export function BottomSheet({ open, onClose, labelledBy, variant, children }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const openRef = useRef(open);
  const drag = useRef({ id: -1, y0: 0, dy: 0, lastY: 0, lastT: 0, v: 0 });

  useEffect(() => {
    if (!open) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => sheet.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }), 60);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => { clearTimeout(t); removeEventListener('keydown', onKey); returnTo.current?.focus({ preventScroll: true }); };
  }, [open, onClose]);

  // animate the sheet's height from what is on screen now to what the new content needs
  useEffect(() => {
    const s = sheet.current!, body = inner.current!;
    let shownH = s.offsetHeight, anim: Animation | null = null;
    const ro = new ResizeObserver(() => {
      const from = anim?.playState === 'running' ? s.offsetHeight : shownH;
      anim?.cancel();
      anim = null;
      const to = shownH = s.offsetHeight;
      // openRef lags one resize behind an opening, so content that arrives with the slide does not also resize
      const settled = openRef.current && Math.abs(to - from) > 1;
      // the auto-refill section animates its own height; the sheet simply follows it
      const follows = body.querySelector('.auto-wrap')?.getAnimations().length;
      if (!settled || follows || reducedMotion()) return;
      anim = s.animate([{ height: from + 'px', overflow: 'hidden' }, { height: to + 'px', overflow: 'hidden' }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' });
    });
    ro.observe(body);
    return () => { ro.disconnect(); anim?.cancel(); };
  }, []);
  useEffect(() => {
    if (!open) { openRef.current = false; return; }
    const t = setTimeout(() => { openRef.current = true; }, 120);
    return () => clearTimeout(t);
  }, [open]);

  const follow = (dy: number) => {
    const s = sheet.current!;
    s.style.transition = dim.current!.style.transition = 'none';
    s.style.transform = `translateY(${dy}px)`;
    dim.current!.style.opacity = String(Math.min(1, Math.max(0, 1 - dy / s.offsetHeight)));
  };
  // clearing the inline styles lets the CSS transition carry on from wherever the finger left the sheet
  const release = () => {
    drag.current.id = -1;
    for (const el of [sheet.current!, dim.current!]) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }
  };
  const handlers = {
    onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
      if (!open || drag.current.id !== -1) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      // start from where the sheet is now, so it can be caught mid-slide
      const at = new DOMMatrix(getComputedStyle(sheet.current!).transform).m42;
      drag.current = { id: e.pointerId, y0: e.clientY - at, dy: at, lastY: e.clientY, lastT: e.timeStamp, v: 0 };
      follow(at);
    },
    onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      if (e.pointerId !== d.id) return;
      const raw = e.clientY - d.y0, dt = Math.max(1, e.timeStamp - d.lastT);
      d.v = d.v * 0.4 + ((e.clientY - d.lastY) / dt) * 0.6;
      d.lastY = e.clientY; d.lastT = e.timeStamp;
      d.dy = raw > 0 ? raw : Math.max(-8, raw * 0.12);   // a little give upwards
      follow(d.dy);
    },
    onPointerUp(e: React.PointerEvent<HTMLDivElement>) {
      const d = drag.current;
      if (e.pointerId !== d.id) return;
      const flick = e.timeStamp - d.lastT < 80 ? d.v : 0;
      const shut = flick > 0.5 || (d.dy > sheet.current!.offsetHeight * 0.3 && flick > -0.3);
      release();
      if (shut) onClose();
    },
    onPointerCancel(e: React.PointerEvent<HTMLDivElement>) { if (e.pointerId === drag.current.id) release(); },
  };

  return (
    <div className={'sheet-wrap' + (open ? ' open' : '')} aria-hidden={!open}>
      <div ref={dim} className="dim" onClick={onClose} />
      <div ref={sheet} className={'sheet' + (variant ? ' ' + variant : '')} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <div className="grab-zone" {...handlers}><div className="grab" /></div>
        <div ref={inner} className="sheet-inner">{children}</div>
      </div>
    </div>
  );
}
