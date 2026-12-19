"use client";

// External imports
import React, { forwardRef, useId, useState } from "react";

// Internal imports
import { useControlTheme } from "../styles/themeManager";
import { cn, processText } from "../utils/helpers";
import { FormFieldWrapper, RemoveValueButton, useControllable } from "./FieldWrapper";
import {
  type CheckboxGroupProps,
  type CheckboxProps,
  type FieldOption,
  type HiddenInputProps,
  type RadioGroupProps,
  type RadioProps,
  type SliderProps,
  type SwitchProps,
  type CommonFieldProps,
  type TextOptions,
} from "../types";
import { StarIcon } from "../utils/icons";

// Types
export interface RatingInputProps extends CommonFieldProps {
  max?: number;
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
}

export interface ColorPickerProps extends CommonFieldProps {
  value?: string;
  defaultValue?: string;
  onChange?: (hex: string) => void;
}

export interface TagInputProps
  extends CommonFieldProps,
    Pick<
      TextOptions,
      | "textCase"
      | "trimOnPaste"
      | "allowCharacters"
      | "blockedCharacters"
      | "normalizeUnicode"
      | "removeExtraSpaces"
      | "clearOnEscape"
    > {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
}

// Helpers
/** Resolves an option's display label using `labelKey`, falling back to `label` or stringified `value`. */
function getOptLabel<T>(
  opt: FieldOption<T>,
  labelKey = "label",
): React.ReactNode {
  return (
    (opt[labelKey] as React.ReactNode) ?? opt.label ?? String(opt.value ?? "")
  );
}

/** Resolves an option's value using `valueKey`, falling back to `opt.value`. */
function getOptValue<T>(opt: FieldOption<T>, valueKey = "value"): T {
  return valueKey in opt ? (opt[valueKey] as T) : opt.value;
}

/** Maps `value`/`defaultValue` aliases onto native `checked`/`defaultChecked` input attributes. */
function getCheckedProps(
  checked: boolean | undefined,
  defaultChecked: boolean | undefined,
  value: unknown,
  defaultValue: unknown,
): Partial<React.InputHTMLAttributes<HTMLInputElement>> {
  const resolved = checked !== undefined ? checked : value;
  const fallback = defaultChecked !== undefined ? defaultChecked : defaultValue;
  if (resolved !== undefined) return { checked: Boolean(resolved) };
  if (fallback !== undefined) return { defaultChecked: Boolean(fallback) };
  return {};
}


interface ChoiceGroupBaseProps<T> extends CommonFieldProps {
  type: "checkbox" | "radio";
  options: FieldOption<T>[];
  direction?: "vertical" | "horizontal";
  labelKey?: string;
  valueKey?: string;
  isSelected: (optVal: T) => boolean;
  onSelect: (optVal: T, checked: boolean) => void;
}

/** Shared group renderer for `CheckboxGroup` and `RadioGroup`. */
function ChoiceGroup<T>({
  type,
  options,
  name,
  id: externalId,
  label,
  hint,
  helperText,
  error,
  required,
  disabled: blocked,
  readOnly,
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
  direction = "vertical",
  labelKey = "label",
  valueKey = "value",
  isSelected,
  onSelect,
}: ChoiceGroupBaseProps<T>) {
  const disabled = blocked || readOnly;
  const generatedId = useId();
  const id = externalId || `${name || `${type}-group`}-${generatedId}`;
  const groupName = type === "radio" ? name || id : name;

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
      <div
        role={type === "radio" ? "radiogroup" : "group"}
        aria-labelledby={type === "checkbox" && label ? id : undefined}
        aria-invalid={type === "radio" && error ? true : undefined}
        className={cn(
          !unstyled && "sf-group",
          !unstyled && direction === "horizontal" && "sf-group--row",
          classNames?.control,
        )}
      >
        {options.map((opt, idx) => {
          const optVal = getOptValue(opt, valueKey);
          const isOptDisabled = Boolean(disabled || opt.disabled);
          return (
            <label
              key={`${String(optVal)}-${idx}`}
              className={cn(
                !unstyled && "sf-choice",
                !unstyled && isOptDisabled && "sf-choice--disabled",
              )}
            >
              <input
                type={type}
                name={groupName}
                value={String(optVal)}
                checked={isSelected(optVal)}
                disabled={isOptDisabled}
                required={type === "radio" ? required : undefined}
                onChange={(e) => onSelect(optVal, e.target.checked)}
              />
              <span>{getOptLabel(opt, labelKey)}</span>
            </label>
          );
        })}
      </div>
    </FormFieldWrapper>
  );
}

