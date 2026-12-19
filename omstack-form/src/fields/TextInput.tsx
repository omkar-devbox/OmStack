"use client";

// External imports
import React, {
  forwardRef,
  useId,
  useRef,
  useState,
  useImperativeHandle,
  useEffect,
} from "react";

// Internal imports
import { BuiltinFlagSvg, PhoneIcon } from "../utils/icons";
import {
  cn,
  hasTextFeatures,
  splitTextProps,
  characters,
  processText,
} from "../utils/helpers";
import {
  ChevronDownIcon,
  ClearIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  SearchIcon,
} from "../utils/icons";
import { useOutsideDismiss, usePopupPosition, type PopupPlacement } from "../utils/popupPosition";
import {
  FormFieldWrapper,
  useExtra,
  type ExtraProps,
} from "./FieldWrapper";
import {
  type SharedProps,
  type TextInputProps,
  type TextareaProps,
} from "../types";

// Types
type Control = React.ComponentType<
  TextInputProps & {
    overlay?: React.ReactNode;
  } & React.RefAttributes<HTMLInputElement>
>;

export interface MaskedInputProps extends SharedProps {
  mask: string; // 9=digit, A=alpha, *=alphanumeric
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
}

export interface SearchInputProps extends SharedProps {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  debounceMs?: number;
  placeholder?: string;
}

// Helpers
/** Moves focus to the next enabled, editable, and visible form control after `input`. */
function nextField(input: HTMLInputElement) {
  const fields = Array.from(
    (input.form ?? document).querySelectorAll<HTMLElement>(
      "input:not([type=hidden]),textarea,select,[contenteditable=true]",
    ),
  ).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled,[readonly]") &&
      !el.closest("[hidden],[inert]"),
  );
  const index = fields.indexOf(input);
  if (index >= 0) fields[index + 1]?.focus();
}

/**
 * Applies a character mask (`9` = digit, `A` = letter, `*` = alphanumeric,
 * any other char = literal separator) to raw user input.
 */
export function applyMask(raw: string, mask: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9]/g, "");
  let output = "";
  let cleanIndex = 0;

  for (
    let maskIndex = 0;
    maskIndex < mask.length && cleanIndex < clean.length;
    maskIndex++
  ) {
    const token = mask[maskIndex];
    const char = clean[cleanIndex++];
    if (token === "9" || token === "A") {
      const pattern = token === "9" ? /\d/ : /[a-zA-Z]/;
      if (pattern.test(char)) {
        output += char;
      } else {
        // Re-test this mask slot against the next character in `clean`.
        maskIndex--;
      }
    } else if (token === "*") {
      output += char;
    } else {
      output += token;
      // Keep the current input character if it didn't already match the literal separator.
      if (char !== token) cleanIndex--;
    }
  }
  return output;
}

/** Shared controlled/uncontrolled value, character-length tracking, and clear handling for inputs/textareas. */
function useTextControl<T extends HTMLInputElement | HTMLTextAreaElement>(
  value: unknown,
  defaultValue: unknown,
  onChange?: (val: string, event: React.ChangeEvent<T>) => void,
  onClear?: () => void,
) {
  const localRef = useRef<T>(null);
  const [uncontrolledLen, setUncontrolledLen] = useState(() =>
    defaultValue != null ? String(defaultValue).length : 0,
  );
  const isControlled = value !== undefined;
  const currentLength = isControlled ? String(value ?? "").length : uncontrolledLen;
  let valueProps: Partial<{ value: string; defaultValue: string }> = {};
  if (isControlled) {
    valueProps = { value: (value ?? "") as string };
  } else if (defaultValue !== undefined) {
    valueProps = { defaultValue: defaultValue as string };
  }

  function handleChange(e: React.ChangeEvent<T>) {
    if (!isControlled) setUncontrolledLen(e.target.value.length);
    onChange?.(e.target.value, e);
  }

  function handleClear() {
    const el = localRef.current;
    if (el) {
      if (!isControlled) {
        el.value = "";
        setUncontrolledLen(0);
      }
      onChange?.("", {
        target: Object.assign(el, { value: "" }),
        currentTarget: el,
      } as React.ChangeEvent<T>);
      el.focus();
    }
    onClear?.();
  }

  return { localRef, currentLength, valueProps, handleChange, handleClear };
}

/** Resolves the effective HTML `type` attribute, accounting for password and PII masking toggles. */
function resolveEffectiveInputType(
  type: TextInputProps["type"],
  isPII: boolean,
  showPassword: boolean,
  piiMasked: boolean,
): TextInputProps["type"] {
  if (type === "password") {
    return showPassword ? "text" : "password";
  }
  if (isPII && piiMasked) {
    return "password";
  }
  return type;
}

/** Resolves the `aria-describedby` target id, prioritizing error messages over helper text. */
function resolveDescribedBy(
  id: string,
  error?: string,
  helperText?: React.ReactNode,
): string | undefined {
  if (error) return `${id}-error`;
  if (helperText) return `${id}-helper`;
  return undefined;
}

/** Factory producing named `BaseTextInput` specializations with preset props. */
function createInputVariant<P extends Partial<TextInputProps>>(
  displayName: string,
  preset: P,
) {
  return /* @__PURE__ */ Object.assign(
    /* @__PURE__ */ forwardRef<HTMLInputElement, Omit<TextInputProps, keyof P>>(
      (props, ref) => <BaseTextInput ref={ref} {...preset} {...props} />,
    ),
    { displayName },
  );
}

// Component
/**
 * Enhanced text control wrapper adding text transforms, IME-safe editing, masking,
 * async availability checks, suggestions/combobox, inline autocomplete, copy/paste actions,
 * and custom counters around a base input or textarea control.
 */
const SmartText = /* @__PURE__ */ React.forwardRef<
  HTMLInputElement,
  TextInputProps & { control: Control }
