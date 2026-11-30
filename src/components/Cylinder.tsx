import { useEffect, useRef, useState } from 'react';
import { createCylinder } from '../engine/cylinder';
import { tilt } from '../lib/tilt';

export interface CylinderStats { collisionsPerSecond: number; bubbles: number }

interface Props {
  level: number;
  label: string;
  /** Called a few times a second with live bubble numbers. */
  onStats?: (s: CylinderStats) => void;
  /** A one-off push to the liquid, e.g. when the full view opens. */
  jolt?: number;
  className?: string;
  handlers?: React.HTMLAttributes<HTMLDivElement>;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Cylinder({ level, label, onStats, jolt = 0, className = 'cyl', handlers }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const levelRef = useRef(level);
  const statsRef = useRef(onStats);
  const joltRef = useRef(jolt);
  const [failed, setFailed] = useState(false);
  levelRef.current = level;
  statsRef.current = onStats;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const engine = createCylinder(canvas, { reducedMotion: reducedMotion() });
    if (!engine) { setFailed(true); return; }
    let shown = level, last = performance.now(), statT = 0, raf = 0, visible = true;
    const size = () => {
      const r = canvas.getBoundingClientRect();
      engine.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, 2));
      // resizing clears the canvas, so redraw before the browser paints
      if (r.width) engine.frame(0, performance.now() / 1000, tilt.value, shown, tilt.pitch, tilt.pushX, tilt.pushY);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    size();
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    const loop = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      if (joltRef.current) { engine.jolt(joltRef.current); joltRef.current = 0; }
      shown += (levelRef.current - shown) * Math.min(1, dt * 3.5);
      if (visible) engine.frame(dt, now / 1000, tilt.value, shown, tilt.pitch, tilt.pushX, tilt.pushY);
      statT += dt;
      if (statsRef.current && statT > 0.25) { statT = 0; statsRef.current(engine.stats()); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); engine.dispose(); };
    // the engine lives for the life of the component; level and callbacks are read through refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (jolt) joltRef.current = jolt; }, [jolt]);

  return (
    <div className={className} role="img" aria-label={label} {...handlers}>
      {failed
        ? <p className="nogl">This view needs WebGL, which this browser has turned off.</p>
        : <canvas ref={canvasRef} aria-hidden="true" />}
    </div>
  );
}