// Component
/** Single checkbox input wrapped in `FormFieldWrapper` with inline label and error support. */
const Checkbox = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLInputElement, CheckboxProps>(
  (props, ref) => {
  // Props
  const {
      name,
      id: externalId,
      label,
      hint,
      helperText,
      error,
      required,
      disabled: blocked,
      readOnly,
      fullWidth = true,
      colSpan,
      className,
      wrapperClassName,
      classNames,
      styles,
      tokens,
      theme,
      themeConfig,
      styleConfig,
      fieldSize,
      unstyled = false,
      checked,
      defaultChecked,
      value,
      defaultValue,
      onChange,
      ...rest
    } = props;

  // Hooks
  const disabled = blocked || readOnly;
  const generatedId = useId();

  // Derived values
  const id = externalId || `${name || "checkbox"}-${generatedId}`;
  const checkedProps = getCheckedProps(checked, defaultChecked, value, defaultValue);

  // Render
  return (
      <FormFieldWrapper
        id={id}
        hint={hint}
        error={error}
        helperText={helperText}
        required={required}
        disabled={disabled}
        fullWidth={fullWidth}
        colSpan={colSpan}
        hideLabel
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
        <label
          htmlFor={id}
          className={cn(
            !unstyled && "sf-choice",
            !unstyled && disabled && "sf-choice--disabled",
            classNames?.label,
          )}
        >
          <input
            ref={ref}
            id={id}
            name={name}
            type="checkbox"
            disabled={disabled}
            required={required}
            aria-invalid={error ? true : undefined}
            className={cn(className, classNames?.input)}
            onChange={(e) => onChange?.(e.target.checked, e)}
            {...checkedProps}
            {...rest}
          />
          {label && (
            <span>
              {label}
              {required && (
                <span
                  className={!unstyled ? "sf-required" : undefined}
                  aria-hidden="true"
                >
                  *
                </span>
              )}
            </span>
          )}
        </label>
      </FormFieldWrapper>
    );
  },
  ),
  { displayName: "Checkbox" },
);

/** Group of checkboxes managing an array of selected values. */
function CheckboxGroup<T = string>({
  value,
  defaultValue,
  onChange,
  ...rest
}: CheckboxGroupProps<T>) {
  const [activeValues, setValues] = useControllable<T[]>(
    value,
    defaultValue ?? [],
    onChange,
  );
  return (
    <ChoiceGroup
      {...rest}
      type="checkbox"
      isSelected={(optVal) => activeValues.includes(optVal)}
      onSelect={(optVal, checked) =>
        setValues(
          checked
            ? [...activeValues, optVal]
            : activeValues.filter((v) => v !== optVal),
        )
      }
    />
  );
}

/** Standalone radio input with optional inline label. */
const Radio = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLInputElement, RadioProps>((props, ref) => {
  // Props
  const {
    name,
    id: externalId,
    label,
    disabled: blocked,
    readOnly,
    required,
    className,
    classNames,
    unstyled = false,
    theme,
    themeConfig,
    onChange,
    ...rest
  } = props;

  // Hooks
  const disabled = blocked || readOnly;
  const generatedId = useId();

  // Derived values
  const themeProps = useControlTheme(unstyled, theme, themeConfig);
  const id = externalId || `${name || "radio"}-${generatedId}`;

  // Render
  return (
    <label
      {...themeProps}
      htmlFor={id}
      className={cn(
        !unstyled && "sf-choice",
        !unstyled && disabled && "sf-choice--disabled",
        classNames?.label,
      )}
    >
      <input
        ref={ref}
        id={id}
        name={name}
        type="radio"
        disabled={disabled}
        required={required}
        className={cn(className, classNames?.input)}
        onChange={(e) => onChange?.(e.target.checked, e)}
        {...rest}
      />
      {label && <span>{label}</span>}
    </label>
  );
  }),
  { displayName: "Radio" },
);

