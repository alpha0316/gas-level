import { useState } from 'react';
import { CAP_KG, DELIVERY_FEE, PRICE_PER_KG, fmtKg, kgLeft } from '../lib/gas';
import { Done } from './Done';

/** Their cylinder size is already on file; a refill tops it back up to full. */
export function OrderSheet({ level, onClose, onSchedule, onPlaced }: { level: number; onClose: () => void; onSchedule: () => void; onPlaced?: (kg: number, now: boolean) => void }) {
  const [now, setNow] = useState(true);
  const [placed, setPlaced] = useState(false);
  const left = kgLeft(level), fillKg = Math.max(0, CAP_KG - left);
  const refill = Math.round(fillKg * PRICE_PER_KG), total = refill + DELIVERY_FEE, full = fillKg < 0.05;
  const pctLeft = (level * 100).toFixed(1) + '%', pctFill = ((1 - level) * 100).toFixed(1) + '%';

  if (placed) return (
    <Done title="Order placed" onClose={onClose}>
      {fmtKg(fillKg)} to top up your {CAP_KG} kg cylinder, ₵{total}. {now ? 'Your rider is on the way, about 45 minutes.' : 'We will call to agree a delivery time.'}
    </Done>
  );

  return (
    <>
      <h3 id="sheetTitle">Order a refill</h3>
      <p className="sub">{full ? 'Your cylinder is already full.' : 'We top your cylinder back up to full and bring it to your door.'}</p>
      <div className="refill">
        <div className="refill-img"><img src={`${import.meta.env.BASE_URL}cylinder-thumb.png`} alt="" width={49} height={100} /></div>
        <div className="refill-main">
          <b>{CAP_KG} kg cylinder</b>
          <span>Your size · standard</span>
          <div className="refill-meter" aria-hidden="true"><i style={{ width: pctLeft }} /><em style={{ left: pctLeft, width: pctFill }} /></div>
          <div className="refill-key"><span><i className="k-left" />{fmtKg(left)} left</span><span><i className="k-fill" />{fmtKg(fillKg)} to fill</span></div>
        </div>
      </div>
      <dl className="bill">
        <div><dt>Gas to fill</dt><dd>{fmtKg(fillKg)} × ₵{PRICE_PER_KG.toFixed(2)}</dd></div>
        <div><dt>Refill</dt><dd>₵{refill}</dd></div>
        <div><dt>Delivery</dt><dd>₵{DELIVERY_FEE}</dd></div>
        <div className="tot"><dt>Total</dt><dd>₵{total}</dd></div>
      </dl>
      <div className="toggle-row">
        <span><b>Deliver now</b><span>Arrives in about 45 minutes</span></span>
        <button className="switch" role="switch" aria-checked={now} aria-label="Deliver now" onClick={() => setNow(!now)} />
      </div>
      <button className="go" disabled={full} onClick={() => { setPlaced(true); onPlaced?.(fillKg, now); }}>{full ? 'Nothing to fill yet' : `Pay ₵${total} with MoMo`}</button>
      <button className="later" onClick={onSchedule}>Schedule for later</button>
    </>
  );
}
