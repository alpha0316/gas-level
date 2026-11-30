import { useMemo, useRef, useState } from 'react';
import { CAP_KG, addDays, fmtDate, fmtDateLong, fmtKg, fmtTime, hhmm, isoDate, kgLeft, kgPerDay } from '../lib/gas';
import { CalendarIcon, ClockIcon } from '../components/Icons';
import { Done } from './Done';

type When = 'instant' | 'tomorrow' | 'date';
type Unit = 'pct' | 'kg';

export function ScheduleSheet({ level, onClose, onSaved }: { level: number; onClose: () => void; onSaved?: (when: Date, instant: boolean, note?: string) => void }) {
  const now = useMemo(() => new Date(), []);
  const tmr = addDays(now, 1);
  const eta = useMemo(() => { const d = new Date(now.getTime() + 45 * 60000); d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0); return d; }, [now]);
  const [when, setWhen] = useState<When>('instant');
  const [date, setDate] = useState(isoDate(tmr));
  const [time, setTime] = useState('09:00');
  const [auto, setAuto] = useState(false);
  const [unit, setUnit] = useState<Unit>('pct');
  const [pct, setPct] = useState(15);
  const [kg, setKg] = useState(2);
  const [saved, setSaved] = useState(false);
  const dateIn = useRef<HTMLInputElement>(null);

  const rate = kgPerDay(level), left = kgLeft(level);
  const thrKg = unit === 'pct' ? (pct / 100) * CAP_KG : kg;
  // Instantly: today and the arrival time, both fixed. Tomorrow: the date is fixed, pick the time. Pick Date: pick both.
  const shownDate = when === 'instant' ? isoDate(now) : when === 'tomorrow' ? isoDate(tmr) : date;
  const shownTime = when === 'instant' ? hhmm(eta) : time;
  const note = when === 'instant' ? 'A rider leaves now and arrives in about 45 minutes.'
    : when === 'tomorrow' ? `Tomorrow, ${fmtDate(isoDate(tmr))}, at ${fmtTime(time)}.`
    : `${fmtDate(date)} at ${fmtTime(time)}.`;
  const days = Math.floor((left - thrKg) / rate);
  const thrNote = left <= thrKg
    ? 'You are already below this level, so the first refill is booked right away.'
    : `At about ${rate.toFixed(2)} kg a day you reach it in ${days} day${days === 1 ? '' : 's'}, around ${fmtDate(isoDate(addDays(now, days)))}.`;
  const range = unit === 'pct' ? { min: 5, max: 50, step: 1, value: pct } : { min: 0.5, max: CAP_KG / 2, step: 0.5, value: kg };
  const fill = ((range.value - range.min) / (range.max - range.min)) * 100 + '%';

  const pick = (w: When) => { setWhen(w); if (w === 'date') setTimeout(() => openPicker(dateIn.current), 0); };
  const openPicker = (el: HTMLInputElement | null) => { try { el?.showPicker?.(); } catch { /* the tap still reaches the input */ } };

  if (saved) {
    const first = when === 'instant' ? 'A rider is on the way, about 45 minutes.'
      : when === 'tomorrow' ? `Delivery tomorrow, ${fmtDate(isoDate(tmr))}, at ${fmtTime(time)}.`
      : `Delivery on ${fmtDate(date)} at ${fmtTime(time)}.`;
    const then = auto ? ` After that, we book a refill each time your gas drops to ${unit === 'pct' ? pct + '%' : fmtKg(kg)}.` : '';
    return <Done title="Refill scheduled" onClose={onClose}>{first + then}</Done>;
  }

  return (
    <>
      <div className="sch-head"><h3 id="sheetTitle">Schedule Refill</h3><button className="sch-save" onClick={() => {
          setSaved(true);
          const at = when === 'instant' ? now : new Date(`${when === 'tomorrow' ? isoDate(tmr) : date}T${time}`);
          onSaved?.(at, when === 'instant', auto ? `Auto-refill on at ${unit === 'pct' ? pct + '%' : fmtKg(kg)}` : undefined);
        }}>Save</button></div>
      <div className="seg" role="radiogroup" aria-label="When">
        {(['instant', 'tomorrow', 'date'] as When[]).map(w => (
          <button key={w} role="radio" aria-checked={when === w} onClick={() => pick(w)}>{{ instant: 'Instantly', tomorrow: 'Tomorrow', date: 'Pick Date' }[w]}</button>
        ))}
      </div>
      <p className="sch-note">{note}</p>
      <div className="sch-fields">
        <label className={'nfield' + (when !== 'date' ? ' locked' : '')}>
          <span>Date</span><b className="nval">{fmtDateLong(shownDate)}</b>
          {/* the native input sits invisibly over the row, so a tap opens the device's own date picker */}
          <input ref={dateIn} type="date" value={date} min={isoDate(tmr)} disabled={when !== 'date'} aria-label="Delivery date"
            onChange={e => e.target.value && setDate(e.target.value)} onClick={e => openPicker(e.currentTarget)} />
          <span className="nic"><CalendarIcon /></span>
        </label>
        <label className={'nfield' + (when === 'instant' ? ' locked' : '')}>
          <span>{when === 'instant' ? 'Arrives around' : 'Time'}</span><b className="nval">{fmtTime(shownTime).toUpperCase()}</b>
          <input type="time" value={time} min="07:00" max="20:00" step={900} disabled={when === 'instant'} aria-label="Delivery time"
            onChange={e => e.target.value && setTime(e.target.value)} onClick={e => openPicker(e.currentTarget)} />
          <span className="nic"><ClockIcon /></span>
        </label>
      </div>
      <div className="auto-card">
        <div className="toggle-row flat">
          <span><b>Refill automatically</b><span>Book a refill when your gas drops to a level you choose</span></span>
          <button className="switch" role="switch" aria-checked={auto} aria-label="Refill automatically" onClick={() => setAuto(!auto)} />
        </div>
        <div className={'auto-wrap' + (auto ? ' on' : '')} aria-hidden={!auto}><div>
          <div className="auto-body">
            <div className="seg seg-sm" role="radiogroup" aria-label="Threshold unit">
              <button role="radio" aria-checked={unit === 'pct'} onClick={() => setUnit('pct')}>Percent</button>
              <button role="radio" aria-checked={unit === 'kg'} onClick={() => setUnit('kg')}>Kilograms</button>
            </div>
            <div className="thr-row"><span>Refill when it reaches</span>
              <b>{unit === 'pct' ? `${pct}% · ${fmtKg(thrKg)}` : `${fmtKg(kg)} · ${Math.round((kg / CAP_KG) * 100)}%`}</b></div>
            <input type="range" className="thr-range" aria-label="Refill threshold" {...range} style={{ ['--p' as string]: fill }}
              onChange={e => (unit === 'pct' ? setPct : setKg)(+e.target.value)} />
            <div className="thr-scale"><span>{unit === 'pct' ? '5%' : '0.5 kg'}</span><span>{unit === 'pct' ? '50%' : CAP_KG / 2 + ' kg'}</span></div>
            <p className="sch-note tight">{thrNote}</p>
          </div>
        </div></div>
      </div>
    </>
  );
}
