"use client";

// External imports
import React, {
  useEffect,
  useRef,
  forwardRef,
  useId,
  useMemo,
  useState,
} from "react";

// Internal imports
import { cn } from "../../utils/helpers";
import { useOutsideDismiss, usePopupPosition, type PopupPlacement } from "../../utils/popupPosition";
import { FormFieldWrapper } from "../FieldWrapper";
import { type CommonFieldProps } from "../../types";
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClearIcon,
  ClockIcon,
  LockIcon,
} from "../../utils/icons";
import {
  autoFormatDateInput,
  autoFormatTimeInput,
  formatTime24,
  pad2,
  RANGE_PRESETS,
  formatDateDisplay,
  formatTimeDisplay,
  getDaysInMonth,
  getFirstDayOfMonth,
  getLocaleMonthNames,
  getLocaleWeekdayNames,
  isDateDisabled,
  parseStrictDate,
  toIsoDate,
  toIsoDateTime,
  toMidnight,
  type CalendarMode,
  type DateDisplayFormat,
  type DateRangeValue,
  type TimeRangeValue,
} from "./dateEngine";

// Types
export interface TimeWheelProps {
  hour: number;
  minute: number;
  timeFormat?: "12h" | "24h";
  unstyled?: boolean;
  onChange: (hour24: number, minute: number) => void;
}

export interface DatePickerProps extends CommonFieldProps {
  mode?: CalendarMode;
  value?: unknown;
  defaultValue?: unknown;
  onChange?: (value: unknown) => void;
  placeholder?: string;
  minDate?: string | Date;
  maxDate?: string | Date;
  disableWeekends?: boolean;
  disabledDates?: Array<string | Date> | ((date: Date) => boolean);
  format?: DateDisplayFormat;
  dateFormat?: DateDisplayFormat;
  timeFormat?: "12h" | "24h";
  locale?: string;
  timezoneAware?: boolean;
  clearable?: boolean;
  isClearable?: boolean;
  showTodayButton?: boolean;
  showTime?: boolean;
  initialView?: "day" | "month" | "year";
  minView?: "day" | "month" | "year";
  iconPosition?: "left" | "right";
  /** Popup vertical placement strategy. Defaults to `"auto"` (flips up/down based on available space). */
  placement?: PopupPlacement;
}

// Component

/**
 * Scrollable hour/minute wheel selector supporting both 12-hour (AM/PM) and 24-hour formats.
 */