/** Group of radio inputs managing a single selected value. */
function RadioGroup<T = string>({
  value,
  defaultValue,
  onChange,
  ...rest
}: RadioGroupProps<T>) {
  const [activeValue, setValue] = useControllable<T | undefined>(
    value,
    defaultValue,
    onChange ? (next) => { if (next !== undefined) onChange(next); } : undefined,
  );
  return (
    <ChoiceGroup
      {...rest}
      type="radio"
      isSelected={(optVal) => activeValue === optVal}
      onSelect={(optVal) => setValue(optVal)}
    />
  );
}

/** Accessible toggle switch backed by a `role="switch"` checkbox input. */
const Switch = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLInputElement, SwitchProps>(
  (props, ref) => {
  // Props
  const {
      name,
      id: externalId,
      label,
      hint,
      helperText,
      error,
      required,
      disabled: blocked,
      readOnly,
      fullWidth = true,
      colSpan,
      className,
      wrapperClassName,
      classNames,
      styles,
      tokens,
      theme,
      themeConfig,
      styleConfig,
      fieldSize,
      unstyled = false,
      checked,
      defaultChecked,
      value,
      defaultValue,
      onChange,
      ...rest
    } = props;

  // Hooks
  const disabled = blocked || readOnly;
  const generatedId = useId();

  // Derived values
  const id = externalId || `${name || "switch"}-${generatedId}`;
  const checkedProps = getCheckedProps(checked, defaultChecked, value, defaultValue);

  // Render
  return (
      <FormFieldWrapper
        id={id}
        hint={hint}
        error={error}
        helperText={helperText}
        required={required}
        disabled={disabled}
        fullWidth={fullWidth}
        colSpan={colSpan}
        hideLabel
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
        <label
          htmlFor={id}
          className={cn(
            !unstyled && "sf-choice",
            !unstyled && disabled && "sf-choice--disabled",
            classNames?.label,
          )}
        >
          <span className={!unstyled ? "sf-switch" : undefined}>
            <input
              ref={ref}
              id={id}
              name={name}
              type="checkbox"
              role="switch"
              disabled={disabled}
              required={required}
              className={cn(
                !unstyled && "sf-switch-input",
                className,
                classNames?.input,
              )}
              onChange={(e) => onChange?.(e.target.checked, e)}
              {...checkedProps}
              {...rest}
            />
            {!unstyled && (
              <span className="sf-switch-track" aria-hidden="true">
                <span className="sf-switch-thumb" />
              </span>
            )}
          </span>
          {label && <span>{label}</span>}
        </label>
      </FormFieldWrapper>
    );
  },
  ),
  { displayName: "Switch" },
);

