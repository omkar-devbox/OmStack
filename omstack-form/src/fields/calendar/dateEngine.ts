// Types
export type CalendarMode =
  | "date"
  | "range"
  | "multiple"
  | "time"
  | "time-range"
  | "datetime"
  | "month"
  | "year";

export type DateDisplayFormat =
  | "yyyy-mm-dd"
  | "yyyy-dd-mm"
  | "dd-mm-yyyy"
  | "mm-dd-yyyy"
  | "dd-MMM-yyyy"
  | "dd-mm"
  | "mm-yyyy"
  | "yyyy";

export interface DateRangeValue {
  start: string | null;
  end: string | null;
}

export interface TimeRangeValue {
  start: string | null;
  end: string | null;
}

// Helpers

function localDate(year: number, month: number, day: number, hour = 0, minute = 0) {
  // Date's multi-argument constructor maps years 0–99 into the 1900s.
  const result = new Date(0);
  result.setFullYear(year, month, day);
  result.setHours(hour, minute, 0, 0);
  return result;
}

function buildValidatedDate(
  year: number,
  month: number,
  day: number,
  hours = 0,
  minutes = 0,
): Date | null {
  const candidate = localDate(year, month - 1, day, hours, minutes);
  const matchesDate =
    candidate.getFullYear() === year &&
    candidate.getMonth() === month - 1 &&
    candidate.getDate() === day;
  const matchesTime =
    candidate.getHours() === hours && candidate.getMinutes() === minutes;

  return matchesDate && matchesTime ? candidate : null;
}

/**
 * Returns true if the given Gregorian year is a leap year.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Returns the number of days in a month (0-based `monthIndex`).
 */
export function getDaysInMonth(year: number, monthIndex: number): number {
  // Day 0 of the following month resolves to the last day of `monthIndex`.
  return localDate(year, monthIndex + 1, 0).getDate();
}

/**
 * Returns the weekday index (0 = Sunday .. 6 = Saturday) for the 1st of a month.
 */
export function getFirstDayOfMonth(year: number, monthIndex: number): number {
  return localDate(year, monthIndex, 1).getDay();
}

/**
 * Returns a new Date set to local midnight (00:00:00.000) of the same calendar day.
 */