const TimeWheel: React.FC<TimeWheelProps> = ({
  hour,
  minute,
  timeFormat = "24h",
  unstyled = false,
  onChange,
}) => {
  // Hooks
  const hoursRef = useRef<HTMLDivElement>(null);
  const minutesRef = useRef<HTMLDivElement>(null);

  // Derived values
  const is12h = timeFormat === "12h";
  const isPM = hour >= 12;
  const displayHour12 = hour % 12 === 0 ? 12 : hour % 12;
  const hourOptions = is12h
    ? Array.from({ length: 12 }, (_, index) => index + 1)
    : Array.from({ length: 24 }, (_, index) => index);

  // Event handlers
  const selectHour = (selectedHour: number) => {
    if (!is12h) {
      onChange(selectedHour, minute);
      return;
    }
    let hour24: number;
    if (isPM) {
      hour24 = selectedHour === 12 ? 12 : selectedHour + 12;
    } else {
      hour24 = selectedHour === 12 ? 0 : selectedHour;
    }
    onChange(hour24, minute);
  };
  const togglePeriod = (nextPM: boolean) => {
    if (nextPM === isPM) return;
    let hour24 = hour;
    if (nextPM && hour < 12) {
      hour24 = hour + 12;
    } else if (!nextPM && hour >= 12) {
      hour24 = hour - 12;
    }
    onChange(hour24, minute);
  };

  // Effects
  useEffect(() => {
    const scrollCenter = (container: HTMLDivElement | null, index: number) => {
      if (!container) return;
      const item = container.children[index] as HTMLElement | undefined;
      if (!item) return;
      const targetTop =
        item.offsetTop - container.clientHeight / 2 + item.clientHeight / 2;
      if (
        Math.abs(container.scrollTop - targetTop) > 2 &&
        typeof container.scrollTo === "function"
      ) {
        container.scrollTo({ top: targetTop, behavior: "smooth" });
      }
    };

    // Short delay waits for layout so offsetTop reflects rendered wheel dimensions.
    const timer = setTimeout(() => {
      scrollCenter(hoursRef.current, is12h ? displayHour12 - 1 : hour);
      scrollCenter(minutesRef.current, minute);
    }, 30);
    return () => clearTimeout(timer);
  }, [hour, minute, is12h, displayHour12]);

  // Render
  return (
    <div className={!unstyled ? "sf-cal-time-wheel" : undefined}>
      <div
        className={!unstyled ? "sf-cal-time-highlight" : undefined}
        aria-hidden="true"
      />

      <div className={!unstyled ? "sf-cal-time-columns" : undefined}>
        <div
          ref={hoursRef}
          aria-label="Hours"
          className={!unstyled ? "sf-cal-time-col" : undefined}
        >
          {hourOptions.map((h) => {
            const active = is12h ? displayHour12 === h : hour === h;
            return (
              <div
                key={h}
                className={!unstyled ? "sf-cal-time-item" : undefined}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectHour(h)}
                  className={cn(
                    !unstyled && "sf-cal-time-btn",
                    !unstyled && active && "sf-cal-time-btn--selected",
                  )}
                >
                  {String(h).padStart(2, "0")}
                </button>
              </div>
            );
          })}
        </div>

        <div
          className={!unstyled ? "sf-cal-time-divider" : undefined}
          aria-hidden="true"
        >
          :
        </div>

        <div
          ref={minutesRef}
          aria-label="Minutes"
          className={!unstyled ? "sf-cal-time-col" : undefined}
        >
          {Array.from({ length: 60 }, (_, m) => {
            const active = minute === m;
            return (
              <div
                key={m}
                className={!unstyled ? "sf-cal-time-item" : undefined}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChange(hour, m)}
                  className={cn(
                    !unstyled && "sf-cal-time-btn",
                    !unstyled && active && "sf-cal-time-btn--selected",
                  )}
                >
                  {String(m).padStart(2, "0")}
                </button>
              </div>
            );
          })}
        </div>

        {is12h && (
          <div
            className={!unstyled ? "sf-cal-time-period" : undefined}
            aria-label="Period"
          >
            <button
              type="button"
              aria-pressed={!isPM}
              onClick={() => togglePeriod(false)}
              className={cn(
                !unstyled && "sf-cal-time-period-btn",
                !unstyled && !isPM && "sf-cal-time-period-btn--selected",
              )}
            >
              AM
            </button>
            <button
              type="button"
              aria-pressed={isPM}
              onClick={() => togglePeriod(true)}
              className={cn(
                !unstyled && "sf-cal-time-period-btn",
                !unstyled && isPM && "sf-cal-time-period-btn--selected",
              )}
            >
              PM
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Versatile date, date-range, multiple-date, month, year, time, and datetime
 * picker with strict keyboard parsing, auto-formatting, and locale support.
 */
const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(
  (props, ref) => {
  // Props
  const {
      id: externalId,
      name,
      label,
      hint,
      helperText,
      error,
      required,
      disabled = false,
      readOnly = false,
      fullWidth = true,
      fieldSize,
      layout,
      colSpan,
      className,
      wrapperClassName,
      classNames,
      styles,
      styleConfig,
      tokens,
      theme,
      themeConfig,
      unstyled = false,
      mode: rawMode = "date",
      value,
      defaultValue,
      onChange,
      placeholder = "Select...",
      minDate,
      maxDate,
      disableWeekends = false,
      disabledDates,
      format: rawFormat = "yyyy-mm-dd",
      dateFormat,
      timeFormat = "24h",
      locale = "en-US",
      timezoneAware = false,
      clearable: rawClearable = true,
      isClearable,
      showTodayButton = true,
      showTime = false,
      initialView,
      minView = "day",
      iconPosition = "left",
      placement = "auto",
    } = props;

  // Hooks
  const generatedId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // State
  const [internalValue, setInternalValue] = useState<unknown>(
    defaultValue ?? null,
  );
  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;
  // Compute the initial calendar view anchor only once on mount.
  const initialAnchor = useMemo(() => {
    if (typeof currentValue === "string") {
      return parseStrictDate(currentValue) ?? new Date();
    }
    if (
      currentValue &&
      typeof currentValue === "object" &&
      "start" in currentValue
    ) {
      const start = (currentValue as DateRangeValue).start;
      return (start ? parseStrictDate(start) : null) ?? new Date();
    }
    return new Date();
  }, []);
  const mode: CalendarMode =
    rawMode === "date" && showTime ? "datetime" : rawMode;
  const defaultView: "day" | "month" | "year" =
    mode === "month" ? "month" : mode === "year" ? "year" : "day";
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<"day" | "month" | "year">(
    initialView ?? defaultView,
  );
  const [viewYear, setViewYear] = useState(initialAnchor.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialAnchor.getMonth());
  const [timeState, setTimeState] = useState(() => ({
    hour: initialAnchor.getHours(),
    minute: initialAnchor.getMinutes(),
    endHour: 17,
    endMinute: 0,
  }));
  const [inputText, setInputText] = useState("");
  const [hoverIso, setHoverIso] = useState<string | null>(null);
  const [activeTimeTab, setActiveTimeTab] = useState<"start" | "end">("start");

  // Derived values
  const format = dateFormat ?? rawFormat;
  const clearable = isClearable ?? rawClearable;
  const id = externalId || `${name || "calendar"}-${generatedId}`;
  const displayText = useMemo(() => {
      if (mode === "time") {
        if (typeof currentValue !== "string" || !currentValue) return "";
        const [hour, minute] = currentValue.split(":").map(Number);
        if (Number.isNaN(hour) || Number.isNaN(minute)) return currentValue;
        return formatTimeDisplay(hour, minute, timeFormat);
      }
      if (mode === "time-range") {
        const timeRange = currentValue as TimeRangeValue | null;
        if (!timeRange || (!timeRange.start && !timeRange.end)) return "";
        return `${timeRange.start ?? "--:--"} – ${timeRange.end ?? "--:--"}`;
      }
      if (mode === "range") {
        const dateRange = currentValue as DateRangeValue | null;
        if (!dateRange || (!dateRange.start && !dateRange.end)) return "";
        const startText = dateRange.start
          ? formatDateDisplay(parseStrictDate(dateRange.start), format, locale)
          : "...";
        const endText = dateRange.end
          ? formatDateDisplay(parseStrictDate(dateRange.end), format, locale)
          : "...";
        return `${startText} – ${endText}`;
      }
      if (mode === "multiple") {
        const selectedDates = Array.isArray(currentValue) ? currentValue : [];
        return selectedDates.length > 0
          ? `${selectedDates.length} date(s) selected`
          : "";
      }
      const parsed = parseStrictDate(currentValue);
      let displayFormat: DateDisplayFormat = format;
      if (mode === "month") displayFormat = "mm-yyyy";
      else if (mode === "year") displayFormat = "yyyy";

      return formatDateDisplay(
        parsed,
        displayFormat,
        locale,
        mode === "datetime",
        timeFormat,
      );
    }, [currentValue, mode, format, locale, timeFormat]);
  const commit = (next: unknown) => {
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
  };
  const disableOpts = { minDate, maxDate, disableWeekends, disabledDates };
  const isDisabled = (dt: Date) => isDateDisabled(dt, disableOpts);
  const selectedDate = parseStrictDate(currentValue);
  const handleClear = () => {
    commit(mode === "multiple" ? [] : null);
    setInputText("");
  };
  const shiftView = (direction: -1 | 1) => {
    if (view === "day") {
      const nextMonth = viewMonth + direction;
      if (nextMonth < 0 || nextMonth > 11) {
        setViewMonth(nextMonth < 0 ? 11 : 0);
        setViewYear((year) => year + direction);
      } else {
        setViewMonth(nextMonth);
      }
      return;
    }
    const yearStep = view === "year" ? 10 : 1;
    setViewYear((year) => year + direction * yearStep);
  };
  const commitParsedDate = (parsed: Date) => {
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    if (mode === "month") {
      commit(`${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}`);
    } else if (mode === "year") {
      commit(String(parsed.getFullYear()));
    } else {
      commit(
        mode === "datetime"
          ? toIsoDateTime(parsed, timezoneAware)
          : toIsoDate(parsed),
      );
    }
  };
  const handleDaySelect = (dayNum: number) => {
    const clickedDate = new Date(
      viewYear,
      viewMonth,
      dayNum,
      timeState.hour,
      timeState.minute,
    );
    if (isDisabled(clickedDate)) return;
    const clickedIso = toIsoDate(clickedDate);

    if (mode === "multiple") {
      const nextDates = Array.isArray(currentValue) ? [...currentValue] : [];
      const existingIndex = nextDates.indexOf(clickedIso);
      if (existingIndex >= 0) nextDates.splice(existingIndex, 1);
      else nextDates.push(clickedIso);
      commit(nextDates);
      return;
    }

    if (mode === "range") {
      const previousRange = (currentValue as DateRangeValue | null) ?? {
        start: null,
        end: null,
      };
      if (!previousRange.start || previousRange.end) {
        commit({ start: clickedIso, end: null });
      } else {
        const startDate = parseStrictDate(previousRange.start);
        // Automatically swap start/end if the user clicks an earlier date second.
        const isBeforeStart =
          startDate && toMidnight(clickedDate) < toMidnight(startDate);
        commit(
          isBeforeStart
            ? { start: clickedIso, end: previousRange.start }
            : { start: previousRange.start, end: clickedIso },
        );
        setIsOpen(false);
      }
      return;
    }

    if (mode === "datetime") {
      commit(toIsoDateTime(clickedDate, timezoneAware));
      return;
    }

    commit(clickedIso);
    setIsOpen(false);
  };
  const handleKeyboardCommit = () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      if (isTypable) commit(null);
      return;
    }
    if (mode === "time") {
      const timeMatch = trimmed.match(/^(\d{1,2}):(\d{2})$/);
      const hour = timeMatch ? Number(timeMatch[1]) : -1;
      const minute = timeMatch ? Number(timeMatch[2]) : -1;
      if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
        setTimeState((prev) => ({ ...prev, hour, minute }));
        commit(formatTime24(hour, minute));
      } else {
        setInputText(displayText);
      }
      return;
    }
    if (mode === "month") {
      const parsed = parseStrictDate(inputText, "mm-yyyy");
      if (parsed) commitParsedDate(parsed);
      else setInputText(displayText);
      return;
    }
    if (mode === "year") {
      if (/^\d{4}$/.test(trimmed)) {
        const year = Number(trimmed);
        setViewYear(year);
        commit(String(year));
      } else {
        setInputText(displayText);
      }
      return;
    }
    if (mode !== "date" && mode !== "datetime") return;
    const parsed = parseStrictDate(inputText, format);
    if (parsed && !isDisabled(parsed)) commitParsedDate(parsed);
    else setInputText(displayText);
  };
  const weekdays = useMemo(() => getLocaleWeekdayNames(locale), [locale]);
  const months = useMemo(() => getLocaleMonthNames(locale), [locale]);
  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDow = getFirstDayOfMonth(viewYear, viewMonth);
  const decadeStart = Math.floor(viewYear / 10) * 10;
  const isDaySelected = (iso: string): boolean => {
    if (mode === "multiple" && Array.isArray(currentValue)) return currentValue.includes(iso);
    if (mode === "range" && currentValue && typeof currentValue === "object") {
      const r = currentValue as DateRangeValue;
      return r.start === iso || r.end === iso;
    }
    return selectedDate ? toIsoDate(selectedDate) === iso : false;
  };
  const renderToggleButton = (side: "left" | "right") => (
    <button
      type="button"
      disabled={disabled}
      aria-label={isTimeOnly ? "Toggle time picker" : "Toggle calendar"}
      className={
        !unstyled
          ? `sf-icon-btn ${side === "left" ? "sf-affix--prefix" : "sf-affix--suffix"}`
          : undefined
      }
      style={isOpen ? { color: "var(--sf-primary)" } : undefined}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled && !readOnly) setIsOpen((o) => !o);
      }}
    >
      {isTimeOnly ? <ClockIcon /> : <CalendarIcon />}
    </button>
  );
  const isTimeOnly = mode === "time" || mode === "time-range";
  const isTypable =
      mode === "date" ||
      mode === "datetime" ||
      mode === "month" ||
      mode === "year" ||
      mode === "time";
  const effectiveInputFormat: DateDisplayFormat =
      mode === "month" ? "mm-yyyy" : mode === "year" ? "yyyy" : format;
  const todayIso = toIsoDate(toMidnight(new Date()));
  const todayDate = new Date();
  let hasValue: boolean;
  if (mode === "range") {
    const range = currentValue as DateRangeValue | null;
    hasValue = Boolean(range?.start || range?.end);
  } else if (mode === "time-range") {
    const range = currentValue as TimeRangeValue | null;
    hasValue = Boolean(range?.start || range?.end);
  } else if (mode === "multiple") {
    hasValue = Array.isArray(currentValue) && currentValue.length > 0;
  } else {
    hasValue = Boolean(currentValue);
  }
  const hasFooter =
      showTodayButton || hasValue || mode === "datetime" || isTimeOnly;
  const weekRowCount = Math.ceil((firstDow + daysInMonth) / 7);
  const dynamicCalHeight = isTimeOnly
      ? 260
      : view === "day"
        ? 124 + weekRowCount * 34
        : 270;
  const preferredCalHeight =
      dynamicCalHeight +
      (mode === "range" ? 42 : 0) +
      (mode === "datetime" ? 140 : 0);
  const popupPos = usePopupPosition({
      isOpen: isOpen && !disabled,
      anchorRef: containerRef,
      popupRef: popoverRef,
      placement,
      preferredHeight: preferredCalHeight,
      preferredWidth: 360,
      minHeight: 200,
      offset: 4,
      viewportPadding: 8,
  });
  const rangeBounds = useMemo(() => {
      if (mode !== "range") {
        return { start: null as string | null, end: null as string | null };
      }
      const range = (currentValue as DateRangeValue | null) ?? {
        start: null,
        end: null,
      };
      if (range.start && range.end) {
        return range.start <= range.end
          ? { start: range.start, end: range.end }
          : { start: range.end, end: range.start };
      }
      if (range.start && !range.end && hoverIso) {
        return range.start <= hoverIso
          ? { start: range.start, end: hoverIso }
          : { start: hoverIso, end: range.start };
      }
      return { start: range.start, end: null };
    }, [mode, currentValue, hoverIso]);

  // Effects
  useEffect(() => {
      setInputText(displayText);
    }, [displayText]);
  useOutsideDismiss(isOpen, containerRef, () => setIsOpen(false));

  // Render
  return (
      <FormFieldWrapper
        id={id}
        label={label}
        hint={hint}
        error={error}
        helperText={helperText}
        required={required}
        disabled={disabled}
        fullWidth={fullWidth}
        fieldSize={fieldSize}
        colSpan={colSpan}
        layout={layout}
        wrapperClassName={wrapperClassName}
        classNames={classNames}
        styles={styles}
        styleConfig={styleConfig}
        tokens={tokens}
        theme={theme}
        themeConfig={themeConfig}
        unstyled={unstyled}
      >
        <div
          ref={containerRef}
          className={cn(!unstyled && "sf-popover", className)}
        >
          <div
            style={styles?.control}
            onClick={() => !disabled && !readOnly && setIsOpen((o) => !o)}
            className={cn(
              !unstyled && "sf-control sf-control-box",
              !unstyled && error && "sf-control-box--error",
              !unstyled && disabled && "sf-control-box--disabled",
              !unstyled && readOnly && "sf-control-box--readonly",
              classNames?.control,
            )}
          >
            {iconPosition === "left" && renderToggleButton("left")}

            <input
              ref={ref}
              id={id}
              name={name}
              type="text"
              value={inputText}
              placeholder={placeholder}
              disabled={disabled}
              readOnly={readOnly || !isTypable}
              required={required}
              aria-invalid={error ? true : undefined}
              className={cn(!unstyled && "sf-input", classNames?.input)}
              style={
                !isTypable
                  ? {
                      caretColor: "transparent",
                      cursor: disabled ? "not-allowed" : "pointer",
                    }
                  : undefined
              }
              onFocus={() => !disabled && !readOnly && setIsOpen(true)}
              onClick={(e) => {
                e.stopPropagation();
                if (!disabled && !readOnly && !isOpen) setIsOpen(true);
              }}
              onChange={(e) => {
                const raw = e.target.value;
                if (!raw) {
                  setInputText("");
                  commit(null);
                  return;
                }
                if (mode === "time") {
                  const formatted = autoFormatTimeInput(raw, inputText);
                  if (formatted === null) return;
                  setInputText(formatted);
                  if (formatted.replace(/\D/g, "").length === 4) {
                    const [hh, mm] = formatted.split(":").map(Number);
                    setTimeState((s) => ({ ...s, hour: hh, minute: mm }));
                    commit(formatted);
                  }
                  return;
                }
                const formatted = autoFormatDateInput(
                  raw,
                  inputText,
                  effectiveInputFormat,
                );
                if (formatted === null) return;
                setInputText(formatted);
                const parsed = parseStrictDate(formatted, effectiveInputFormat);
                let expectedDigits = 8;
                if (
                  effectiveInputFormat === "yyyy" ||
                  effectiveInputFormat === "dd-mm"
                ) {
                  expectedDigits = 4;
                } else if (effectiveInputFormat === "mm-yyyy") {
                  expectedDigits = 6;
                }
                if (
                  parsed &&
                  formatted.replace(/\D/g, "").length >= expectedDigits &&
                  !isDisabled(parsed)
                ) {
                  commitParsedDate(parsed);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleKeyboardCommit();
                  return;
                }
                if (e.key === "Escape") {
                  setIsOpen(false);
                  return;
                }
                if (isTypable) {
                  if (e.ctrlKey || e.metaKey || e.altKey) return;
                  const navKeys = [
                    "Backspace",
                    "Delete",
                    "ArrowLeft",
                    "ArrowRight",
                    "Tab",
                    "Home",
                    "End",
                  ];
                  if (navKeys.includes(e.key)) return;
                  if (mode === "time") {
                    if (!/^[\d:]$/.test(e.key)) e.preventDefault();
                    return;
                  }
                  const allowLetter =
                    effectiveInputFormat === "dd-MMM-yyyy" &&
                    /^[a-zA-Z]$/.test(e.key);
                  const allowTime =
                    mode === "datetime" && /^[ :T]$/.test(e.key);
                  if (!/^[\d\-/.]$/.test(e.key) && !allowLetter && !allowTime) {
                    e.preventDefault();
                  }
                }
              }}
              onBlur={handleKeyboardCommit}
            />

            {clearable && hasValue && !disabled && !readOnly && (
              <button
                type="button"
                aria-label="Clear date"
                className={!unstyled ? "sf-icon-btn" : undefined}
                onClick={(e) => {
                  e.stopPropagation();
                  handleClear();
                }}
              >
                <ClearIcon />
              </button>
            )}

            {iconPosition === "right" && !disabled && renderToggleButton("right")}

            {disabled && (
              <span
                className={!unstyled ? "sf-affix sf-affix--suffix" : undefined}
                aria-hidden="true"
              >
                <LockIcon />
              </span>
            )}
          </div>

          {isOpen && !disabled && (
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Date and time picker"
              data-sf-placement={popupPos.placement}
              data-sf-constrained={popupPos.isConstrained ? "true" : undefined}
              className={cn(
                !unstyled && "sf-menu sf-cal-popover",
                !unstyled && popupPos.placement === "top" && "sf-menu--top",
              )}
              style={{
                ...(popupPos.isConstrained
                  ? { maxHeight: popupPos.maxHeight }
                  : undefined),
                maxWidth:
                  popupPos.boundaryWidth > 0
                    ? Math.min(360, popupPos.boundaryWidth)
                    : 360,
                ...(popupPos.placement === "top"
                  ? { bottom: "calc(100% + 4px)", top: "auto" }
                  : undefined),
                ...(popupPos.offsetX !== 0
                  ? { left: popupPos.offsetX }
                  : undefined),
              }}
            >
              {!isTimeOnly && (
                <>
                  <div className={!unstyled ? "sf-cal-header" : undefined}>
                    <button
                      type="button"
                      aria-label="Previous"
                      className={!unstyled ? "sf-cal-nav-btn" : undefined}
                      onClick={() => shiftView(-1)}
                    >
                      <ChevronLeftIcon />
                    </button>

                    <div
                      className={!unstyled ? "sf-cal-header-labels" : undefined}
                    >
                      {view === "day" && (
                        <button
                          type="button"
                          className={!unstyled ? "sf-cal-label-btn" : undefined}
                          onClick={() => setView("month")}
                        >
                          {months[viewMonth]}
                        </button>
                      )}
                      <button
                        type="button"
                        className={!unstyled ? "sf-cal-label-btn" : undefined}
                        onClick={() => setView("year")}
                      >
                        {view === "year"
                          ? `${decadeStart}–${decadeStart + 9}`
                          : viewYear}
                      </button>
                    </div>

                    <button
                      type="button"
                      aria-label="Next"
                      className={!unstyled ? "sf-cal-nav-btn" : undefined}
                      onClick={() => shiftView(1)}
                    >
                      <ChevronRightIcon />
                    </button>
                  </div>

                  {mode === "range" && (
                    <div className={!unstyled ? "sf-cal-presets" : undefined}>
                      {RANGE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className={!unstyled ? "sf-cal-preset-btn" : undefined}
                          onClick={() => {
                            commit(preset.getRange());
                            setHoverIso(null);
                            setIsOpen(false);
                          }}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className={!unstyled ? "sf-cal-body" : undefined}>
                    {view === "day" && (
                      <>
                        <div
                          className={!unstyled ? "sf-cal-grid" : undefined}
                          style={{ marginBottom: 4 }}
                        >
                          {weekdays.map((w) => (
                            <div
                              key={w}
                              className={
                                !unstyled ? "sf-cal-weekday" : undefined
                              }
                            >
                              {w}
                            </div>
                          ))}
                        </div>
                        <div
                          className={!unstyled ? "sf-cal-grid" : undefined}
                          onMouseLeave={() =>
                            mode === "range" && setHoverIso(null)
                          }
                        >
                          {Array.from({ length: firstDow }, (_, i) => (
                            <div key={`empty-${i}`} />
                          ))}
                          {Array.from({ length: daysInMonth }, (_, i) => {
                            const dayNum = i + 1;
                            const dt = new Date(viewYear, viewMonth, dayNum);
                            const iso = toIsoDate(dt);
                            const isDis = isDisabled(dt);
                            const selected = isDaySelected(iso);
                            const isToday = iso === todayIso;
                            const isRangeStart =
                              mode === "range" &&
                              Boolean(
                                rangeBounds.start &&
                                  rangeBounds.end &&
                                  iso === rangeBounds.start &&
                                  rangeBounds.start !== rangeBounds.end,
                              );
                            const isRangeEnd =
                              mode === "range" &&
                              Boolean(
                                rangeBounds.start &&
                                  rangeBounds.end &&
                                  iso === rangeBounds.end &&
                                  rangeBounds.start !== rangeBounds.end,
                              );
                            const isInRange =
                              mode === "range" &&
                              Boolean(
                                rangeBounds.start &&
                                  rangeBounds.end &&
                                  iso > rangeBounds.start &&
                                  iso < rangeBounds.end,
                              );

                            return (
                              <button
                                key={iso}
                                type="button"
                                disabled={isDis}
                                aria-pressed={selected}
                                onMouseEnter={() => {
                                  if (mode === "range" && !isDis)
                                    setHoverIso(iso);
                                }}
                                onClick={() => handleDaySelect(dayNum)}
                                className={cn(
                                  !unstyled && "sf-cal-day",
                                  !unstyled && isToday && "sf-cal-day--today",
                                  !unstyled &&
                                    isInRange &&
                                    "sf-cal-day--in-range",
                                  !unstyled &&
                                    selected &&
                                    "sf-cal-day--selected",
                                  !unstyled &&
                                    isRangeStart &&
                                    "sf-cal-day--range-start",
                                  !unstyled &&
                                    isRangeEnd &&
                                    "sf-cal-day--range-end",
                                )}
                              >
                                {dayNum}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}

                    {view === "month" && (
                      <div className={!unstyled ? "sf-cal-months" : undefined}>
                        {months.map((mName, idx) => {
                          const isCurrentMonth =
                            todayDate.getFullYear() === viewYear &&
                            todayDate.getMonth() === idx;
                          const isSelectedMonth = Boolean(
                            selectedDate &&
                              selectedDate.getFullYear() === viewYear &&
                              selectedDate.getMonth() === idx,
                          );

                          return (
                            <button
                              key={mName}
                              type="button"
                              className={cn(
                                !unstyled && "sf-cal-cell",
                                !unstyled &&
                                  isCurrentMonth &&
                                  "sf-cal-cell--today",
                                !unstyled &&
                                  isSelectedMonth &&
                                  "sf-cal-cell--selected",
                              )}
                              onClick={() => {
                                setViewMonth(idx);
                                if (mode === "month" || minView === "month") {
                                  commit(
                                    `${viewYear}-${String(idx + 1).padStart(2, "0")}`,
                                  );
                                  setIsOpen(false);
                                } else {
                                  setView("day");
                                }
                              }}
                            >
                              {mName}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {view === "year" && (
                      <div className={!unstyled ? "sf-cal-years" : undefined}>
                        {Array.from(
                          { length: 12 },
                          (_, i) => decadeStart - 1 + i,
                        ).map((yr) => {
                          const isCurrentYear = todayDate.getFullYear() === yr;
                          const isSelectedYear = selectedDate?.getFullYear() === yr;

                          return (
                            <button
                              key={yr}
                              type="button"
                              className={cn(
                                !unstyled && "sf-cal-cell",
                                !unstyled &&
                                  isCurrentYear &&
                                  "sf-cal-cell--today",
                                !unstyled &&
                                  isSelectedYear &&
                                  "sf-cal-cell--selected",
                              )}
                              onClick={() => {
                                setViewYear(yr);
                                if (mode === "year" || minView === "year") {
                                  commit(String(yr));
                                  setIsOpen(false);
                                } else {
                                  setView("month");
                                }
                              }}
                            >
                              {yr}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {hasFooter && (
                <div className={!unstyled ? "sf-cal-footer" : undefined}>
                  {(mode === "datetime" ||
                    mode === "time" ||
                    mode === "time-range") && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      {mode === "time-range" && (
                        <div
                          className={!unstyled ? "sf-cal-time-tabs" : undefined}
                        >
                          <button
                            type="button"
                            onClick={() => setActiveTimeTab("start")}
                            className={cn(
                              !unstyled && "sf-cal-time-tab",
                              !unstyled &&
                                activeTimeTab === "start" &&
                                "sf-cal-time-tab--active",
                            )}
                          >
                            Start:{" "}
                            {formatTimeDisplay(
                              timeState.hour,
                              timeState.minute,
                              timeFormat,
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveTimeTab("end")}
                            className={cn(
                              !unstyled && "sf-cal-time-tab",
                              !unstyled &&
                                activeTimeTab === "end" &&
                                "sf-cal-time-tab--active",
                            )}
                          >
                            End:{" "}
                            {formatTimeDisplay(
                              timeState.endHour,
                              timeState.endMinute,
                              timeFormat,
                            )}
                          </button>
                        </div>
                      )}

                      <TimeWheel
                        hour={
                          mode === "time-range" && activeTimeTab === "end"
                            ? timeState.endHour
                            : timeState.hour
                        }
                        minute={
                          mode === "time-range" && activeTimeTab === "end"
                            ? timeState.endMinute
                            : timeState.minute
                        }
                        timeFormat={timeFormat}
                        unstyled={unstyled}
                        onChange={(h, m) => {
                          if (mode === "time-range") {
                            const nextState =
                              activeTimeTab === "end"
                                ? { ...timeState, endHour: h, endMinute: m }
                                : { ...timeState, hour: h, minute: m };
                            setTimeState(nextState);
                            commit({
                              start: formatTime24(nextState.hour, nextState.minute),
                              end: formatTime24(nextState.endHour, nextState.endMinute),
                            });
                          } else if (mode === "time") {
                            setTimeState((s) => ({ ...s, hour: h, minute: m }));
                            commit(formatTime24(h, m));
                          } else if (mode === "datetime") {
                            setTimeState((s) => ({ ...s, hour: h, minute: m }));
                            const base = selectedDate ?? new Date(viewYear, viewMonth, 1);
                            base.setHours(h, m, 0, 0);
                            commit(toIsoDateTime(base, timezoneAware));
                          }
                        }}
                      />
                    </div>
                  )}

                  <div
                    className={!unstyled ? "sf-cal-footer-actions" : undefined}
                  >
                    {showTodayButton ? (
                      <button
                        type="button"
                        className={
                          !unstyled ? "sf-cal-shortcut-btn" : undefined
                        }
                        onClick={() => {
                          const now = new Date();
                          const h = now.getHours();
                          const m = now.getMinutes();
                          const hhmm = formatTime24(h, m);
                          if (mode === "time") {
                            setTimeState((s) => ({ ...s, hour: h, minute: m }));
                            commit(hhmm);
                            return;
                          }
                          if (mode === "time-range") {
                            const nextState =
                              activeTimeTab === "end"
                                ? { ...timeState, endHour: h, endMinute: m }
                                : { ...timeState, hour: h, minute: m };
                            setTimeState(nextState);
                            commit({
                              start: formatTime24(nextState.hour, nextState.minute),
                              end: formatTime24(nextState.endHour, nextState.endMinute),
                            });
                            return;
                          }
                          const midnight = toMidnight(now);
                          if (isDisabled(midnight)) return;
                          setViewYear(now.getFullYear());
                          setViewMonth(now.getMonth());
                          if (mode === "datetime") {
                            setTimeState((s) => ({ ...s, hour: h, minute: m }));
                            commit(toIsoDateTime(now, timezoneAware));
                          } else {
                            commit(toIsoDate(midnight));
                            setIsOpen(false);
                          }
                        }}
                      >
                        {mode === "datetime" || isTimeOnly ? "Now" : "Today"}
                      </button>
                    ) : (
                      <span />
                    )}

                    <div
                      style={{ display: "flex", alignItems: "center", gap: 12 }}
                    >
                      {hasValue && mode !== "datetime" && (
                        <button
                          type="button"
                          className={!unstyled ? "sf-cal-clear-btn" : undefined}
                          onClick={handleClear}
                        >
                          Clear
                        </button>
                      )}

                      {(mode === "datetime" || isTimeOnly) && (
                        <button
                          type="button"
                          className={!unstyled ? "sf-cal-apply-btn" : undefined}
                          onClick={() => setIsOpen(false)}
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </FormFieldWrapper>
    );
},
);
DatePicker.displayName = "DatePicker";

// Export
export {
  DatePicker as CustomDatePicker,
  type DatePickerProps as CustomDatePickerProps,
};
export {
  isLeapYear,
  getDaysInMonth,
  getFirstDayOfMonth,
  toMidnight,
  addMonthsSafe,
  toIsoDate,
  toIsoDateTime,
  parseStrictDate,
  formatDateDisplay,
  formatTimeDisplay,
  getLocaleWeekdayNames,
  getLocaleMonthNames,
  isDateDisabled,
  type CalendarMode,
  type DateDisplayFormat,
  type DateRangeValue,
  type TimeRangeValue,
} from "./dateEngine";
export { TimeWheel, DatePicker };
