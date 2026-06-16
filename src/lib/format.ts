export function toMoney(value: number, currency = "AUD") {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

export function toSignedMoney(value: number) {
  const formatted = toMoney(Math.abs(value));
  return value >= 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatShortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatMonthLabel(monthValue: string) {
  const [year, month] = monthValue.split("-").map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString("en-AU", { month: "long", year: "numeric" });
}

export function monthBounds(monthValue: string) {
  const [year, month] = monthValue.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
  return {
    year,
    month,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    daysInMonth: end.getUTCDate(),
  };
}

export function merchantFromDescription(description: string) {
  if (description.includes(" - ")) return description.split(" - ")[0].trim();
  if (description.includes(",")) return description.split(",")[0].trim();
  const words = description.trim().split(/\s+/);
  return words.slice(0, 3).join(" ");
}

export function percentChange(current: number, previous: number) {
  if (previous === 0) return current === 0 ? 0 : 100;
  return ((current - previous) / Math.abs(previous)) * 100;
}
