/** The numbers behind the screen. Swap these for real values from the customer's account. */
export const CAP_KG = 12;
export const PRICE_PER_KG = 31.25;
export const DELIVERY_FEE = 10;

/** The cylinder was refilled at the start of this week, so what is gone is this week's use. */
const DAYS_IN = 7.25;
const WEEK_SHAPE = [22, 22, 29, 18, 20, 34, 25];
const SHAPE_MEAN = WEEK_SHAPE.reduce((a, b) => a + b) / 7;

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

export const kgLeft = (level: number) => level * CAP_KG;
export const kgUsed = (level: number) => (1 - level) * CAP_KG;
export const kgPerDay = (level: number) => Math.max(0.05, kgUsed(level) / DAYS_IN);
export const daysLeft = (level: number) => kgLeft(level) / kgPerDay(level);
export const fmtKg = (kg: number) => (kg < 10 ? kg.toFixed(1) : kg.toFixed(0)) + ' kg';
export const cedis = (n: number) => '₵' + Math.round(n);

export type Severity = 'ok' | 'warn' | 'high';
export interface DayUse { kg: number; severity: Severity }

/** This week's daily use, shaped like a real week and scaled to what has been used. */
export function weekUse(level: number): DayUse[] {
  const used = kgUsed(level), rate = kgPerDay(level);
  return WEEK_SHAPE.map(w => {
    const kg = used <= 0.001 ? 0 : (rate * w) / SHAPE_MEAN;
    return { kg, severity: kg >= 0.7 ? 'high' : kg >= 0.6 ? 'warn' : 'ok' };
  });
}

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const pad = (n: number) => String(n).padStart(2, '0');
/** yyyy-mm-dd in local time, the value a native date input uses */
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parse = (v: string) => { const [y, m, d] = v.split('-').map(Number); return new Date(y, m - 1, d); };
/** Tue 1 Dec 2026 */
export const fmtDate = (v: string) => { const d = parse(v); return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]} ${d.getFullYear()}`; };
/** Tuesday, 1 December 2026 */
export const fmtDateLong = (v: string) => { const d = parse(v); return `${DAY_LONG[d.getDay()]}, ${d.getDate()} ${MONTH_LONG[d.getMonth()]} ${d.getFullYear()}`; };
/** 9:00 am */
export const fmtTime = (v: string) => { const [h, m] = v.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? 'pm' : 'am'}`; };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