>(function SmartText({ control: Control, ...p }, ref) {
  // Hooks
  const native = splitTextProps(p);
  const input = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => input.current!);
  const uid = React.useId();
  const id = p.id || uid;
  const [local, setLocal] = useState(String(p.defaultValue ?? ""));
  const raw = String(p.value === undefined ? local : (p.value ?? ""));
  const [draft, setDraft] = useState<string>();
  const composing = useRef(false);
  const [focus, setFocus] = useState(false);
  const [editing, setEditing] = useState(false);
  const locked =
    p.skeleton || p.disabled || p.readOnly || (p.editable && !editing);
  const sensitive = !!(
    p.isPII ||
    p.type === "password" ||
    p.showLast != null ||
    p.maskChar
  );
  const [revealed, reveal] = useState(false);
  const [notice, notify] = useState("");
  const [history, remember] = useState<string[]>([]);
  const [remote, setRemote] = useState<string[]>([]);
  const [active, activate] = useState(-1);
  const [open, expand] = useState(false);
  const [pending, busy] = useState(false);
  const [failure, fail] = useState<string>();
  const [fetching, fetchBusy] = useState(false);
  const delay = p.debounceMs ?? 300;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef(p);
  latest.current = p;
  const query = raw.toLowerCase();
  const combo =
    !sensitive && !!(p.suggestions || p.loadSuggestions || p.historySize);
  const items =
    combo && open && !locked && draft === undefined
      ? Array.from(new Set([...(p.suggestions ?? []), ...remote, ...history]))
          .filter((s) => s !== raw && s.toLowerCase().includes(query))
          .slice(0, 50)
      : [];
  const ghost =
    p.inlineAutocomplete &&
    raw &&
    items.find((s) => s.toLowerCase().startsWith(query));
  const max = p.maxLength;
  function write(
    value: string,
    event?: React.ChangeEvent<HTMLInputElement>,
    commit = false,
  ) {
    const el = input.current!;
    let result =
      commit && !p.transliterate
        ? p.trimOnBlur
          ? value.trim()
          : value
        : processText(value, commit ? { ...p, parser: undefined } : p, commit);
    if (max != null && result.length > max) {
      let shortened = "";
      for (const char of characters(result)) {
        if (shortened.length + char.length > max) break;
        shortened += char;
      }
      result = shortened;
    }
    const cursor = el.selectionStart;
    if (value !== result) p.onValueTransform?.(result);
    if (
      el.value !== result &&
      (result !== raw || p.value === undefined || event)
    ) {
      el.value = result;
      if (event && cursor != null) {
        const pos = Math.max(0, cursor + result.length - value.length);
        el.setSelectionRange(pos, pos);
      }
    }
    if (p.value === undefined) setLocal(result);
    if (result !== raw || event) {
      p.onChange?.(
        result,
        event ??
          ({
            target: el,
            currentTarget: el,
          } as React.ChangeEvent<HTMLInputElement>),
      );
      p.onValueChange?.(result);
      clearTimeout(timer.current);
      if (p.onDebouncedChange)
        timer.current = setTimeout(
          () => latest.current.onDebouncedChange?.(result),
          delay,
        );
    }
    activate(-1);
    return result;
  }
  function commit() {
    if (locked || composing.current || !input.current) return;
    const value = write(focus ? input.current.value : raw, undefined, true);
    if (!sensitive && value && p.historySize)
      remember((old) =>
        [value, ...old.filter((s) => s !== value)].slice(0, p.historySize),
      );
    p.onValueCommit?.(value);
  }
  function clear() {
    if (locked) return;
    write("");
    p.onClear?.();
  }
  useImperativeHandle(p.actionRef, () => ({
    focus: () => input.current?.focus(),
    select: () => input.current?.select(),
    clear,
    commit,
    reset: () => {
      if (!locked) write(String(p.defaultValue ?? ""));
    },
  }));

  // Derived values
  function insert(text: string) {
    const el = input.current!;
    if (locked || !el) return;
    el.focus();
    let part = p.transformPaste?.(text) ?? text;
    if (p.singleLinePaste) part = part.replace(/[\r\n]+/g, " ");
    if (p.trimOnPaste) part = part.trim();
    const start = el.selectionStart ?? el.value.length;
    const tail = el.value.slice(el.selectionEnd ?? start);
    const result = write(el.value.slice(0, start) + part + tail);
    if (el.selectionStart != null)
      el.setSelectionRange(
        Math.max(0, result.length - tail.length),
        Math.max(0, result.length - tail.length),
      );
  }
  function choose(item: string) {
    write(item);
    expand(false);
    input.current?.focus();
  }
  const count =
    p.counter || p.formatCounter || p.warningAt != null || p.showMinimum
      ? characters(raw).length
      : raw.length;
  const remaining = max == null ? undefined : max - raw.length;
  const errors = [p.error, ...(p.errors ?? []), failure]
    .filter(Boolean)
    .join(" · ");
  const status = errors ? "error" : pending ? "validating" : p.validationStatus;
  const error = errors || (status === "error" ? "Invalid value" : undefined);
  const message =
    status === "success"
      ? p.successMessage
      : status === "warning"
        ? p.warningMessage
        : undefined;
  const loading = p.loading || pending || fetching || status === "validating";
  const masked = sensitive && !revealed;
  const units =
    masked && (p.showLast != null || p.maskChar) ? characters(raw) : [];
  const visible = Math.min(units.length, Math.max(0, p.showLast ?? 0));
  const mask =
    (p.maskChar || "•").repeat(units.length - visible) +
    units.slice(units.length - visible).join("");
  const customCount =
    p.counter || p.formatCounter || p.warningAt != null || p.showMinimum;

  let counterText: React.ReactNode;
  if (p.formatCounter) {
    counterText = p.formatCounter(count, max);
  } else if (p.counter === "words") {
    const wordCount = raw.trim() ? raw.trim().split(/\s+/).length : 0;
    counterText = `${wordCount} words`;
  } else if (p.counter === "remaining" && remaining != null) {
    counterText = `${remaining} remaining`;
  } else {
    counterText = count + (max == null ? "" : "/" + max);
  }

  const footer = (
    <>
      {message ?? p.helperText}
      {customCount && (
        <span
          className="sf-text-count"
          data-warn={remaining != null && remaining <= (p.warningAt ?? -1)}
        >
          {p.counter === "circular" && max != null && (
            <span
              className="sf-meter"
              style={{
                background:
                  "conic-gradient(currentColor " +
                  Math.min(100, (raw.length * 100) / (max || 1)) +
                  "%, #8883 0)",
              }}
            />
          )}
          {counterText}
          {p.showMinimum && p.minLength != null && " · min " + p.minLength}
        </span>
      )}
      <span role="status">{notice}</span>
    </>
  );
  const button = (title: string, text: string, action: () => void) => (
    <button
      type="button"
      className={p.unstyled ? undefined : "sf-icon-btn"}
      aria-label={title}
      title={title}
      disabled={p.disabled}
      // Prevent focus loss so clicking action buttons doesn't trigger premature blur/commit.
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
    >
      {text}
    </button>
  );
  const end = (
    <>
      {loading ? (
        <span role="status" aria-label="Loading" className="sf-text-spinner">
          ◌
        </span>
      ) : (
        status && (
          <span aria-label={status} title={p.errorTooltip ? error : undefined}>
            {status === "success" ? "✓" : "!"}
          </span>
        )
      )}
      {p.copyable &&
        !masked &&
        button("Copy", "⧉", async () => {
          try {
            await navigator.clipboard.writeText(raw);
            notify("Copied");
          } catch {
            notify("Copy failed");
          }
        })}
      {p.pasteable &&
        !locked &&
        button("Paste", "Paste", async () => {
          try {
            const text = await navigator.clipboard.readText();
            if (
              input.current &&
              !input.current.readOnly &&
              !input.current.disabled
            )
              insert(text);
          } catch {
            notify("Paste failed");
          }
        })}
      {sensitive &&
        (p.type !== "password" || p.showPasswordToggle !== false) &&
        button(
          masked ? "Show sensitive value" : "Hide sensitive value",
          masked ? "Show" : "Hide",
          () => reveal(!revealed),
        )}
      {p.editable &&
        !p.readOnly &&
        button(editing ? "Done" : "Edit", editing ? "✓" : "Edit", () => {
          if (editing) input.current?.blur();
          else {
            setEditing(true);
            input.current?.focus();
          }
        })}
      {p.actions}
      {p.suffixIcon ?? p.endIcon ?? p.suffix}
    </>
  );

  // Effects
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => notify(""), 1800);
    return () => clearTimeout(timeout);
  }, [notice]);
  useEffect(() => {
    if (!revealed || !p.revealMs) return;
    const timeout = setTimeout(() => reveal(false), p.revealMs);
    return () => clearTimeout(timeout);
  }, [revealed, p.revealMs]);
  useEffect(() => {
    const form = input.current?.form;
    function reset() {
      setLocal(String(latest.current.defaultValue ?? ""));
      setDraft(undefined);
      reveal(false);
      clearTimeout(timer.current);
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);
  useEffect(() => {
    fail(undefined);
    busy(false);
    if (!p.checkAvailability || !raw || p.disabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    busy(true);
    const timeout = setTimeout(async () => {
      try {
        const message = await latest.current.checkAvailability!(raw, signal);
        if (!signal.aborted) fail(message);
      } catch {
        if (!signal.aborted) fail("Unable to verify value");
      } finally {
        if (!signal.aborted) busy(false);
      }
    }, delay);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [raw, !!p.checkAvailability, delay, p.disabled]);
  useEffect(() => {
    setRemote([]);
    fetchBusy(false);
    if (!open || sensitive || !p.loadSuggestions) return;
    const controller = new AbortController();
    const { signal } = controller;
    fetchBusy(true);
    const timeout = setTimeout(async () => {
      try {
        const items = await latest.current.loadSuggestions!(raw, signal);
        if (!signal.aborted) setRemote(items);
      } catch {
        if (!signal.aborted) notify("Suggestions unavailable");
      } finally {
        if (!signal.aborted) fetchBusy(false);
      }
    }, delay);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [raw, open, sensitive, !!p.loadSuggestions, delay]);
  useEffect(() => {
    if (!p.keyboardShortcut || p.disabled) return;
    const keys = p.keyboardShortcut.toLowerCase().split("+");
    function shortcut(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() === keys[keys.length - 1] &&
        e.ctrlKey === keys.includes("ctrl") &&
        e.altKey === keys.includes("alt") &&
        e.shiftKey === keys.includes("shift") &&
        e.metaKey === keys.includes("meta")
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [p.keyboardShortcut, p.disabled]);
  useEffect(() => {
    if (active >= 0)
      document
        .getElementById(id + "-opt-" + active)
        ?.scrollIntoView?.({ block: "nearest" });
  }, [id, active]);

  // Render
  return (
    <Control
      {...native}
      id={id}
      ref={input}
      name={p.formatter ? undefined : p.name}
      label={
        p.label && p.showOptional && !p.required ? (
          <>{p.label} (optional)</>
        ) : (
          p.label
        )
      }
      hint={p.tooltip ?? p.hint}
      title={p.errorTooltip && error ? error : (p.tooltip ?? p.title)}
      wrapperClassName={cn(
        p.wrapperClassName,
        !p.unstyled && "sf-smart",
        !p.unstyled && p.variant && "sf-" + p.variant,
        !p.unstyled && status && "sf-state-" + status,
        !p.unstyled && p.floatingLabel && "sf-floating",
        !p.unstyled &&
          Boolean(focus || raw || p.prefix || p.startIcon || p.prefixIcon) &&
          "sf-raised",
        !p.unstyled && p.skeleton && "sf-skeleton",
        !p.unstyled && p.focusEffect && "sf-focus-" + p.focusEffect,
      )}
      styles={{
        ...p.styles,
        control: {
          position: "relative",
          borderRadius: p.radius === "full" ? 999 : p.radius,
          ...p.styles?.control,
        },
      }}
      style={{
        ...p.styles?.input,
        ...p.style,
        ...(mask && !focus ? { color: "transparent" } : {}),
      }}
      dir={p.direction ?? p.dir}
      lang={p.lang ?? p.locale}
      placeholder={
        p.floatingLabel && !focus && !raw && !p.unstyled ? "" : p.placeholder
      }
      type={masked ? "password" : sensitive ? "text" : p.type}
      isPII={false}
      showPasswordToggle={false}
      spellCheck={sensitive ? false : p.spellCheck}
      defaultValue={undefined}
      value={
        draft ?? (!focus && p.formatter && !sensitive ? p.formatter(raw) : raw)
      }
      disabled={p.disabled || p.skeleton}
      readOnly={locked}
      error={error}
      showCount={!customCount && p.showCount}
      helperText={
        message ||
        p.helperText ||
        notice ||
        customCount ||
        p.copyable ||
        p.pasteable ||
        p.loadSuggestions
          ? footer
          : undefined
      }
      suffixIcon={end}
      aria-busy={loading || undefined}
      role={combo ? "combobox" : p.role}
      aria-expanded={combo ? !!items.length : undefined}
      aria-controls={items.length ? id + "-list" : undefined}
      aria-activedescendant={items[active] ? id + "-opt-" + active : undefined}
      aria-autocomplete={combo ? "list" : undefined}
      onFocus={(e) => {
        setFocus(true);
        expand(true);
        if (p.selectOnFocus) e.currentTarget.select();
        p.onFocus?.(e);
      }}
      onBlur={(e) => {
        commit();
        setFocus(false);
        expand(false);
        setEditing(false);
        if (p.hideOnBlur) reveal(false);
        p.onBlur?.(e);
      }}
      onCompositionStart={(e) => {
        composing.current = true;
        p.onCompositionStart?.(e);
      }}
      onCompositionEnd={(e) => {
        composing.current = false;
        setDraft(undefined);
        write(e.currentTarget.value);
        p.onCompositionEnd?.(e);
      }}
      onChange={(value, event) => {
        // Defer transforms until IME composition ends so intermediate keystrokes stay intact.
        if (composing.current) {
          setDraft(value);
          return;
        }
        const result = write(value, event);
        expand(true);
        if (p.autoFocusNext && max && result.length === max && raw.length < max)
          nextField(input.current!);
      }}
      onPaste={(e) => {
        p.onPaste?.(e);
        if (
          !locked &&
          !e.defaultPrevented &&
          (p.singleLinePaste || p.trimOnPaste || p.transformPaste)
        ) {
          e.preventDefault();
          insert(e.clipboardData.getData("text/plain"));
        }
      }}
      onKeyDown={(e) => {
        p.onKeyDown?.(e);
        if (
          e.defaultPrevented ||
          composing.current ||
          e.nativeEvent.isComposing
        )
          return;
        if (items.length && ["ArrowDown", "ArrowUp"].includes(e.key)) {
          e.preventDefault();
          activate(
            e.key === "ArrowDown"
              ? (active + 1) % items.length
              : active <= 0
                ? items.length - 1
                : active - 1,
          );
        } else if (
          e.key === "ArrowRight" &&
          ghost &&
          e.currentTarget.selectionStart === raw.length
        ) {
          e.preventDefault();
          choose(ghost);
        } else if (e.key === "Escape") {
          p.onEscape?.(e);
          if (e.defaultPrevented) return;
          if (items.length) expand(false);
          else if (p.clearOnEscape) {
            e.preventDefault();
            clear();
          }
        } else if (e.key === "Enter") {
          if (items[active]) {
            e.preventDefault();
            choose(items[active]);
            return;
          }
          p.onPressEnter?.(e);
          if (e.defaultPrevented) return;
          if (
            e.currentTarget.tagName === "TEXTAREA" &&
            (e.shiftKey || (!p.focusNextOnEnter && !p.blurOnEnter))
          )
            return;
          if (p.focusNextOnEnter || p.blurOnEnter || editing) {
            e.preventDefault();
            if (p.focusNextOnEnter) nextField(e.currentTarget);
            else e.currentTarget.blur();
          } else commit();
        }
      }}
      overlay={
        <>
          {p.formatter && p.name && (
            // When a display formatter is active, submit the raw unformatted value via a hidden input.
            <input
              type="hidden"
              name={p.name}
              form={p.form}
              disabled={p.disabled || p.skeleton}
              value={raw}
            />
          )}
          {ghost && (
            <span aria-hidden="true" className="sf-ghost">
              <span style={{ visibility: "hidden" }}>{raw}</span>
              {ghost.slice(raw.length)}
            </span>
          )}
          {mask && !focus && (
            <span aria-hidden="true" className="sf-mask">
              {mask}
            </span>
          )}
          {!!items.length && (
            <div role="listbox" id={id + "-list"} className="sf-suggestions">
              {items.map((item, index) => {
                const matchIndex = item.toLowerCase().indexOf(query);
                let content: React.ReactNode = item;
                if (p.renderSuggestion) {
                  content = p.renderSuggestion(item, raw);
                } else if (p.highlightMatches && query) {
                  content = (
                    <>
                      {item.slice(0, matchIndex)}
                      <mark>{item.slice(matchIndex, matchIndex + query.length)}</mark>
                      {item.slice(matchIndex + query.length)}
                    </>
                  );
                }
                return (
                  <div
                    key={item}
                    role="option"
                    id={id + "-opt-" + index}
                    aria-selected={active === index}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(item)}
                  >
                    {content}
                  </div>
                );
              })}
            </div>
          )}
        </>
      }
    />
  );
});

/** Core un-enhanced input component wrapped in `FormFieldWrapper` with clear, password, and PII toggles. */
const RawInput = /* @__PURE__ */ forwardRef<
  HTMLInputElement,
  TextInputProps & { overlay?: React.ReactNode }
>((props, ref) => {
  // Props
  const {
    type = "text",
    name,
    id: externalId,
    label,
    hint,
    helperText,
    error,
    required,
    disabled,
    readOnly,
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
    isPII = false,
    value,
    defaultValue,
    onChange,
    prefix,
    suffix,
    prefixIcon,
    suffixIcon,
    startIcon,
    endIcon,
    prefixClassName,
    suffixClassName,
    clearable: rawClearable = false,
    isClearable,
    onClear,
    showPasswordToggle = true,
    showCount = false,
    maxLength,
    spellCheck,
    overlay,
    ...inputRest
  } = props;

  // Hooks
  const generatedId = useId();
  const id = externalId || `${name || type}-${generatedId}`;
  const { localRef, currentLength, valueProps, handleChange, handleClear } =
    useTextControl<HTMLInputElement>(value, defaultValue, onChange, onClear);
  useImperativeHandle(ref, () => localRef.current as HTMLInputElement);

  // State
  const [showPassword, setShowPassword] = useState(false);
  const [piiMasked, setPiiMasked] = useState(isPII);

  // Derived values
  const isPassword = type === "password";
  const effectiveType = resolveEffectiveInputType(
    type,
    isPII,
    showPassword,
    piiMasked,
  );
  const startNode = prefixIcon ?? startIcon ?? prefix;
  const endNode = suffixIcon ?? endIcon ?? suffix;
  const clearable = isClearable ?? rawClearable;
  const showClear = clearable && !disabled && !readOnly && currentLength > 0;
  const showPwdBtn = isPassword && showPasswordToggle && !disabled;
  const showPiiBtn = !isPassword && isPII && !disabled;
  const describedBy = resolveDescribedBy(id, error, helperText);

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
      charCount={
        showCount ? { current: currentLength, max: maxLength } : undefined
      }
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
        style={styles?.control}
        className={cn(
          !unstyled && "sf-control sf-control-box",
          !unstyled && error && "sf-control-box--error",
          !unstyled && disabled && "sf-control-box--disabled",
          !unstyled && readOnly && "sf-control-box--readonly",
          classNames?.control,
        )}
      >
        {startNode && (
          <span
            style={styles?.prefix}
            className={cn(
              !unstyled && "sf-affix sf-affix--prefix",
              prefixClassName,
              classNames?.prefix,
            )}
          >
            {startNode}
          </span>
        )}

        <input
          ref={localRef}
          id={id}
          name={name}
          type={effectiveType}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          maxLength={maxLength}
          spellCheck={spellCheck ?? (isPII ? false : undefined)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          style={styles?.input}
          className={cn(!unstyled && "sf-input", className, classNames?.input)}
          onChange={handleChange}
          {...valueProps}
          {...inputRest}
        />

        {overlay}
        {showClear && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            aria-label="Clear input"
            className={!unstyled ? "sf-icon-btn" : undefined}
          >
            <ClearIcon />
          </button>
        )}

        {showPwdBtn && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className={!unstyled ? "sf-icon-btn" : undefined}
          >
            {showPassword ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}

        {showPiiBtn && (
          <button
            type="button"
            onClick={() => setPiiMasked((prev) => !prev)}
            aria-label={
              piiMasked ? "Show sensitive value" : "Hide sensitive value"
            }
            className={!unstyled ? "sf-icon-btn" : undefined}
          >
            {piiMasked ? <EyeIcon /> : <EyeOffIcon />}
          </button>
        )}

        {disabled && !endNode && (
          <span
            className={!unstyled ? "sf-affix sf-affix--suffix" : undefined}
            aria-hidden="true"
          >
            <LockIcon />
          </span>
        )}

        {endNode && (
          <span
            style={styles?.suffix}
            className={cn(
              !unstyled && "sf-affix sf-affix--suffix",
              suffixClassName,
              classNames?.suffix,
            )}
          >
            {endNode}
          </span>
        )}
      </div>
    </FormFieldWrapper>
  );
});

/** Entry point that selects `SmartText` only when advanced text features are requested. */
const BaseTextInput = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLInputElement, TextInputProps>((props, ref) =>
    hasTextFeatures(props) ? (
      <SmartText {...props} ref={ref} control={RawInput} />
    ) : (
      <RawInput {...props} ref={ref} />
    ),
  ),
  { displayName: "BaseTextInput" },
);

/** Standard single-line text input (`type="text"`). */
const TextInput = /* @__PURE__ */ createInputVariant("TextInput", { type: "text" });
/** Email address input (`type="email"`). */
const EmailInput = /* @__PURE__ */ createInputVariant("EmailInput", { type: "email" });
/** Password input with visibility toggle (`type="password"`). */
const PasswordInput = /* @__PURE__ */ createInputVariant("PasswordInput", { type: "password" });
/** Telephone input (`type="tel"`). */
const PhoneInput = /* @__PURE__ */ createInputVariant("PhoneInput", { type: "tel" });
/** URL input (`type="url"`). */
const URLInput = /* @__PURE__ */ createInputVariant("URLInput", { type: "url" });
/** Read-only text field variant (`readOnly={true}`). */
const ReadonlyField = /* @__PURE__ */ createInputVariant("ReadonlyField", { readOnly: true });

/** Core multi-line textarea component wrapped in `FormFieldWrapper`. */
const RawTextarea = /* @__PURE__ */ forwardRef<HTMLTextAreaElement, TextareaProps>(
  (props, ref) => {
  // Hooks
  const {
      name,
      id: externalId,
      label,
      hint,
      helperText,
      error,
      required,
      disabled,
      readOnly,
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
      value,
      defaultValue,
      onChange,
      showCount = false,
      clearable: rawClearable = false,
      isClearable,
      onClear,
      maxLength,
      rows = 3,
      isPII: _isPII,
      prefixIcon: _prefixIcon,
      suffixIcon,
      overlay,
      type: _type,
      prefix: _prefix,
      suffix: _suffix,
      startIcon: _startIcon,
      endIcon: _endIcon,
      prefixClassName: _prefixClassName,
      suffixClassName: _suffixClassName,
      showPasswordToggle: _showPasswordToggle,
      ...rest
    } = props as any;
  const generatedId = useId();
  const id = externalId || `${name || "textarea"}-${generatedId}`;
  const { localRef, currentLength, valueProps, handleChange, handleClear } =
    useTextControl<HTMLTextAreaElement>(value, defaultValue, onChange, onClear);
  useImperativeHandle(ref, () => localRef.current as HTMLTextAreaElement);
  const clearable = isClearable ?? rawClearable;
  const showClear = clearable && !disabled && !readOnly && currentLength > 0;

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
        charCount={
          showCount ? { current: currentLength, max: maxLength } : undefined
        }
        wrapperClassName={wrapperClassName}
        classNames={classNames}
        styles={styles}
        styleConfig={styleConfig}
        tokens={tokens}
        theme={theme}
        themeConfig={themeConfig}
        unstyled={unstyled}
      >
        <div style={{ position: "relative", width: "100%" }}>
          <textarea
            ref={localRef}
            id={id}
            name={name}
            rows={rows}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            maxLength={maxLength}
            aria-invalid={error ? true : undefined}
            aria-describedby={resolveDescribedBy(id, error, helperText)}
            style={{
              borderRadius: styles?.control?.borderRadius,
              ...styles?.input,
              ...(showClear ? { paddingRight: "2rem" } : undefined),
            }}
            className={cn(
              !unstyled && "sf-textarea",
              !unstyled && error && "sf-textarea--error",
              className,
              classNames?.input,
            )}
            onChange={handleChange}
            {...valueProps}
            {...rest}
          />
          {overlay}
          {overlay && <div className="sf-area-actions">{suffixIcon}</div>}
          {showClear && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClear}
              aria-label="Clear textarea"
              className={!unstyled ? "sf-icon-btn" : undefined}
              style={{ position: "absolute", top: 8, right: 8 }}
            >
              <ClearIcon />
            </button>
          )}
        </div>
      </FormFieldWrapper>
    );
},
);

