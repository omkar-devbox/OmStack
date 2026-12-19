"use client";

// External imports
import React, { useState, useId } from "react";

// Internal imports
import { useControlTheme } from "../styles/themeManager";
import { cn, styleConfigToCssVars, tokensToCssVars } from "../utils/helpers";
import type { CommonFieldProps } from "../types";
import { ClearIcon } from "../utils/icons";

// Types
export interface FormFieldWrapperProps extends CommonFieldProps {
  id: string;
  hideLabel?: boolean;
  charCount?: { current: number; max?: number };
  children: React.ReactNode;
}

export interface ExtraProps<T = string> extends CommonFieldProps {
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  placeholder?: string;
}

/** Manages state that works either as controlled (`value !== undefined`) or uncontrolled. */
export function useControllable<T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void,
) {
  const [internal, setInternal] = useState<T>(defaultValue);
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;
  const update = (next: T) => {
    if (!isControlled) setInternal(next);
    onChange?.(next);
  };
  return [current, update] as const;
}

export function RemoveValueButton({
  label, ...button
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: React.ReactNode }) {
  return (
    <button type="button" aria-label={`Remove ${String(label)}`} {...button}>
      <ClearIcon size={11} />
    </button>
  );
}

/**
 * Manages shared field state, generated ID fallback, and disabled/read-only locking
 * for standalone specialty field components.
 *
 * Supports both controlled (`props.value` defined) and uncontrolled usage.
 */
export function useExtra<T>(props: ExtraProps<T>, empty: T) {
  // Hooks
  const generatedId = useId();

  const locked = Boolean(props.disabled || props.readOnly);
  const [value, update] = useControllable(props.value, props.defaultValue ?? empty, props.onChange);
  return {
    id: props.id || generatedId,
    value,
    change(next: T) {
      if (!locked) update(next);
    },
    locked,
  };
}

// Helpers
export function resolveColSpanStyle(
  colSpan: FormFieldWrapperProps["colSpan"],
): React.CSSProperties | undefined {
  if (colSpan === "full") {
    return { gridColumn: "1 / -1" };
  }
  if (typeof colSpan === "number") {
    return { gridColumn: `span min(${colSpan}, var(--sf-visible-cols, ${colSpan}))` };
  }
  return undefined;
}

// Component
/**
 * Standard layout wrapper providing label, required indicator, CSS token variables,
 * validation error/helper text, and optional character counter around a form control.
 */
const FormFieldWrapper: React.FC<FormFieldWrapperProps> = ({
  id,
  label,
  hint,
  error,
  helperText,
  required,
  disabled,
  fullWidth = true,
  fieldSize,
  colSpan,
  layout = "vertical",
  hideLabel = false,
  charCount,
  wrapperClassName,
  classNames,
  styles,
  styleConfig,
  tokens,
  theme,
  themeConfig,
  unstyled = false,
  children,
}) => {
  // Hooks
  const controlTheme = useControlTheme(unstyled, theme, themeConfig);
  const themeVars = controlTheme.style;

  // Derived values
  const tokenStyle = tokensToCssVars(tokens);
  const configStyle = styleConfigToCssVars(styleConfig);
  const colSpanStyle = resolveColSpanStyle(colSpan);
  const hasWrapperStyle = Boolean(
    themeVars || tokenStyle || configStyle || colSpanStyle || styles?.wrapper,
  );
  const wrapperStyle = hasWrapperStyle
    ? {
        ...themeVars,
        ...configStyle,
        ...tokenStyle,
        ...colSpanStyle,
        ...styles?.wrapper,
      }
    : undefined;
  const hasFooter = Boolean(error || helperText || charCount);

  let footerMessage: React.ReactNode;
  if (error) {
    footerMessage = (
      <p
        id={`${id}-error`}
        role="alert"
        style={styles?.error}
        className={cn(!unstyled && "sf-error", classNames?.error)}
      >
        {error}
      </p>
    );
  } else if (helperText) {
    footerMessage = (
      <p
        id={`${id}-helper`}
        style={styles?.helper}
        className={cn(!unstyled && "sf-helper", classNames?.helper)}
      >
        {helperText}
      </p>
    );
  } else {
    // Empty spacer keeps the character counter aligned to the end of the footer row.
    footerMessage = <span />;
  }

  // Render
  return (
    <div
      data-sf-theme={controlTheme["data-sf-theme"]}
      data-sf-unstyled={unstyled ? "true" : undefined}
      style={wrapperStyle}
      className={cn(
        !unstyled && "sf-field",
        !unstyled && fieldSize && `sf-field--${fieldSize}`,
        !unstyled && fullWidth && "sf-field--full",
        !unstyled &&
          layout === "horizontal" &&
          !hideLabel &&
          "sf-field--horizontal",
        colSpan === "full" && !unstyled && "sf-col-span-full",
        wrapperClassName,
        classNames?.wrapper,
      )}
    >
      {label && !hideLabel && (
        <label
          htmlFor={id}
          title={typeof hint === "string" ? hint : undefined}
          style={
            styleConfig?.label
              ? { color: styleConfig.label, ...styles?.label }
              : styles?.label
          }
          className={cn(
            !unstyled && "sf-label",
            !unstyled && disabled && "sf-label--disabled",
            classNames?.label,
          )}
        >
          <span>{label}</span>
          {required && (
            <span
              className={!unstyled ? "sf-required" : undefined}
              aria-hidden="true"
            >
              *
            </span>
          )}
        </label>
      )}

      <div className={!unstyled ? "sf-field-body" : undefined}>
        {children}

        {hasFooter && (
          <div className={!unstyled ? "sf-footer-row" : undefined}>
            {footerMessage}

            {charCount && (
              <span className={!unstyled ? "sf-char-count" : undefined}>
                {charCount.max !== undefined
                  ? `${charCount.current}/${charCount.max}`
                  : charCount.current}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Thin wrapper around `FormFieldWrapper` for tool-style specialty fields,
 * merging an internal runtime `issue` when no external `field.error` is set.
 */
function Frame({
  field,
  id,
  children,
  issue,
}: {
  field: CommonFieldProps;
  id: string;
  children: React.ReactNode;
  issue?: string;
}) {
  // Render
  return (
    <FormFieldWrapper {...field} id={id} error={field.error || issue}>
      <div className="sf-tools">{children}</div>
    </FormFieldWrapper>
  );
}

// Export
export { FormFieldWrapper, Frame };
