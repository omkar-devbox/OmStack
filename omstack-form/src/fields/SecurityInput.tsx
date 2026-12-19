"use client";

// External imports
import React, { useId, useRef, useState } from "react";

// Internal imports
import { useControlTheme } from "../styles/themeManager";
import { ClearIcon } from "../utils/icons";
import { processText, cn } from "../utils/helpers";
import { type TextOptions, type CommonFieldProps } from "../types";
import { FormFieldWrapper, useExtra, type ExtraProps } from "./FieldWrapper";
import { TextInput, PasswordInput } from "./TextInput";
import { idError, type IndianId } from "../validation/validators";

// Types
export interface OTPInputProps
  extends CommonFieldProps,
    Pick<
      TextOptions,
      "digits" | "textCase" | "clearOnEscape" | "selectOnFocus"
    > {
  clearable?: boolean;
  autoComplete?: string;
  onComplete?: (code: string) => void;
  length?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  mask?: boolean;
  alphanumeric?: boolean;
}

// Constants
const STRENGTH_LABELS = ["Very weak", "Weak", "Fair", "Good", "Strong"] as const;

const INDIAN_ID_MAX_LENGTH: Record<IndianId, number> = {
  aadhaar: 12,
  pan: 10,
  gstin: 15,
};

// Helpers
/**
 * Scores password strength from 0 (empty, common, or repeated) to 4 (strong)
 * based on length and character class diversity.
 */
export function passwordScore(password: string) {
  if (
    !password ||
    /^(password|qwerty|123456|admin)/i.test(password) ||
    /^(.)\1+$/.test(password)
  ) {
    return 0;
  }
  const characterClassCount = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(
    (pattern) => pattern.test(password),
  ).length;
  if (password.length < 8) return 1;
  if (password.length >= 16 || (password.length >= 12 && characterClassCount >= 3)) {
    return 4;
  }
  if (password.length >= 10) return 3;
  return 2;
}

// Component
/**
 * Multi-box one-time password input supporting keyboard navigation, paste distribution,
 * optional masking, and Latin/Devanagari digit normalization.
 */
const OTPInput: React.FC<OTPInputProps> = ({
  length: requestedLength = 6,
  value,
  defaultValue = "",
  onChange,
  mask = false,
  readOnly,
  textCase,
  digits,
  clearable,
  clearOnEscape,
  selectOnFocus,
  onComplete,
  autoComplete,
  alphanumeric = false,
  id: externalId,
  name,
  label,
  hint,
  helperText,
  error,
  required,
  disabled = false,
  fullWidth = true,
  layout,
  colSpan,
  wrapperClassName,
  classNames,
  styles,
  tokens,
  theme,
  themeConfig,
  styleConfig,
  fieldSize,
  unstyled = false,
}) => {
  // Hooks
  const generatedId = useId();
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  // State
  const [internal, setInternal] = useState(defaultValue);

  // Derived values
  // Clamp to a sane upper bound so malformed length props cannot render excessive inputs.
  const length = Math.min(128, Math.max(1, Math.floor(requestedLength) || 6));
  const id = externalId || `${name || "otp"}-${generatedId}`;
  const isControlled = value !== undefined;
  const current = String(isControlled ? value : internal).slice(0, length);
  const chars = Array.from({ length }, (_, index) => current[index] ?? "");

  // Event handlers
  function publishCode(code: string) {
    if (disabled || readOnly) return;
    if (!isControlled) setInternal(code);
    onChange?.(code);
    if (code.length === length) onComplete?.(code);
  }

  function cleanText(text: string): string {
    return processText(text, { textCase, digits: digits ?? "latin" });
  }

  function updateCharAt(index: number, char: string) {
    const nextChars = [...chars];
    nextChars[index] = char;
    publishCode(nextChars.join(""));
  }

  // Render
  return (
    <FormFieldWrapper
      id={`${id}-0`}
      label={label}
      hint={hint}
      error={error}
      helperText={helperText}
      required={required}
      disabled={disabled}
      fullWidth={fullWidth}
      colSpan={colSpan}
      layout={layout}
      wrapperClassName={wrapperClassName}
      classNames={classNames}
      styles={styles}
      tokens={tokens}
      theme={theme}
      themeConfig={themeConfig}
      styleConfig={styleConfig}
      fieldSize={fieldSize}
      unstyled={unstyled}
    >
      <div className={unstyled ? undefined : "sf-code"}>
        {chars.map((char, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            id={`${id}-${index}`}
            type={mask ? "password" : "text"}
            inputMode={alphanumeric ? "text" : "numeric"}
            maxLength={1}
            readOnly={readOnly}
            autoComplete={index === 0 ? autoComplete : "off"}
            onFocus={(e) => {
              if (selectOnFocus) e.currentTarget.select();
            }}
            disabled={disabled}
            aria-invalid={Boolean(error)}
            value={char}
            aria-label={`Digit ${index + 1}`}
            className={cn(
              !unstyled && "sf-input sf-control-box",
              classNames?.input,
            )}
            style={{
              width: 38,
              height: 40,
              textAlign: "center",
              padding: 0,
              ...styles?.input,
            }}
            onChange={(e) => {
              const raw = cleanText(e.target.value);
              // Allow both ASCII and Devanagari digits (०-९) before normalization.
              const allowedPattern = alphanumeric
                ? /^[a-zA-Z0-9०-९]$/
                : /^[0-9०-९]$/;
              if (!allowedPattern.test(raw) && raw !== "") return;
              updateCharAt(index, raw);
              if (raw && index < length - 1) {
                inputRefs.current[index + 1]?.focus();
              }
            }}
            onKeyDown={(e) => {
              if (clearOnEscape && e.key === "Escape") {
                publishCode("");
                inputRefs.current[0]?.focus();
              } else if (e.key === "Backspace" && !chars[index] && index > 0) {
                inputRefs.current[index - 1]?.focus();
              } else if (e.key === "ArrowLeft" && index > 0) {
                inputRefs.current[index - 1]?.focus();
              } else if (e.key === "ArrowRight" && index < length - 1) {
                inputRefs.current[index + 1]?.focus();
              }
            }}
            onPaste={(e) => {
              e.preventDefault();
              const disallowedPattern = alphanumeric
                ? /[^a-zA-Z0-9०-९]/g
                : /[^0-9०-९]/g;
              const pasted = cleanText(e.clipboardData.getData("text"))
                .replace(disallowedPattern, "")
                .slice(0, length);
              publishCode(pasted);
              const focusIndex = Math.min(pasted.length, length - 1);
              inputRefs.current[focusIndex]?.focus();
            }}
          />
        ))}
        {clearable && current && !disabled && !readOnly && (
          <button
            type="button"
            className={unstyled ? undefined : "sf-icon-btn"}
            aria-label="Clear code"
            onClick={() => {
              publishCode("");
              inputRefs.current[0]?.focus();
            }}
          >
            <ClearIcon />
          </button>
        )}
        {name && (
          <input
            type="hidden"
            name={name}
            value={current}
            disabled={disabled}
          />
        )}
      </div>
    </FormFieldWrapper>
  );
};