// The adapter keeps the public ref and native events typed as HTMLTextAreaElement.
const SmartArea = SmartText as unknown as React.ComponentType<
  TextareaProps &
    React.RefAttributes<HTMLTextAreaElement> & { control: typeof RawTextarea }
>;

/** Multi-line textarea supporting optional `SmartText` features when configured. */
const Textarea = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLTextAreaElement, TextareaProps>((props, ref) =>
    hasTextFeatures(props as Parameters<typeof hasTextFeatures>[0]) ? (
      <SmartArea {...props} control={RawTextarea} ref={ref} />
    ) : (
      <RawTextarea {...props} ref={ref} />
    ),
  ),
  { displayName: "Textarea" },
);

/** Text input that formats user input according to a pattern mask (`9`, `A`, `*`, literals). */
const MaskedInput: React.FC<MaskedInputProps> = ({
  mask,
  value,
  defaultValue,
  onChange,
  ...rest
}) => {
  // State
  const [internal, setInternal] = useState(() =>
    defaultValue ? applyMask(defaultValue, mask) : "",
  );

  // Derived values
  const isControlled = value !== undefined;
  const display = isControlled ? value : internal;

  // Render
  return (
    <BaseTextInput
      {...rest}
      type="text"
      value={display}
      onChange={(raw) => {
        const masked = applyMask(raw, mask);
        if (!isControlled) setInternal(masked);
        onChange?.(masked);
      }}
    />
  );
};

