// Local-calendar date helpers. Dates are "YYYY-MM-DD" strings in the device's time zone.

export function localDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseLocal(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: string, n: number): string {
  const d = parseLocal(date);
  d.setDate(d.getDate() + n);
  return localDate(d);
}

/** Monday of the week containing `date`. */
export function weekStart(date: string): string {
  const d = parseLocal(date);
  const offset = (d.getDay() + 6) % 7;
  return addDays(date, -offset);
}

export function formatDay(date: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) {
  return parseLocal(date).toLocaleDateString("en-IN", opts);
}

export function formatLong(date: string) {
  return parseLocal(date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** The demo clock: today's real date, unless ?demoDate= or the stored override says otherwise. */
export function today(): string {
  if (typeof window !== "undefined") {
    try {
      const override = window.localStorage.getItem("livora:v1:demo-date");
      if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
    } catch {
      /* storage unavailable */
    }
  }
  return localDate();
}
