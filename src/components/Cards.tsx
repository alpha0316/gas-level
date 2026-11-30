import { useRef } from 'react';
import { DAY_LONG, PRICE_PER_KG, clamp, fmtKg, kgLeft, kgPerDay, kgUsed, weekUse } from '../lib/gas';

/* ---------- Usage: the level slider and its three numbers ---------- */
export function UsageCard({ level, onChange }: { level: number; onChange: (l: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const fromPointer = (x: number) => { const r = track.current!.getBoundingClientRect(); return clamp((x - r.left) / r.width, 0, 1); };
  const pct = Math.round(level * 100), p = level * 100 + '%';
  return (
    <section className="card usage" aria-label="Usage">
      <h3>Usage</h3>
      <div
        ref={track} className="track" role="slider" tabIndex={0} aria-label="Gas level"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-valuetext={`${pct} percent`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('dragging'); onChange(fromPointer(e.clientX)); }}
        onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) onChange(fromPointer(e.clientX)); }}
        onPointerUp={e => e.currentTarget.classList.remove('dragging')}
        onKeyDown={e => {
          const step = e.shiftKey ? 0.1 : 0.01;
          const next = ({ ArrowRight: level + step, ArrowUp: level + step, ArrowLeft: level - step, ArrowDown: level - step, Home: 0, End: 1 } as Record<string, number>)[e.key];
          if (next !== undefined) { e.preventDefault(); onChange(clamp(next, 0, 1)); }
        }}
      >
        <div className="fill" style={{ width: p }} />
        <div className="dash-line" style={{ left: p }} />
        <div className="knob" style={{ left: p }} />
      </div>
      <div className="minmax"><span>MIN</span><span>MAX</span></div>
      <div className="stats">
        <Stat label="Level" value={`${pct}%`} fill={level} />
        <Stat label="Amount Used" value={'₵' + Math.round(kgUsed(level) * PRICE_PER_KG)} fill={1 - level} />
        <Stat label="Remaining" value={fmtKg(kgLeft(level))} fill={level} tiny />
      </div>
    </section>
  );
}
function Stat({ label, value, fill, tiny }: { label: string; value: string; fill: number; tiny?: boolean }) {
  return (
    <div className="stat">
      <span className="bar"><i style={{ height: 32 * fill }} /></span>
      <div><span className={'l' + (tiny ? ' tiny' : '')}>{label}</span><span className="v">{value}</span></div>
    </div>
  );
}

/* ---------- This week: daily bars that follow the level ---------- */
const BAR_W = [9, 10, 10, 10, 11, 9, 10];
const COLOUR = { ok: 'var(--green)', warn: 'var(--orange)', high: 'var(--red)' };
export function WeekCard({ level }: { level: number }) {
  const days = weekUse(level), rate = kgPerDay(level);
  const px = Math.min(45.8, 40 / Math.max(...days.map(d => d.kg), 0.01));   // heavy weeks rescale to fit
  const peak = days.reduce((b, d, i) => (d.kg > days[b].kg ? i : b), 0);
  return (
    <section className="card mini" aria-label="This week">
      <div className="tt"><b>This Week</b><span>30th Nov - 6th Dec</span></div>
      <div className="bars" aria-hidden="true">
        {days.map((d, i) => (
          <div key={i} style={{ width: BAR_W[i] }}>
            <i style={{ height: Math.min(42, d.kg * px), background: COLOUR[d.severity], bottom: d.severity === 'ok' ? 0 : -1 }} />
          </div>
        ))}
      </div>
      <svg className="avg" viewBox="0 0 158 9" aria-hidden="true" style={{ top: 73 + 42 - Math.min(42, rate * px) - 4.5 }}>
        <path d="M0 0.5l5 4-5 4z" fill="#C7CBD1" /><line x1="8" y1="4.5" x2="158" y2="4.5" stroke="#C7CBD1" strokeWidth="1" strokeDasharray="2 2" />
      </svg>
      <p className="sr">{`This week you used ${kgUsed(level).toFixed(1)} kg, about ${rate.toFixed(2)} kg a day. Heaviest day: ${DAY_LONG[peak]}.`}</p>
      <div className="days" aria-hidden="true">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((l, i) => <span key={i} className={days[i].severity !== 'ok' ? 'on' : ''}>{l}</span>)}
      </div>
    </section>
  );
}

/* ---------- kg per day: the gauge ---------- */
export function RateCard({ level }: { level: number }) {
  const rate = kgPerDay(level), ang = clamp((rate - 0.53) * 180, -84, 84);
  return (
    <section className="card mini" aria-label={`Daily use, ${rate.toFixed(2)} kilograms per day`}>
      <div className="tt"><b>{rate.toFixed(2)}</b><span>kg per day</span></div>
      <svg className="gauge" viewBox="0 0 171 145" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <defs>
          <linearGradient id="gG" gradientUnits="userSpaceOnUse" x1="0" y1="65" x2="0" y2="147"><stop stopColor="#34C759" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient>
          <linearGradient id="gO" gradientUnits="userSpaceOnUse" x1="0" y1="52" x2="0" y2="86"><stop stopColor="#FF8A00" /><stop offset="1" stopColor="#FFEBD2" /></linearGradient>
          <linearGradient id="gR" gradientUnits="userSpaceOnUse" x1="0" y1="65" x2="0" y2="147"><stop stopColor="#FF3B3B" /><stop offset="1" stopColor="#FFFFFF" /></linearGradient>
        </defs>
        <path d="M-8.80 147.60 A95.3 95.3 0 0 1 38.85 65.07 L50.85 85.85 A71.3 71.3 0 0 0 15.20 147.60 Z" fill="url(#gG)" />
        <path d="M38.85 65.07 A95.3 95.3 0 0 1 134.15 65.07 L122.15 85.85 A71.3 71.3 0 0 0 50.85 85.85 Z" fill="url(#gO)" />
        <path d="M134.15 65.07 A95.3 95.3 0 0 1 181.80 147.60 L157.80 147.60 A71.3 71.3 0 0 0 122.15 85.85 Z" fill="url(#gR)" />
        <g className="needle" style={{ transform: `rotate(${ang}deg)`, transformOrigin: '87px 136.5px' }}>
          <path d="M82 136.5 L86.7 57 Q87 56.4 87.3 57 L92 136.5 Z" fill="#222222" /><circle cx="87" cy="136.5" r="5.4" fill="#222222" />
        </g>
      </svg>
    </section>
  );
}