/** Search input with a search icon, default clear button, and debounced `onSearch` callback. */
const SearchInput: React.FC<SearchInputProps> = ({
  value,
  defaultValue,
  onChange,
  onSearch,
  debounceMs = 300,
  placeholder = "Search...",
  ...rest
}) => {
  // State
  const [internal, setInternal] = useState(defaultValue ?? "");

  // Derived values
  const isControlled = value !== undefined;
  const current = isControlled ? value : internal;

  // Effects
  useEffect(() => {
    if (!onSearch) return;
    const t = setTimeout(() => onSearch(current), debounceMs);
    return () => clearTimeout(t);
  }, [current, debounceMs, onSearch]);

  // Render
  return (
    <BaseTextInput
      {...rest}
      type="text"
      placeholder={placeholder}
      prefixIcon={<SearchIcon />}
      clearable={rest.clearable ?? true}
      debounceMs={debounceMs}
      value={current}
      onChange={(val) => {
        if (!isControlled) setInternal(val);
        onChange?.(val);
      }}
    />
  );
};

/** Address input preconfigured with street-address autocomplete, match highlighting, and clearing. */
function AddressAutocomplete({
  suggestions,
  loadSuggestions,
  debounceMs,
  ...props
}: ExtraProps & {
  suggestions?: string[];
  loadSuggestions?: (query: string, signal: AbortSignal) => Promise<string[]>;
  debounceMs?: number;
}) {
  // Render
  return (
    <TextInput
      {...props}
      suggestions={suggestions ?? []}
      loadSuggestions={loadSuggestions}
      debounceMs={debounceMs}
      autoComplete="street-address"
      highlightMatches
      clearable
    />
  );
}

