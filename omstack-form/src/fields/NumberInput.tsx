"use client";

// External imports
import React, { useEffect, useState, forwardRef } from "react";

// Internal imports
import { BaseTextInput } from "./TextInput";
import { type SharedProps, type TextInputProps } from "../types";

// Types
export interface NumericFormatProps extends SharedProps {
  value?: number | null;
  defaultValue?: number | null;
  onChange?: (value: number | null) => void;
  placeholder?: string;
  locale?: string;
  currency?: string;
  decimals?: number;
  min?: number;
  max?: number;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
}

// Helpers
/** Clamps decimal precision to 0–20 as required by `Number.prototype.toFixed` and `Intl.NumberFormat`. */
function clampDecimals(precision: number): number {
  return Math.min(20, Math.max(0, Math.trunc(precision)));
}

/** Returns true for empty or partial numeric prefixes that cannot yet be parsed as a number. */
function isIncompleteNumericText(text: string): boolean {
  return text === "" || text === "-" || text === "." || text === "-.";
}

// Component
/** Native HTML numeric input wrapped with standard form field chrome. */
const NumberInput = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLInputElement, Omit<TextInputProps, "type">>(
    (props, ref) => <BaseTextInput ref={ref} {...props} type="number" />,
  ),
  { displayName: "NumberInput" },
);

const numericDraft = /^-?\d*\.?\d*$/;

function finalizeNumber(value: number, decimals: number, min?: number, max?: number) {
  const bounded = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, value));
  return Number(bounded.toFixed(decimals));
}

const DecimalInput: React.FC<NumericFormatProps> = ({
  value,
  defaultValue,
  onChange,
  decimals: precision = 2,
  onFocus,
  onBlur,
  min,
  max,
  ...rest
}) => {
  // Derived values
  const decimals = clampDecimals(precision);

  // State
  const [text, setText] = useState(() => {
    const initialValue = value ?? defaultValue;
    return initialValue != null ? Number(initialValue).toFixed(decimals) : "";
  });
  const [isFocused, setIsFocused] = useState(false);

  // Event handlers
  function handleFocus(event: React.FocusEvent<HTMLInputElement>) {
    setIsFocused(true);
    onFocus?.(event);
  }

  function handleChange(rawValue: string) {
    if (!numericDraft.test(rawValue)) return;
    setText(rawValue);
    if (isIncompleteNumericText(rawValue)) {
      onChange?.(null);
      return;
    }
    const parsed = Number(rawValue);
    if (!Number.isNaN(parsed)) {
      onChange?.(parsed);
    }
  }

  function handleBlur(event: React.FocusEvent<HTMLInputElement>) {
    setIsFocused(false);
    if (isIncompleteNumericText(text)) {
      setText("");
      onBlur?.(event);
      return;
    }
    const parsed = Number(text);
    if (!Number.isNaN(parsed)) {
      const rounded = finalizeNumber(parsed, decimals, min, max);
      setText(rounded.toFixed(decimals));
      onChange?.(rounded);
    }
    onBlur?.(event);
  }

  // Effects
  // Defer syncing external values until blur so typing isn't overwritten by fixed-decimal formatting.
  useEffect(() => {
    if (!isFocused && value !== undefined) {
      setText(value != null ? value.toFixed(decimals) : "");
    }
  }, [value, isFocused, decimals]);

  // Render
  // Uses type="text" with decimal inputMode so partial values like "-" and "." remain editable.
  return (
    <BaseTextInput
      {...rest}
      type="text"
      inputMode="decimal"
      value={text}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
};

/**
 * Currency input displaying locale-formatted currency when blurred and raw numeric
 * text while focused, with clamping and rounding applied on blur.
 */
const CurrencyInput: React.FC<NumericFormatProps> = ({
  value,
  defaultValue,
  onChange,
  locale = "en-US",
  currency = "USD",
  onFocus,
  onBlur,
  min,
  max,
  decimals: precision = 2,
  ...rest
}) => {
  // Derived values
  const decimals = clampDecimals(precision);

  // State
  const [isFocused, setIsFocused] = useState(false);
  const [internalValue, setInternalValue] = useState<number | null>(
    defaultValue ?? null,
  );
  const currentValue = value !== undefined ? value : internalValue;
  const [rawText, setRawText] = useState(() =>
    currentValue != null ? String(currentValue) : "",
  );

  // Derived values
  const formattedValue =
    currentValue != null
      ? new Intl.NumberFormat(locale, {
          style: "currency",
          currency,
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }).format(currentValue)
      : "";

  // Event handlers
  function handleFocus(event: React.FocusEvent<HTMLInputElement>) {
    onFocus?.(event);
    setIsFocused(true);
    setRawText(currentValue != null ? String(currentValue) : "");
  }

  function handleChange(rawValue: string) {
    if (!numericDraft.test(rawValue)) return;
    setRawText(rawValue);
    const parsed = isIncompleteNumericText(rawValue) ? null : Number(rawValue);
    if (value === undefined) setInternalValue(parsed);
    onChange?.(parsed);
  }

  function handleBlur(event: React.FocusEvent<HTMLInputElement>) {
    setIsFocused(false);
    if (currentValue != null) {
      const rounded = finalizeNumber(currentValue, decimals, min, max);
      if (value === undefined) setInternalValue(rounded);
      if (rounded !== currentValue) onChange?.(rounded);
    }
    onBlur?.(event);
  }

  // Effects
  useEffect(() => {
    if (!isFocused) {
      setRawText(currentValue != null ? String(currentValue) : "");
    }
  }, [currentValue, isFocused]);

  // Render
  return (
    <BaseTextInput
      {...rest}
      type="text"
      inputMode="decimal"
      value={isFocused ? rawText : formattedValue}
      onFocus={handleFocus}
      onChange={handleChange}
      onBlur={handleBlur}
    />
  );
};

/** Percentage specialization of `DecimalInput` defaulting to 0–100 with a `%` suffix. */
const PercentageInput: React.FC<NumericFormatProps> = ({
  min = 0,
  max = 100,
  decimals = 2,
  ...rest
}) => (
  <DecimalInput {...rest} min={min} max={max} decimals={decimals} suffix="%" />
);

// Export
export { NumberInput, DecimalInput, CurrencyInput, PercentageInput };
