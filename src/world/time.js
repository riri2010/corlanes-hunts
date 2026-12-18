// Game clock and calendar. 1 real second = TIME_SCALE game seconds.
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ML = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export class GameTime {
  constructor() {
    this.scale = 30; // 48 real minutes per game day
    this.total = this.fromDate(9, 8, 6, 30); // Sept 8, 6:30 AM
    this.year = 2026;
  }
  fromDate(month, day, hour = 0, min = 0) { let d = 0; for (let m = 0; m < month - 1; m++) d += ML[m]; d += day - 1; return d * 1440 + hour * 60 + min; }
  update(dt) { this.total += dt * this.scale / 60; if (this.total >= 365 * 1440) { this.total -= 365 * 1440; this.year++; } }
  advance(minutes) { this.total += minutes; if (this.total >= 365 * 1440) { this.total -= 365 * 1440; this.year++; } }
  get dayOfYear() { return Math.floor(this.total / 1440); }
  get minuteOfDay() { return this.total % 1440; }
  get hour() { return this.minuteOfDay / 60; }
  get date() { let d = this.dayOfYear; let m = 0; while (d >= ML[m]) { d -= ML[m]; m++; } return { month: m + 1, day: d + 1 }; }
  get month() { return this.date.month; }
  get season() { const m = this.month; return m >= 3 && m <= 5 ? (m === 3 ? 'winter' : 'spring') : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 10 ? 'fall' : 'winter'; }
  // daylight hours at ~56N
  get dayLength() { const doy = this.dayOfYear; return 12 + 5.0 * Math.sin((doy - 80) / 365 * Math.PI * 2); }
  get sunrise() { return 12.6 - this.dayLength / 2; }
  get sunset() { return 12.6 + this.dayLength / 2; }
  clock() { const md = this.minuteOfDay; let h = Math.floor(md / 60), m = Math.floor(md % 60); const ap = h >= 12 ? 'PM' : 'AM'; let h12 = h % 12; if (h12 === 0) h12 = 12; return `${h12}:${String(m).padStart(2, '0')} ${ap}`; }
  dateStr() { const { month, day } = this.date; return `${MONTHS[month - 1].slice(0, 3)} ${day}`; }
  fmtHour(hf) { let h = Math.floor(hf), m = Math.floor((hf - h) * 60); const ap = h >= 12 ? 'PM' : 'AM'; let h12 = h % 12 || 12; return `${h12}:${String(m).padStart(2, '0')} ${ap}`; }
  // legal shooting light: 1h before sunrise to 1h after sunset
  isLegalLight() { const h = this.hour; return h >= this.sunrise - 0.5 && h <= this.sunset + 0.5; }
  serialize() { return { total: this.total, year: this.year }; }
  load(d) { this.total = d.total; this.year = d.year || 2026; }
}