export interface CountryPhoneOption {
  /** Dialing code, e.g. `"+91"`, `"+1"`, `"+44"`. */
  dialCode: string;
  /** Optional ISO country code, e.g. `"IN"`, `"US"`, `"GB"`. */
  code?: string;
  /** Optional country name displayed in the dropdown list. */
  name?: string;
  /** Optional flag emoji (e.g. `"🇮🇳"`) or custom React node. */
  flag?: React.ReactNode;
  /** Optional flag image URL (local import or CDN URL). */
  flagUrl?: string;
  /** Optional alt text for the flag image. */
  flagAlt?: string;
}

export interface CountryPhoneProps extends ExtraProps {
  /** Backward-compatible list of dial codes (e.g. `["+91", "+1"]`). */
  dialCodes?: string[];
  /** Rich customizable country list with optional flag image URL, emoji, name, and ISO code. */
  countries?: CountryPhoneOption[];
  /** Optional custom renderer for the country flag in trigger & dropdown. */
  renderFlag?: (country: CountryPhoneOption) => React.ReactNode;
  /** Show or hide the country flag. Defaults to `true`. */
  showFlag?: boolean;
  /** Show or hide the dialing code in the trigger. Defaults to `true`. */
  showDialCode?: boolean;
  /** Show or hide the phone icon inside the number input. Defaults to `true`. */
  showPhoneIcon?: boolean;
  /** Show or hide the clear button when a phone number is entered. Defaults to `true`. */
  clearable?: boolean;
  /** Enable a search input inside the country dropdown. Defaults to `false`. */
  searchable?: boolean;
  /** Dropdown UP/DOWN placement strategy. Defaults to `"auto"`. */
  placement?: PopupPlacement;
  /** Optional custom dropdown chevron icon. */
  dropdownIcon?: React.ReactNode;
  /** Optional custom phone icon. */
  phoneIcon?: React.ReactNode;
  /** Maximum total digits including dialing code length. Defaults to `16`. */
  maxDigits?: number;
}

