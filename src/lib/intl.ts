const listFormat = new Intl.ListFormat("en", { type: "conjunction" });
const pluralRules = new Intl.PluralRules("en");
const relativeTimeFormat = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const numberFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const percentFormat = new Intl.NumberFormat(undefined, {
  style: "percent",
  maximumFractionDigits: 0,
});
const millisecondFormat = new Intl.NumberFormat(undefined, { style: "unit", unit: "millisecond" });
const timeFormat = new Intl.DateTimeFormat(undefined, { timeStyle: "short" });
const fullDateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: "long",
  timeStyle: "short",
});
const costFormat = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
const smallCostFormat = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 2,
});
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

const BYTE_UNITS = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte", "petabyte"] as const;
const byteFormats = BYTE_UNITS.map(
  (unit) =>
    new Intl.NumberFormat(undefined, {
      style: "unit",
      unit,
      unitDisplay: unit === "byte" ? "long" : "short",
      maximumFractionDigits: 1,
    }),
);

const RELATIVE_TIME_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
];

export const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function formatList(items: Iterable<string>): string {
  return listFormat.format(items);
}

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function formatPercent(fraction: number): string {
  return percentFormat.format(fraction);
}

export function formatCost(usd: number): string {
  return (usd > 0 && usd < 0.01 ? smallCostFormat : costFormat).format(usd);
}

export function formatMilliseconds(milliseconds: number): string {
  return millisecondFormat.format(milliseconds);
}

export function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.max(1, Math.round(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  if (minutes > 0) return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  return `${seconds}s`;
}

export function formatBytes(bytes: number): string {
  let value = bytes;
  let index = 0;
  while (Math.round(Math.abs(value) * 10) / 10 >= 1000 && index < BYTE_UNITS.length - 1) {
    value /= 1000;
    index++;
  }
  return byteFormats[index].format(value);
}

export function formatRelativeTime(timestamp: number, now: number): string {
  const seconds = (timestamp - now) / 1000;
  const unit = RELATIVE_TIME_UNITS.find(([, size]) => Math.abs(seconds) >= size);
  if (!unit) return "just now";
  return relativeTimeFormat.format(Math.trunc(seconds / unit[1]), unit[0]);
}

export function formatTime(timestamp: number): string {
  return timeFormat.format(timestamp);
}

export function formatFullDateTime(timestamp: number): string {
  return fullDateTimeFormat.format(timestamp);
}

type PluralForms = { one: string; other: string };

export function selectPlural(count: number, forms: PluralForms): string {
  return pluralRules.select(count) === "one" ? forms.one : forms.other;
}

export function formatCount(count: number, forms: PluralForms): string {
  return `${formatNumber(count)} ${selectPlural(count, forms)}`;
}

export function formatDurationInWords(milliseconds: number): string {
  const seconds = Math.max(1, Math.round(milliseconds / 1000));
  return seconds >= 60 && seconds % 60 === 0
    ? formatCount(seconds / 60, { one: "minute", other: "minutes" })
    : formatCount(seconds, { one: "second", other: "seconds" });
}

export function truncateText(text: string, maxLength: number, ellipsis = "…"): string {
  if (text.length <= maxLength) return text;
  let result = "";
  for (const { segment } of graphemes.segment(text)) {
    if (result.length + segment.length > maxLength) break;
    result += segment;
  }
  return result + ellipsis;
}

export function lowercaseFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function foldText(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function includesText(haystack: string, needle: string): boolean {
  return foldText(haystack).includes(foldText(needle));
}