export function toMidnight(date: Date): Date {
  return localDate(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Adds `deltaMonths` to a date while clamping the day to the target month's length
 * so dates like Jan 31 become Feb 28/29 instead of overflowing into March.
 */
export function addMonthsSafe(date: Date, deltaMonths: number): Date {
  const rawTargetMonth = date.getMonth() + deltaMonths;
  const targetYear = date.getFullYear() + Math.floor(rawTargetMonth / 12);
  // Double-modulo keeps negative month offsets in the 0..11 range.
  const normalizedMonth = ((rawTargetMonth % 12) + 12) % 12;
  const maxDayInMonth = getDaysInMonth(targetYear, normalizedMonth);
  const clampedDay = Math.min(date.getDate(), maxDayInMonth);
  return localDate(targetYear, normalizedMonth, clampedDay);
}

/**
 * Formats a Date as a local calendar date string in `YYYY-MM-DD` format.
 */
export function toIsoDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date as either a UTC ISO string (`timezoneAware = true`) or a
 * local `YYYY-MM-DDTHH:mm` string.
 */
export function toIsoDateTime(date: Date, timezoneAware = false): string {
  if (timezoneAware) return date.toISOString();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${toIsoDate(date)}T${hours}:${minutes}`;
}

/**
 * Strictly parses a Date, semantic keyword (`today`, `tomorrow`), or formatted
 * date string into a local Date. Returns `null` for invalid or rolled-over dates.
 */
export function parseStrictDate(
  input: unknown,
  format?: DateDisplayFormat,
): Date | null {
  if (!input) return null;

  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : new Date(input.getTime());
  }

  if (typeof input !== "string") return null;

  const trimmed = input.trim();
  if (!trimmed) return null;

  // Semantic keywords
  const lower = trimmed.toLowerCase();
  if (lower === "today") return toMidnight(new Date());
  if (lower === "tomorrow") {
    const tomorrow = toMidnight(new Date());
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow;
  }

  // Format-specific parsing when format is explicitly provided
  if (format === "mm-dd-yyyy") {
    const match = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
    if (match) {
      return buildValidatedDate(
        Number(match[3]),
        Number(match[1]),
        Number(match[2]),
      );
    }
  }

  if (format === "yyyy-dd-mm") {
    const match = trimmed.match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
    if (match) {
      return buildValidatedDate(
        Number(match[1]),
        Number(match[3]),
        Number(match[2]),
      );
    }
  }

  if (format === "dd-mm") {
    const match = trimmed.match(/^(\d{2})[-/](\d{2})$/);
    if (match) {
      return buildValidatedDate(
        new Date().getFullYear(),
        Number(match[2]),
        Number(match[1]),
      );
    }
  }

  if (format === "mm-yyyy") {
    const match = trimmed.match(/^(\d{2})[-/](\d{4})$/);
    if (match) {
      const month = Number(match[1]);
      const year = Number(match[2]);
      return month >= 1 && month <= 12 ? localDate(year, month - 1, 1) : null;
    }
  }

  // ISO: YYYY-MM-DD or YYYY-MM-DDTHH:mm
  const isoMatch = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/,
  );
  if (isoMatch) {
    const hours = isoMatch[4] ? Number(isoMatch[4]) : 0;
    const minutes = isoMatch[5] ? Number(isoMatch[5]) : 0;
    return buildValidatedDate(
      Number(isoMatch[1]),
      Number(isoMatch[2]),
      Number(isoMatch[3]),
      hours,
      minutes,
    );
  }

  // Fallback: DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (dmyMatch) {
    return buildValidatedDate(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]),
      Number(dmyMatch[1]),
    );
  }

  // Fallback: MM-YYYY
  const monthYearMatch = trimmed.match(/^(\d{2})[-/](\d{4})$/);
  if (monthYearMatch) {
    const month = Number(monthYearMatch[1]);
    const year = Number(monthYearMatch[2]);
    return month >= 1 && month <= 12 ? localDate(year, month - 1, 1) : null;
  }

  // Fallback: YYYY-MM
  const yearMonthMatch = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (yearMonthMatch) {
    const year = Number(yearMonthMatch[1]);
    const month = Number(yearMonthMatch[2]);
    return month >= 1 && month <= 12 ? localDate(year, month - 1, 1) : null;
  }

  // Fallback: YYYY
  if (/^\d{4}$/.test(trimmed)) {
    return localDate(Number(trimmed), 0, 1);
  }

  return null;
}

/**
 * Formats a Date into a human-readable string using the requested display format,
 * locale (for short month names), and optional time suffix.
 */
export function formatDateDisplay(
  date: Date | null,
  format: DateDisplayFormat = "yyyy-mm-dd",
  locale = "en-US",
  showTime = false,
  timeFormat: "12h" | "24h" = "24h",
): string {
  if (!date || Number.isNaN(date.getTime())) return "";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());
  const shortMonth = new Intl.DateTimeFormat(locale, { month: "short" }).format(
    date,
  );

  let formatted: string;
  switch (format) {
    case "dd-mm-yyyy":
      formatted = `${day}-${month}-${year}`;
      break;
    case "yyyy-dd-mm":
      formatted = `${year}-${day}-${month}`;
      break;
    case "mm-dd-yyyy":
      formatted = `${month}-${day}-${year}`;
      break;
    case "dd-MMM-yyyy":
      formatted = `${day}-${shortMonth}-${year}`;
      break;
    case "dd-mm":
      formatted = `${day}-${month}`;
      break;
    case "mm-yyyy":
      formatted = `${month}-${year}`;
      break;
    case "yyyy":
      formatted = year;
      break;
    case "yyyy-mm-dd":
    default:
      formatted = `${year}-${month}-${day}`;
      break;
  }

  if (showTime) {
    formatted += ` ${formatTimeDisplay(date.getHours(), date.getMinutes(), timeFormat)}`;
  }
  return formatted;
}

/**
 * Formats a 24-hour time pair as either `HH:mm` (`24h`) or `hh:mm AM/PM` (`12h`).
 */
export function formatTimeDisplay(
  hours: number,
  minutes: number,
  timeFormat: "12h" | "24h" = "24h",
): string {
  const paddedMinutes = String(minutes).padStart(2, "0");
  if (timeFormat === "24h") {
    return `${String(hours).padStart(2, "0")}:${paddedMinutes}`;
  }
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${String(hour12).padStart(2, "0")}:${paddedMinutes} ${period}`;
}

/**
 * Returns localized short weekday names starting from Sunday.
 */
export function getLocaleWeekdayNames(locale = "en-US"): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { weekday: "short" });
  // 2024-01-07 is a known Sunday so offsets 0..6 map directly to Sun..Sat.
  return Array.from({ length: 7 }, (_, dayOffset) =>
    formatter.format(new Date(2024, 0, 7 + dayOffset)),
  );
}

