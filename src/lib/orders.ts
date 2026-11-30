import { CAP_KG, DELIVERY_FEE, PRICE_PER_KG, addDays, fmtDate, hhmm, isoDate } from './gas';

export type OrderStatus = 'progress' | 'scheduled' | 'delivered' | 'cancelled';
export type OrderTab = 'incoming' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  kg: number;            // gas filled
  when: Date;            // placed, or the delivery slot for a scheduled order
  street: string;
  area: string;
  status: OrderStatus;
  total: number;         // cedis, delivery included
  rider?: string;
  deliveredAt?: Date;
  note?: string;
}

export const tabOf = (s: OrderStatus): OrderTab => (s === 'delivered' ? 'completed' : s === 'cancelled' ? 'cancelled' : 'incoming');
export const priceFor = (kg: number) => Math.round(kg * PRICE_PER_KG) + DELIVERY_FEE;

let seq = 20480;
export const nextId = () => 'GL-' + ++seq;

export function newOrder(kg: number, when: Date, status: OrderStatus, note?: string): Order {
  return { id: nextId(), kg, when, status, street: 'Harper Rd', area: 'Adum, Kumasi', total: priceFor(kg), rider: status === 'progress' ? 'Kwame Asante' : undefined, note };
}

/** Sample history for one customer, built around today so the dates always look current. */
export function sampleOrders(now = new Date()): Order[] {
  const at = (days: number, h: number, m: number) => { const d = addDays(now, days); d.setHours(h, m, 0, 0); return d; };
  const later = (d: Date, min: number) => new Date(d.getTime() + min * 60000);
  const home = { street: 'Harper Rd', area: 'Adum, Kumasi' }, shop = { street: 'Ayeduase Rd', area: 'KNUST, Kumasi' };
  const rows: [number, number, number, number, OrderStatus, typeof home, string?, string?][] = [
    [0, 12, 38, 6.4, 'progress', shop, 'Kwame Asante'],
    [3, 9, 0, 11.0, 'scheduled', home, undefined, 'Booked by auto-refill at 15%'],
    [-1, 17, 8, 10.6, 'delivered', home, 'Yaw Boateng'],
    [-6, 8, 15, 5.8, 'delivered', shop, 'Kwame Asante'],
    [-13, 14, 38, 11.2, 'delivered', home, 'Ama Owusu'],
    [-13, 11, 2, 4.0, 'cancelled', shop, undefined, 'You cancelled before dispatch'],
    [-27, 18, 40, 10.9, 'delivered', home, 'Yaw Boateng'],
    [-34, 10, 20, 6.1, 'delivered', shop, 'Kwame Asante'],
    [-41, 16, 5, 9.8, 'cancelled', home, undefined, 'No rider free in your area. Refunded to MoMo'],
    [-48, 7, 50, 11.5, 'delivered', home, 'Ama Owusu'],
    [-62, 13, 25, 10.4, 'delivered', home, 'Yaw Boateng'],
  ];
  return rows.map(([d, h, m, kg, status, place, rider, note]) => {
    const when = at(d, h, m);
    return { id: nextId(), kg: Math.min(kg, CAP_KG), when, status, ...place, total: priceFor(kg), rider, note,
      deliveredAt: status === 'delivered' ? later(when, 38 + ((h * 7) % 20)) : undefined };
  });
}

export const clockLabel = (d: Date) => { const [h, m] = hhmm(d).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; };

export function dayLabel(d: Date, now = new Date()) {
  const k = isoDate(d);
  if (k === isoDate(now)) return 'Today';
  if (k === isoDate(addDays(now, -1))) return 'Yesterday';
  if (k === isoDate(addDays(now, 1))) return 'Tomorrow';
  return fmtDate(k);
}