const DEFAULT_COUNTRIES: CountryPhoneOption[] = [
  { dialCode: "+91", code: "IN", name: "India" },
  { dialCode: "+1", code: "US", name: "United States" },
  { dialCode: "+44", code: "GB", name: "United Kingdom" },
  { dialCode: "+971", code: "AE", name: "United Arab Emirates" },
  { dialCode: "+61", code: "AU", name: "Australia" },
  { dialCode: "+81", code: "JP", name: "Japan" },
  { dialCode: "+49", code: "DE", name: "Germany" },
  { dialCode: "+33", code: "FR", name: "France" },
  { dialCode: "+65", code: "SG", name: "Singapore" },
  { dialCode: "+977", code: "NP", name: "Nepal" },
];

const DEFAULT_COUNTRIES_BY_DIAL = new Map(
  DEFAULT_COUNTRIES.map((country) => [country.dialCode, country]),
);

const DEFAULT_DIAL_CODES = DEFAULT_COUNTRIES.map((country) => country.dialCode);

/**
 * Unified country phone input pairing a flag + dialing code dropdown with a
 * digits-only local number field inside a single seamless control box.
 *
 * Fully customizable with `countries` (including `flagUrl` images or custom `flag` nodes),
 * `renderFlag`, `showFlag`, `showDialCode`, `showPhoneIcon`, `clearable`, `searchable`,
 * and backward-compatible `dialCodes`.
 */