/**
 * Returns localized short month names from January through December.
 */
export function getLocaleMonthNames(locale = "en-US"): string[] {
  const formatter = new Intl.DateTimeFormat(locale, { month: "short" });
  return Array.from({ length: 12 }, (_, monthIndex) =>
    formatter.format(new Date(2024, monthIndex, 1)),
  );
}

/**
 * Evaluates whether a date should be unselectable based on min/max bounds,
 * weekend blocking, and explicit disabled dates or predicate.
 */
export function isDateDisabled(
  date: Date,
  options: {
    minDate?: string | Date;
    maxDate?: string | Date;
    disableWeekends?: boolean;
    disabledDates?: Array<string | Date> | ((date: Date) => boolean);
  },
): boolean {
  const dayTimestamp = toMidnight(date).getTime();

  if (options.minDate) {
    const minDate = parseStrictDate(options.minDate);
    if (minDate && dayTimestamp < toMidnight(minDate).getTime()) return true;
  }

  if (options.maxDate) {
    const maxDate = parseStrictDate(options.maxDate);
    if (maxDate && dayTimestamp > toMidnight(maxDate).getTime()) return true;
  }

  if (options.disableWeekends) {
    const dayOfWeek = date.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) return true;
  }

  if (!options.disabledDates) return false;

  if (typeof options.disabledDates === "function") {
    return options.disabledDates(date);
  }

  const targetIso = toIsoDate(date);
  for (const entry of options.disabledDates) {
    const parsedEntry = parseStrictDate(entry);
    if (parsedEntry && toIsoDate(parsedEntry) === targetIso) return true;
  }

  return false;
}

// Helpers

/**
 * Checks whether a partial or complete 2-digit month input can still form a valid month (01–12).
 */
function isValidMonthPart(monthPart: string): boolean {
  if (monthPart.length === 0) return true;
  if (monthPart.length === 1) return monthPart === "0" || monthPart === "1";
  const monthNumber = Number(monthPart);
  return monthNumber >= 1 && monthNumber <= 12;
}

/**
 * Checks whether a partial or complete 2-digit day input can still form a valid day
 * for the given month/year (defaulting to leap year 2024 when the year is unknown).
 */
function isValidDayPart(
  dayPart: string,
  month?: number,
  year?: number,
): boolean {
  if (dayPart.length === 0) return true;
  if (dayPart.length === 1) return dayPart >= "0" && dayPart <= "3";
  const dayNumber = Number(dayPart);
  if (dayNumber < 1) return false;
  // Default to 2024 (a leap year) so "29" stays typable for February before the year is entered.
  const maxDay =
    month && month >= 1 && month <= 12
      ? getDaysInMonth(year ?? 2024, month - 1)
      : 31;
  return dayNumber <= maxDay;
}

/**
 * Pads a number with a leading zero to guarantee two digits.
 */
export function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/**
 * Formats an hour/minute pair into `HH:mm` 24-hour notation.
 */
export function formatTime24(hour: number, minute: number): string {
  return `${pad2(hour)}:${pad2(minute)}`;
}

const DATE_FORMATS: Partial<Record<DateDisplayFormat, Array<"d" | "m" | "y">>> = {
  yyyy: ["y"],
  "dd-mm": ["d", "m"],
  "mm-yyyy": ["m", "y"],
  "yyyy-mm-dd": ["y", "m", "d"],
  "yyyy-dd-mm": ["y", "d", "m"],
  "dd-mm-yyyy": ["d", "m", "y"],
  "mm-dd-yyyy": ["m", "d", "y"],
};

export const RANGE_PRESETS: Array<{ label: string; getRange: () => DateRangeValue }> = [
  {
    label: "Today",
    getRange: () => {
      const todayIso = toIsoDate(toMidnight(new Date()));
      return { start: todayIso, end: todayIso };
    },
  },
  // Offset by (N - 1) days so the range includes both start and end dates (inclusive N days).
  ...[
    { label: "Last 7d", days: 6 },
    { label: "Last 30d", days: 29 },
  ].map(({ label, days }) => ({
    label,
    getRange: () => {
      const end = toMidnight(new Date());
      const start = new Date(end);
      start.setDate(end.getDate() - days);
      return { start: toIsoDate(start), end: toIsoDate(end) };
    },
  })),
  {
    label: "This month",
    getRange: () => {
      const now = new Date();
      return {
        start: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
        end: toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      };
    },
  },
];