/** Masked specialization of `OTPInput` for PIN entry. */
const PINInput: React.FC<Omit<OTPInputProps, "mask">> = (props) => (
  <OTPInput {...props} mask />
);

/** Password input with a live `aria-live` strength meter powered by `passwordScore`. */
function StrengthPassword(props: ExtraProps) {
  // Hooks
  const { id, value, change } = useExtra(props, "");

  // Derived values
  const score = passwordScore(value);
  const strengthTheme = useControlTheme(props.unstyled, props.theme, props.themeConfig);

  // Render
  return (
    <div>
      <PasswordInput
        {...props}
        id={id}
        value={value}
        defaultValue={undefined}
        onChange={change}
      />
      <div {...strengthTheme} className={props.unstyled ? undefined : "sf-strength"} aria-live="polite">
        <meter aria-label="Password strength" min={0} max={4} value={score} />{" "}
        {value ? STRENGTH_LABELS[score] : ""}
      </div>
    </div>
  );
}

/** Shared input for Indian government identifiers (PAN, GSTIN, Aadhaar) with validation and masking. */
function IndianInput({ kind, ...props }: ExtraProps & { kind: IndianId }) {
  // Hooks
  const { value, change } = useExtra(props, "");

  // Derived values
  const isAadhaarKind = kind === "aadhaar";

  // Render
  return (
    <TextInput
      {...props}
      value={value}
      defaultValue={undefined}
      onChange={change}
      textCase="upper"
      noSpaces
      allowCharacters={isAadhaarKind ? "digits" : "alphanumeric"}
      digits="latin"
      maxLength={INDIAN_ID_MAX_LENGTH[kind]}
      isPII={isAadhaarKind || props.isPII}
      hideOnBlur
      error={props.error || idError(kind, value)}
    />
  );
}

/** Text input preconfigured and validated for Indian PAN numbers. */
const PANInput = (props: ExtraProps) => <IndianInput {...props} kind="pan" />;

/** Text input preconfigured and validated for Indian GSTIN numbers. */
const GSTINInput = (props: ExtraProps) => (
  <IndianInput {...props} kind="gstin" />
);

/** PII-masked numeric input preconfigured and validated for Indian Aadhaar numbers. */
const AadhaarInput = (props: ExtraProps) => (
  <IndianInput {...props} kind="aadhaar" />
);

// Export
export {
  OTPInput,
  PINInput,
  StrengthPassword,
  PANInput,
  GSTINInput,
  AadhaarInput,
};
