import { useMemo, useRef, useState } from 'react';
import { fmtDate, fmtKg, isoDate } from '../lib/gas';
import { type Order, type OrderTab, clockLabel, dayLabel, tabOf } from '../lib/orders';
import { CalendarIcon, CloseIcon } from './Icons';

const STATUS = {
  progress: { label: 'In Progress', cls: 'blue' },
  scheduled: { label: 'Scheduled', cls: 'violet' },
  delivered: { label: 'Delivered', cls: 'green' },
  cancelled: { label: 'Cancelled', cls: 'red' },
} as const;
const TABS: [OrderTab, string][] = [['incoming', 'Incoming'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];

interface Props { orders: Order[]; onCancel: (id: string) => void; onReorder: () => void }

/** Order history. Shown beside the app on wide screens, where a phone column would leave empty space. */
export function OrdersPanel({ orders, onCancel, onReorder }: Props) {
  const [tab, setTab] = useState<OrderTab>('incoming');
  const [day, setDay] = useState('');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const dateIn = useRef<HTMLInputElement>(null);
  const searchIn = useRef<HTMLInputElement>(null);

  const counts = useMemo(() => {
    const c = { incoming: 0, completed: 0, cancelled: 0 };
    orders.forEach(o => c[tabOf(o.status)]++);
    return c;
  }, [orders]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = orders
      .filter(o => tabOf(o.status) === tab)
      .filter(o => !day || isoDate(o.when) === day)
      .filter(o => !q || `${o.id} ${o.street} ${o.area} ${fmtKg(o.kg)} ${o.rider ?? ''}`.toLowerCase().includes(q))
      .sort((a, b) => (tab === 'incoming' ? 1 : -1) * (a.when.getTime() - b.when.getTime()));   // soonest first for incoming, newest first otherwise
    const out: { label: string; items: Order[] }[] = [];
    list.forEach(o => { const label = dayLabel(o.when); const g = out[out.length - 1]; g && g.label === label ? g.items.push(o) : out.push({ label, items: [o] }); });
    return out;
  }, [orders, tab, day, query]);

  const spent = orders.filter(o => o.status === 'delivered');
  const since = Date.now() - 30 * 864e5, thisMonth = spent.filter(o => o.when.getTime() >= since);

  return (
    <aside className="orders" aria-label="Orders">
      <header className="o-head">
        <h2>Orders</h2>
        <button className="o-icon" aria-label={searching ? 'Close search' : 'Search orders'} aria-expanded={searching}
          onClick={() => { const s = !searching; setSearching(s); if (s) setTimeout(() => searchIn.current?.focus(), 30); else setQuery(''); }}>
          {searching ? <CloseIcon size={18} /> : <SearchIcon />}
        </button>
      </header>

      {searching && (
        <input ref={searchIn} className="o-search" type="search" placeholder="Search by street, area, order no. or rider" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search orders" />
      )}

      <div className="o-tabs">
        <div className="seg" role="tablist" aria-label="Order status">
          {TABS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} aria-checked={tab === k} onClick={() => { setTab(k); setOpen(null); }}>
              {label}{counts[k] > 0 && <span className="o-count">{counts[k]}</span>}
            </button>
          ))}
        </div>
        <label className={'o-icon o-cal' + (day ? ' on' : '')} aria-label="Filter by date">
          <CalendarIcon size={20} />
          <input ref={dateIn} type="date" value={day} onChange={e => setDay(e.target.value)} onClick={e => { try { e.currentTarget.showPicker?.(); } catch { /* tap still opens it */ } }} />
        </label>
      </div>

      {day && <button className="o-chip" onClick={() => setDay('')}>{fmtDate(day)}<CloseIcon size={12} /></button>}

      <div className="o-list">
        {groups.length === 0 && (
          <div className="o-empty">
            <BoxIcon big />
            <b>{query || day ? 'No orders match' : tab === 'incoming' ? 'Nothing on the way' : tab === 'completed' ? 'No deliveries yet' : 'No cancelled orders'}</b>
            <span>{query || day ? 'Try another date or search.' : tab === 'incoming' ? 'Order or schedule a refill and it shows up here.' : 'Past orders show up here.'}</span>
          </div>
        )}
        {groups.map(g => (
          <section key={g.label} className="o-group">
            <h3>{g.label}</h3>
            {g.items.map(o => {
              const st = STATUS[o.status], isOpen = open === o.id;
              return (
                <article key={o.id} className={'o-card' + (isOpen ? ' open' : '')}>
                  <button className="o-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : o.id)}>
                    <span className={'o-tile ' + st.cls}><BoxIcon /></span>
                    <span className="o-main">
                      <b>{o.kg.toFixed(1)} kg refill · {clockLabel(o.when)}</b>
                      <span>{o.street} · {o.area.split(',')[0]}</span>
                    </span>
                    <span className={'o-pill ' + st.cls}>{st.label}</span>
                    <svg className="o-chev" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                  </button>
                  {isOpen && <Details o={o} onCancel={() => onCancel(o.id)} onReorder={onReorder} />}
                </article>
              );
            })}
          </section>
        ))}
      </div>

      <footer className="o-foot">
        <span><b>{thisMonth.length}</b> refill{thisMonth.length === 1 ? '' : 's'} in 30 days</span>
        <span><b>₵{thisMonth.reduce((s, o) => s + o.total, 0).toLocaleString()}</b> spent</span>
        <span><b>{fmtKg(spent.reduce((s, o) => s + o.kg, 0))}</b> delivered in all</span>
      </footer>
    </aside>
  );
}

function Details({ o, onCancel, onReorder }: { o: Order; onCancel: () => void; onReorder: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const rows: [string, string][] = [
    ['Order no.', '#' + o.id],
    ['Address', `${o.street}, ${o.area}`],
    ['Gas', `${o.kg.toFixed(1)} kg into your 12 kg cylinder`],
    [o.status === 'cancelled' ? 'Amount' : 'Paid', `₵${o.total} · MoMo`],
  ];
  if (o.status === 'scheduled') rows.push(['Delivery', `${fmtDate(isoDate(o.when))}, ${clockLabel(o.when)}`]);
  if (o.status === 'progress') rows.push(['Rider', `${o.rider ?? 'Assigning'} · arriving about ${clockLabel(new Date(o.when.getTime() + 45 * 60000))}`]);
  if (o.deliveredAt) rows.push(['Delivered', `${clockLabel(o.deliveredAt)} by ${o.rider}`]);
  if (o.note) rows.push(['Note', o.note]);

  return (
    <div className="o-details">
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {tabOf(o.status) === 'incoming' ? (
        confirm ? (
          <div className="o-actions"><span className="o-ask">Cancel this order?</span>
            <button className="o-btn" onClick={() => setConfirm(false)}>Keep it</button>
            <button className="o-btn danger" onClick={onCancel}>Cancel order</button></div>
        ) : (
          <div className="o-actions"><button className="o-btn danger-ghost" onClick={() => setConfirm(true)}>Cancel order</button></div>
        )
      ) : (
        <div className="o-actions"><button className="o-btn dark" onClick={onReorder}>Order again</button></div>
      )}
    </div>
  );
}

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
);
const BoxIcon = ({ big }: { big?: boolean }) => (
  <svg width={big ? 34 : 20} height={big ? 34 : 20} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2z" fill="currentColor" opacity=".18" />
    <path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2zM4 7.2l8 4.4 8-4.4M12 11.6v9.6M8 5l8 4.4v3" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
  </svg>
);