/**
 * Incrementally auto-formats and validates typed date input by inserting `-`
 * separators and zero-padding unambiguous single digits. Returns `null` to reject
 * input that would produce an impossible month or day.
 */
export function autoFormatDateInput(
  raw: string,
  prev: string,
  format: DateDisplayFormat,
): string | null {
  // Always allow deletions and edits that do not lengthen the input.
  if (raw.length <= prev.length) return raw;
  if (/[ :.]/.test(raw) || format === "dd-MMM-yyyy") return raw;

  const partsOrder = DATE_FORMATS[format];
  if (!partsOrder) return raw;

  // Handle manual separator '-' or '/' after a single digit 1..9 (e.g. "1-" -> "01-")
  if (raw.endsWith("-") || raw.endsWith("/")) {
    const parts = raw.slice(0, -1).replace(/\//g, "-").split("-");
    const lastPart = parts[parts.length - 1];
    if (
      lastPart &&
      /^[1-9]$/.test(lastPart) &&
      partsOrder[parts.length - 1] !== "y"
    ) {
      parts[parts.length - 1] = `0${lastPart}`;
      const joined = parts.join("-") + "-";
      return autoFormatDateInput(joined, prev, format) ?? joined;
    }
    return raw;
  }

  let digits = raw.replace(/\D/g, "");
  const maxDigits = partsOrder.reduce(
    (sum, part) => sum + (part === "y" ? 4 : 2),
    0,
  );
  let offset = 0;

  // Auto-pad single leading digits that cannot start a two-digit day (4–9) or month (2–9).
  for (const part of partsOrder) {
    const partLength = part === "y" ? 4 : 2;
    if (part !== "y" && digits.length === offset + 1) {
      const minPadDigit = part === "d" ? "4" : "2";
      if (digits[offset] >= minPadDigit && digits[offset] <= "9") {
        digits = `${digits.slice(0, offset)}0${digits[offset]}`;
      }
    }
    offset += partLength;
  }

  if (digits.length > maxDigits) return null;

  const segments: Record<string, string> = {};
  const formattedParts: string[] = [];
  offset = 0;
  let shouldAddTrailingSeparator = false;

  for (let index = 0; index < partsOrder.length; index++) {
    const part = partsOrder[index];
    const partLength = part === "y" ? 4 : 2;
    const chunk = digits.slice(offset, offset + partLength);
    if (!chunk) break;
    segments[part] = chunk;
    formattedParts.push(chunk);
    offset += partLength;
    shouldAddTrailingSeparator =
      chunk.length === partLength &&
      index < partsOrder.length - 1 &&
      digits.length === offset;
  }

  const { d: dayPart = "", m: monthPart = "", y: yearPart = "" } = segments;
  const year = yearPart.length === 4 ? Number(yearPart) : undefined;
  const month = monthPart.length === 2 ? Number(monthPart) : undefined;
  if (monthPart && !isValidMonthPart(monthPart)) return null;
  if (dayPart && !isValidDayPart(dayPart, month, year)) return null;

  return formattedParts.join("-") + (shouldAddTrailingSeparator ? "-" : "");
}

/**
 * Incrementally auto-formats typed 24-hour time input into `HH:mm`.
 * Returns `null` to reject non-time characters or out-of-range hours/minutes.
 */
export function autoFormatTimeInput(raw: string, prev: string): string | null {
  if (raw.length <= prev.length) return raw;
  if (/[^0-9:]/.test(raw)) return null;

  let digits = raw.replace(/\D/g, "");
  // Auto-pad leading hour digits 3–9 and minute digits 6–9 since no valid 2-digit value starts with them.
  if (digits.length === 1 && digits >= "3" && digits <= "9") {
    digits = `0${digits}`;
  }
  if (digits.length === 3 && digits[2] >= "6" && digits[2] <= "9") {
    digits = `${digits.slice(0, 2)}0${digits[2]}`;
  }
  if (digits.length > 4) return null;

  const hourPart = digits.slice(0, 2);
  if (hourPart.length === 2 && Number(hourPart) > 23) return null;
  if (digits.length <= 2) return digits.length === 2 ? `${hourPart}:` : hourPart;

  const minutePart = digits.slice(2, 4);
  if (minutePart.length === 2 && Number(minutePart) > 59) return null;
  return `${hourPart}:${minutePart}`;
}