/** Range slider input with optional live numeric value readout. */
const Slider = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ forwardRef<HTMLInputElement, SliderProps>(
  (props, ref) => {
  // Props
  const {
      name,
      id: externalId,
      label,
      hint,
      helperText,
      error,
      required,
      disabled: blocked,
      readOnly,
      fullWidth = true,
      layout,
      colSpan,
      className,
      wrapperClassName,
      classNames,
      styles,
      tokens,
      theme,
      themeConfig,
      styleConfig,
      fieldSize,
      unstyled = false,
      value,
      defaultValue,
      min = 0,
      max = 100,
      step = 1,
      showValue = true,
      style,
      onChange,
      ...rest
    } = props;

  // Hooks
  const disabled = blocked || readOnly;
  const generatedId = useId();
  const id = externalId || `${name || "slider"}-${generatedId}`;

  // State
  const [internal, setInternal] = useState<number>(defaultValue ?? min);

  // Derived values
  const isControlled = value !== undefined;
  const displayVal = isControlled ? value : internal;

  // Event handlers
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const num = Number(e.target.value);
      if (!isControlled) setInternal(num);
      onChange?.(num, e);
    };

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
        <div className={cn(!unstyled && "sf-control", classNames?.control)}>
          <input
            ref={ref}
            id={id}
            name={name}
            type="range"
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            value={displayVal}
            style={unstyled ? style : {
              "--sf-progress": max > min
                ? Math.max(0, Math.min(100, 100 * (displayVal - min) / (max - min))) + "%"
                : "0%",
              ...style,
            } as React.CSSProperties}
            onChange={handleChange}
            className={cn(
              !unstyled && "sf-input",
              className,
              classNames?.input,
            )}
            {...rest}
          />
          {showValue && (
            <span
              className={!unstyled ? "sf-affix sf-affix--suffix" : undefined}
            >
              {displayVal}
            </span>
          )}
        </div>
      </FormFieldWrapper>
    );
  },
  ),
  { displayName: "Slider" },
);

/** Hidden HTML form input forwarding controlled or uncontrolled values. */
const HiddenInput: React.FC<HiddenInputProps> = ({
  name,
  value,
  defaultValue,
  id,
}) => {
  // Derived values
  let valueProps: Partial<React.InputHTMLAttributes<HTMLInputElement>> = {};
  if (value !== undefined) {
    valueProps = { value };
  } else if (defaultValue !== undefined) {
    valueProps = { defaultValue };
  }

  // Render
  return <input id={id} name={name} type="hidden" {...valueProps} />;
};

/** Interactive star rating control exposed as an accessible radiogroup. */
const RatingInput: React.FC<RatingInputProps> = ({
  max = 5,
  value,
  defaultValue = 0,
  onChange,
  id: externalId,
  name,
  label,
  hint,
  helperText,
  error,
  required,
  disabled: blocked = false,
  readOnly,
  ...wrapperRest
}) => {
  // Hooks
  const generatedId = useId();
  const [current, updateRating] = useControllable(value, defaultValue, onChange);

  // Derived values
  const disabled = blocked || readOnly;
  const id = externalId || `${name || "rating"}-${generatedId}`;

  // Event handlers
  function handleSetRating(next: number) {
    if (!disabled) updateRating(next);
  }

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
      {...wrapperRest}
    >
      <div
        role="radiogroup"
        aria-label={typeof label === "string" ? label : "Rating"}
        className="sf-rating"
      >
        {Array.from({ length: max }, (_, i) => {
          const val = i + 1;
          const filled = val <= current;
          return (
            <button
              key={val}
              type="button"
              role="radio"
              tabIndex={val === (current || 1) ? 0 : -1}
              onKeyDown={event => {
                const positions: Record<string, number> = {
                  ArrowLeft: val === 1 ? max : val - 1,
                  ArrowUp: val === 1 ? max : val - 1,
                  ArrowRight: val === max ? 1 : val + 1,
                  ArrowDown: val === max ? 1 : val + 1,
                  Home: 1,
                  End: max,
                };
                const next = positions[event.key];
                if (!next) return;
                event.preventDefault();
                handleSetRating(next);
                const buttons = event.currentTarget.parentElement?.querySelectorAll("button");
                buttons?.[next - 1]?.focus();
              }}
              aria-checked={current === val}
              aria-label={`${val} star${val > 1 ? "s" : ""}`}
              disabled={disabled}
              className="sf-icon-btn"
              data-filled={filled}
              onClick={() => handleSetRating(val)}
            >
              <StarIcon filled={filled} />
            </button>
          );
        })}
      </div>
    </FormFieldWrapper>
  );
};