function CountryPhone({
  dialCodes = DEFAULT_DIAL_CODES,
  countries,
  renderFlag,
  showFlag = true,
  showDialCode = true,
  showPhoneIcon = true,
  clearable = true,
  searchable = false,
  placement = "auto",
  dropdownIcon,
  phoneIcon,
  maxDigits = 16,
  ...props
}: CountryPhoneProps) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, "");
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const listboxId = `${id}-countries`;

  // Normalize country list from either `countries` or legacy `dialCodes`
  const countryList: CountryPhoneOption[] = countries?.length
    ? countries
    : dialCodes.map(
        (dialCode) =>
          DEFAULT_COUNTRIES_BY_DIAL.get(dialCode) ?? { dialCode },
      );

  // State
  const [preferredCode, setPreferredCode] = useState(
    countryList[0]?.dialCode || "+91",
  );
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Derived values
  const sortedByLength = [...countryList].sort(
    (a, b) => b.dialCode.length - a.dialCode.length,
  );
  const activeCountry =
    sortedByLength.find((country) => value.startsWith(country.dialCode)) ??
    countryList.find((country) => country.dialCode === preferredCode) ??
    countryList[0] ?? { dialCode: "+91", code: "IN", name: "India" };
  const activeCode = activeCountry.dialCode;
  const localNumber = value.startsWith(activeCode)
    ? value.slice(activeCode.length)
    : value;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredCountries = normalizedQuery
    ? countryList.filter(
        (country) =>
          country.dialCode.toLowerCase().includes(normalizedQuery) ||
          country.name?.toLowerCase().includes(normalizedQuery) ||
          country.code?.toLowerCase().includes(normalizedQuery),
      )
    : countryList;
  const popupPos = usePopupPosition({
    isOpen: isOpen && !locked,
    anchorRef: containerRef,
    popupRef: dropdownRef,
    placement,
    preferredHeight: 260,
    preferredWidth: 240,
    minHeight: 140,
    offset: 4,
    viewportPadding: 8,
  });

  useOutsideDismiss(isOpen, containerRef, () => {
    setIsOpen(false);
    setSearchQuery("");
  });

  const renderCountryFlag = (country: CountryPhoneOption) => {
    if (!showFlag) return null;
    if (renderFlag) {
      return <span className="sf-phone-flag">{renderFlag(country)}</span>;
    }
    if (country.flagUrl) {
      return (
        <span className="sf-phone-flag">
          <img
            src={country.flagUrl}
            alt={country.flagAlt ?? country.name ?? country.code ?? country.dialCode}
          />
        </span>
      );
    }
    if (country.flag) {
      return <span className="sf-phone-flag">{country.flag}</span>;
    }
    return (
      <span className="sf-phone-flag">
        <BuiltinFlagSvg code={country.code} />
      </span>
    );
  };

  const handleSelectCountry = (country: CountryPhoneOption) => {
    setPreferredCode(country.dialCode);
    setIsOpen(false);
    setSearchQuery("");
    if (localNumber) {
      change(country.dialCode + localNumber);
    }
  };

  // Render
  return (
    <FormFieldWrapper
      id={id}
      label={props.label}
      hint={props.hint}
      error={props.error}
      helperText={props.helperText}
      required={props.required}
      disabled={props.disabled}
      fullWidth={props.fullWidth}
      fieldSize={props.fieldSize}
      colSpan={props.colSpan}
      layout={props.layout}
      wrapperClassName={props.wrapperClassName}
      classNames={props.classNames}
      styles={props.styles}
      styleConfig={props.styleConfig}
      tokens={props.tokens}
      theme={props.theme}
      themeConfig={props.themeConfig}
      unstyled={props.unstyled}
    >
      <div
        ref={containerRef}
        className={cn(
          !props.unstyled && "sf-phone",
          !props.unstyled && props.error && "sf-phone--error",
          !props.unstyled && locked && "sf-phone--disabled",
          props.className,
        )}
        style={props.styles?.control}
      >
        <button
          type="button"
          aria-label="Country calling code"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          disabled={locked}
          className={!props.unstyled ? "sf-phone-trigger" : undefined}
          onClick={() => {
            if (!locked) setIsOpen((open) => !open);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setIsOpen(false);
              setSearchQuery("");
            } else if (
              !isOpen &&
              (e.key === "ArrowDown" || e.key === "ArrowUp")
            ) {
              e.preventDefault();
              setIsOpen(true);
            }
          }}
        >
          {renderCountryFlag(activeCountry)}
          {showDialCode && (
            <span className={!props.unstyled ? "sf-phone-dial" : undefined}>
              {activeCode}
            </span>
          )}
          <span
            className={cn(
              !props.unstyled && "sf-phone-chevron",
              !props.unstyled && isOpen && "sf-phone-chevron--open",
            )}
            aria-hidden="true"
          >
            {dropdownIcon ?? <ChevronDownIcon size={14} />}
          </span>
        </button>

        <div className={!props.unstyled ? "sf-phone-input-wrap" : undefined}>
          {showPhoneIcon && (
            <span
              className={!props.unstyled ? "sf-phone-icon" : undefined}
              aria-hidden="true"
            >
              {phoneIcon ?? <PhoneIcon />}
            </span>
          )}

          <input
            type="tel"
            id={id}
            value={localNumber}
            placeholder={props.placeholder ?? "Enter phone number"}
            disabled={locked}
            aria-invalid={props.error ? true : undefined}
            className={cn(!props.unstyled && "sf-phone-input", props.classNames?.input)}
            style={props.styles?.input}
            onChange={(e) => {
              const digitsOnly = e.target.value
                .replace(/\D/g, "")
                .slice(0, Math.max(0, maxDigits - activeCode.length));
              change(digitsOnly ? activeCode + digitsOnly : "");
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape" && isOpen) {
                setIsOpen(false);
                setSearchQuery("");
              }
            }}
          />

          {clearable && localNumber && !locked && (
            <button
              type="button"
              aria-label="Clear phone number"
              className={!props.unstyled ? "sf-phone-clear" : undefined}
              onClick={() => change("")}
            >
              <ClearIcon size={10} />
            </button>
          )}
        </div>

        {isOpen && !locked && (
          <div
            ref={dropdownRef}
            id={listboxId}
            role="listbox"
            aria-label="Select country code"
            data-sf-placement={popupPos.placement}
            className={cn(
              !props.unstyled && "sf-phone-dropdown",
              !props.unstyled && popupPos.placement === "top" && "sf-menu--top",
            )}
            style={{
              maxHeight: popupPos.maxHeight,
              ...(popupPos.placement === "top"
                ? { bottom: "calc(100% + 4px)", top: "auto" }
                : undefined),
              ...(popupPos.offsetX !== 0 ? { left: popupPos.offsetX } : undefined),
            }}
          >
            {searchable && (
              <input
                type="text"
                className={!props.unstyled ? "sf-phone-search" : undefined}
                placeholder="Search country..."
                value={searchQuery}
                aria-label="Search country"
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsOpen(false);
                    setSearchQuery("");
                  }
                }}
              />
            )}

            {filteredCountries.length === 0 ? (
              <div
                style={{
                  padding: "8px 10px",
                  fontSize: "0.85em",
                  color: "var(--sf-muted)",
                }}
              >
                No countries found
              </div>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.dialCode === activeCode;
                return (
                  <button
                    key={`${country.code ?? ""}-${country.dialCode}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={cn(
                      !props.unstyled && "sf-phone-option",
                      !props.unstyled &&
                        isSelected &&
                        "sf-phone-option--selected",
                    )}
                    onClick={() => handleSelectCountry(country)}
                  >
                    {renderCountryFlag(country)}
                    {country.name && (
                      <span
                        className={
                          !props.unstyled ? "sf-phone-option-name" : undefined
                        }
                      >
                        {country.name}
                      </span>
                    )}
                    <span
                      className={
                        !props.unstyled ? "sf-phone-option-dial" : undefined
                      }
                    >
                      {country.dialCode}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        <input
          type="hidden"
          name={props.name}
          value={value}
          disabled={props.disabled}
        />
      </div>
    </FormFieldWrapper>
  );
}

// Export
export {
  BaseTextInput,
  TextInput,
  EmailInput,
  PasswordInput,
  PhoneInput,
  URLInput,
  ReadonlyField,
  Textarea,
  MaskedInput,
  SearchInput,
  AddressAutocomplete,
  CountryPhone,
};
