import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Cylinder, type CylinderStats } from './components/Cylinder';
import { RateCard, UsageCard, WeekCard } from './components/Cards';
import { ExpandedCylinder } from './components/ExpandedCylinder';
import { ExpandIcon, HelpIcon } from './components/Icons';
import { BottomSheet } from './sheets/BottomSheet';
import { OrderSheet } from './sheets/OrderSheet';
import { ScheduleSheet } from './sheets/ScheduleSheet';
import { MotionSheet } from './sheets/MotionSheet';
import { HelpSheet } from './sheets/HelpSheet';
import { CAP_KG, clamp, kgLeft } from './lib/gas';
import { OrdersPanel } from './components/OrdersPanel';
import { type Order, newOrder, sampleOrders } from './lib/orders';
import { requestTiltPermission, startTilt, tiltDragHandlers, tiltNeedsPermission } from './lib/tilt';

type Sheet = null | 'order' | 'schedule' | 'help' | 'motion';
const DENIED = 'Motion is off · close Safari fully, then reopen';

export default function App() {
  const [level, setLevel] = useState(0.68);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [full, setFull] = useState(false);
  const [stats, setStats] = useState<CylinderStats>({ collisionsPerSecond: 0, bubbles: 0 });
  const [askTilt, setAskTilt] = useState(false);
  const [tiltNote, setTiltNote] = useState('');
  const [sheetKey, setSheetKey] = useState(0);
  const [orders, setOrders] = useState<Order[]>(() => sampleOrders());
  const [shown, setShown] = useState<Sheet>(null);   // keeps the content in place while the sheet slides away

  useEffect(() => { startTilt();
    if (!window.isSecureContext && matchMedia('(pointer: coarse)').matches) setTiltNote('Tilt needs the https link');
    else if (tiltNeedsPermission()) {
      // without a tap this only succeeds if access was already given, so no one is asked twice
      let gone = false;
      requestTiltPermission().then(r => {
        if (gone || r === 'granted') return;
        if (r === 'denied') { setTiltNote(DENIED); return; }
        setAskTilt(true);
        open('motion');
      });
      return () => { gone = true; };
    }
  }, []);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !sheet) setFull(false); };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, [full, sheet]);

  const open = (s: Sheet) => { setSheetKey(k => k + 1); setShown(s); setSheet(s); };
  const allowMotion = async () => {
    const r = await requestTiltPermission();
    setAskTilt(r === 'ask');
    if (r === 'denied') setTiltNote(DENIED);
    setSheet(s => (s === 'motion' ? null : s));
  };
  const close = useCallback(() => setSheet(null), []);
  const closeFull = useCallback(() => setFull(false), []);
  const cardRef = useRef<HTMLElement>(null);
  const [host] = useState(() => { const el = document.createElement('div'); el.className = 'cyl-host'; return el; });
  const levelRef = useRef(level);   // read through a ref, so a drag is not cut short when the level changes
  levelRef.current = level;
  const cardDrag = useMemo(() => tiltDragHandlers(), []);
  const bigDrag = useMemo(() => tiltDragHandlers((d, start) => setLevel(clamp(start + d, 0, 1)), () => levelRef.current), []);

  const addOrder = (o: Order) => setOrders(list => [o, ...list]);
  const fillKg = Math.max(0.5, CAP_KG - kgLeft(level));
  const cancelOrder = (id: string) => setOrders(list => list.map(o => (o.id === id ? { ...o, status: 'cancelled', note: 'You cancelled before dispatch', rider: undefined } : o)));

  const pct = Math.round(level * 100), low = level < 0.2;

  return (
    <div className="stage">
    <div className="app">
      <header className="head">
        <div className="logo" aria-hidden="true"><img className="logo-spin" src={`${import.meta.env.BASE_URL}logo.png`} alt="" width={15} height={24} /></div>
        <h2>Gas Level</h2>
        <button className="help" aria-label="How this works" onClick={() => open('help')}><HelpIcon /></button>
      </header>
      <div className="dash">
        <div className="content">
          <section className="card cyl-card" aria-label="Cylinder" ref={cardRef}>
            {askTilt && (
              <button className="pill tilt-pill" onClick={allowMotion}>Enable tilt</button>
            )}
            {tiltNote && <span className="pill tilt-pill" role="status">{tiltNote}</span>}
            <button className="round-btn expand" aria-label="Open the cylinder full screen" onClick={() => setFull(true)}><ExpandIcon /></button>
          </section>

          <UsageCard level={level} onChange={setLevel} />
          <div className="row">
            <WeekCard level={level} />
            <RateCard level={level} />
          </div>
        </div>
      </div>

      <div className="actions">
        <button className={'btn-main' + (low ? ' urgent' : '')} onClick={() => open('order')}>Order refill</button>
      </div>

      <ExpandedCylinder open={full} onClose={closeFull} card={cardRef} host={host} hint="Drag up or down to fill · sideways to tilt">
          <div><span>Level</span><b>{pct}%</b></div>
          <div><span>Collisions</span><b>{Math.round(stats.collisionsPerSecond)}/s</b></div>
          <div><span>Bubbles</span><b>{stats.bubbles}</b></div>
      </ExpandedCylinder>
      {/* one cylinder for both places: its host element moves between the card and the full view */}
      {createPortal(
        <Cylinder level={level} label={full ? 'Gas cylinder, full view' : 'Gas cylinder with the liquid inside'}
          onStats={full ? setStats : undefined} jolt={full ? 1.2 : 0} handlers={full ? bigDrag : cardDrag} />, host)}

      <BottomSheet open={sheet !== null} onClose={close} labelledBy="sheetTitle" variant={shown === 'help' ? 'how' : undefined}>
        <div key={sheetKey}>
          {shown === 'order' && <OrderSheet level={level} onClose={close} onSchedule={() => open('schedule')} onPlaced={(kg, now) => addOrder(newOrder(kg, new Date(), now ? 'progress' : 'scheduled', now ? undefined : 'We will call to agree a delivery time'))} />}
          {shown === 'schedule' && <ScheduleSheet level={level} onClose={close} onSaved={(at, instant, note) => addOrder(newOrder(fillKg, at, instant ? 'progress' : 'scheduled', note))} />}
          {shown === 'motion' && <MotionSheet onAllow={allowMotion} onSkip={close} />}
          {shown === 'help' && <HelpSheet onClose={close} />}
        </div>
      </BottomSheet>
    </div>
    <OrdersPanel orders={orders} onCancel={cancelOrder} onReorder={() => open('order')} />
    </div>
  );
}