/** Paired native color swatch and editable hex text input. */
const ColorPicker: React.FC<ColorPickerProps> = ({
  value,
  defaultValue = "#2563eb",
  onChange,
  id: externalId,
  name,
  label,
  hint,
  helperText,
  error,
  required,
  disabled: blocked = false,
  readOnly,
  ...wrapperRest
}) => {
  // Hooks
  const generatedId = useId();
  const [current, handleColorChange] = useControllable(value, defaultValue, onChange);

  // Derived values
  const disabled = blocked || readOnly;
  const id = externalId || `${name || "color"}-${generatedId}`;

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
      {...wrapperRest}
    >
      <div className="sf-control sf-control-box" style={{ gap: 8 }}>
        <input
          id={id}
          name={name}
          type="color"
          disabled={disabled}
          value={current}
          onChange={(e) => handleColorChange(e.target.value)}
          className="sf-swatch"
        />
        <input
          type="text"
          disabled={disabled}
          value={current}
          aria-label="Color hex code"
          className="sf-input"
          onChange={(e) => handleColorChange(e.target.value)}
        />
      </div>
    </FormFieldWrapper>
  );
};

/** Multi-value tag input allowing entry via Enter/comma, Backspace removal, and text normalization. */
const TagInput: React.FC<TagInputProps> = ({
  value,
  defaultValue = [],
  onChange,
  placeholder = "Add tag and press Enter...",
  maxTags,
  textCase,
  trimOnPaste,
  allowCharacters,
  blockedCharacters,
  normalizeUnicode,
  removeExtraSpaces,
  clearOnEscape,
  id: externalId,
  name,
  label,
  hint,
  helperText,
  error,
  required,
  disabled: blocked = false,
  readOnly,
  ...wrapperRest
}) => {
  // Hooks
  const generatedId = useId();
  const [tags, handleCommitTags] = useControllable<string[]>(value, defaultValue, onChange);

  // State
  const [draft, setDraft] = useState("");

  // Derived values
  const disabled = blocked || readOnly;
  const id = externalId || `${name || "tags"}-${generatedId}`;

  // Event handlers

  function handleAddTag(raw: string) {
    const clean = processText(raw.trim(), {
      textCase,
      allowCharacters,
      blockedCharacters,
      normalizeUnicode,
      removeExtraSpaces,
    });
    if (!clean || tags.includes(clean)) return;
    if (maxTags !== undefined && tags.length >= maxTags) return;
    handleCommitTags([...tags, clean]);
    setDraft("");
  }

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
      {...wrapperRest}
    >
      <div
        className="sf-control sf-control-box"
        style={{ flexWrap: "wrap", gap: 4, padding: "4px 8px" }}
      >
        {tags.map((tag) => (
          <span key={tag} className="sf-tag">
            <span>{tag}</span>
            {!disabled && (
              <RemoveValueButton
                label={tag}
                className="sf-icon-btn"
                onClick={() =>
                  handleCommitTags(tags.filter((existingTag) => existingTag !== tag))
                }
              />
            )}
          </span>
        ))}
        <input
          id={id}
          type="text"
          disabled={disabled}
          value={draft}
          placeholder={tags.length === 0 ? placeholder : ""}
          className="sf-input"
          style={{ flex: "1 1 80px", padding: "4px 0" }}
          onPaste={(e) => {
            if (trimOnPaste) {
              e.preventDefault();
              const el = e.currentTarget;
              setDraft(
                draft.slice(0, el.selectionStart ?? 0) +
                  e.clipboardData.getData("text").trim() +
                  draft.slice(el.selectionEnd ?? draft.length),
              );
            }
          }}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (clearOnEscape && e.key === "Escape") setDraft("");
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              handleAddTag(draft);
            } else if (e.key === "Backspace" && !draft && tags.length > 0) {
              handleCommitTags(tags.slice(0, -1));
            }
          }}
        />
      </div>
    </FormFieldWrapper>
  );
};

// Export
export {
  Checkbox,
  CheckboxGroup,
  Radio,
  RadioGroup,
  Switch,
  Slider,
  HiddenInput,
  RatingInput,
  ColorPicker,
  TagInput,
};
