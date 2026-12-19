import React, { type CSSProperties } from "react";
import { type FieldSecurityConfig, type UserSecurityContext } from "./utils/helpers";
import { type FieldConfig } from "./form/formRules";
import { type InputSettings } from "./form/formMapper";
import { type FieldValidationRules, type ValidationMode } from "./validation/validators";
export type ThemeMode = "light" | "dark" | "system";
export type ThemeConfig = import("./styles/themeManager").ThemeConfig;
/** Design-token values mapped to `--sf-*` CSS custom properties by `tokensToCssVars`. */
export interface FormThemeTokens {
    primaryColor?: string;
    primaryHoverColor?: string;
    bg?: string;
    surfaceBg?: string;
    text?: string;
    mutedText?: string;
    borderColor?: string;
    hoverBorderColor?: string;
    focusRingColor?: string;
    errorColor?: string;
    errorBg?: string;
    disabledBg?: string;
    disabledText?: string;
    borderRadius?: string;
    fontSize?: string;
    fontFamily?: string;
    inputHeight?: string;
    paddingX?: string;
    paddingY?: string;
}
/** Per-field CSS class overrides keyed by rendered slot. */
export interface FieldSlotClassNames {
    wrapper?: string;
    label?: string;
    control?: string;
    input?: string;
    prefix?: string;
    suffix?: string;
    helper?: string;
    error?: string;
}
/** Per-field inline style overrides keyed by rendered slot. */
export interface FieldSlotStyles {
    wrapper?: CSSProperties;
    label?: CSSProperties;
    control?: CSSProperties;
    input?: CSSProperties;
    prefix?: CSSProperties;
    suffix?: CSSProperties;
    helper?: CSSProperties;
    error?: CSSProperties;
}
/** Per-field visual overrides converted into `--sf-*` and `--ff-*` CSS variables. */
export interface FormFieldStyleConfig {
    bg?: string;
    text?: string;
    border?: string;
    label?: string;
    placeholder?: string;
    hoverBg?: string;
    hoverText?: string;
    hoverBorder?: string;
    activeBg?: string;
    activeText?: string;
    activeBorder?: string;
    disabledBg?: string;
    disabledText?: string;
    disabledBorder?: string;
    errorBg?: string;
    errorText?: string;
    errorBorder?: string;
    errorLabel?: string;
    successBg?: string;
    successText?: string;
    successBorder?: string;
    radius?: string;
    shadow?: string;
    padding?: string;
}
/** Imperative handle exposed via `actionRef` on enhanced text inputs and textareas. */
export interface TextActions {
    focus(): void;
    select(): void;
    clear(): void;
    reset(): void;
    commit(): void;
}
/** Serializable text-input behavior options shared between component props and JSON schemas. */
export interface TextOptions {
    trimOnBlur?: boolean;
    removeExtraSpaces?: boolean;
    noSpaces?: boolean;
    normalizeUnicode?: boolean;
    allowLeadingSpace?: boolean;
    allowConsecutiveSpaces?: boolean;
    allowSpecialCharacters?: boolean;
    trimOnPaste?: boolean;
    singleLinePaste?: boolean;
    floatingLabel?: boolean;
    loading?: boolean;
    copyable?: boolean;
    pasteable?: boolean;
    showOptional?: boolean;
    skeleton?: boolean;
    editable?: boolean;
    selectOnFocus?: boolean;
    clearOnEscape?: boolean;
    blurOnEnter?: boolean;
    focusNextOnEnter?: boolean;
    autoFocusNext?: boolean;
    hideOnBlur?: boolean;
    highlightMatches?: boolean;
    inlineAutocomplete?: boolean;
    errorTooltip?: boolean;
    showMinimum?: boolean;
    allowedCharacters?: string;
    blockedCharacters?: string;
    tooltip?: string;
    successMessage?: string;
    warningMessage?: string;
    maskChar?: string;
    keyboardShortcut?: string;
    locale?: string;
    debounceMs?: number;
    showLast?: number;
    revealMs?: number;
    warningAt?: number;
    historySize?: number;
    suggestions?: string[];
    errors?: string[];
    textCase?: "upper" | "lower" | "capitalize" | "title";
    allowCharacters?: "letters" | "letters-and-spaces" | "digits" | "alphanumeric";
    digits?: "latin" | "devanagari";
    variant?: "outlined" | "filled" | "underline" | "borderless";
    focusEffect?: "ring" | "none";
    validationStatus?: "success" | "warning" | "error" | "validating";
    counter?: "characters" | "remaining" | "words" | "circular";
    direction?: "ltr" | "rtl" | "auto";
    radius?: number | string;
}
/** Extends `TextOptions` with callback, async, and render-prop features for enhanced text fields. */
export interface TextFeatures extends TextOptions {
    transform?: (value: string) => string;
    parser?: (value: string) => string;
    formatter?: (value: string) => string;
    transliterate?: (value: string) => string;
    inputFilter?: (value: string) => string;
    transformPaste?: (value: string) => string;
    onValueChange?: (value: string) => void;
    onDebouncedChange?: (value: string) => void;
    onValueCommit?: (value: string) => void;
    onValueTransform?: (value: string) => void;
    onPressEnter?: React.KeyboardEventHandler<HTMLInputElement>;
    onEscape?: React.KeyboardEventHandler<HTMLInputElement>;
    actions?: React.ReactNode;
    renderSuggestion?: (value: string, query: string) => React.ReactNode;
    loadSuggestions?: (query: string, signal: AbortSignal) => Promise<string[]>;
    formatCounter?: (count: number, max?: number) => React.ReactNode;
    actionRef?: React.Ref<TextActions>;
    checkAvailability?: (value: string, signal: AbortSignal) => Promise<string | undefined>;
}
export interface FieldOption<T = unknown> {
    label: string | React.ReactNode;
    value: T;
    disabled?: boolean;
    group?: string;
    [key: string]: unknown;
}
/** Shared layout, accessibility, theming, and RBAC props accepted by form field components. */
export interface CommonFieldProps extends FieldSecurityConfig {
    name?: string;
    id?: string;
    label?: React.ReactNode;
    hint?: React.ReactNode;
    helperText?: React.ReactNode;
    error?: string;
    required?: boolean;
    disabled?: boolean;
    readOnly?: boolean;
    fullWidth?: boolean;
    fieldSize?: "sm" | "md" | "lg";
    layout?: "vertical" | "horizontal";
    colSpan?: 1 | 2 | 3 | 4 | "full";
    className?: string;
    wrapperClassName?: string;
    classNames?: FieldSlotClassNames;
    styles?: FieldSlotStyles;
    styleConfig?: FormFieldStyleConfig;
    tokens?: FormThemeTokens;
    theme?: ThemeMode;
    themeConfig?: ThemeConfig;
    unstyled?: boolean;
    isPII?: boolean;
}
export interface TextInputProps extends TextFeatures, CommonFieldProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange" | "prefix" | "className"> {
    type?: "text" | "email" | "password" | "number" | "tel" | "url";
    value?: string | number;
    defaultValue?: string | number;
    onChange?: (value: string, event: React.ChangeEvent<HTMLInputElement>) => void;
    prefix?: React.ReactNode;
    suffix?: React.ReactNode;
    prefixIcon?: React.ReactNode;
    suffixIcon?: React.ReactNode;
    startIcon?: React.ReactNode;
    endIcon?: React.ReactNode;
    prefixClassName?: string;
    suffixClassName?: string;
    clearable?: boolean;
    isClearable?: boolean;
    onClear?: () => void;
    showPasswordToggle?: boolean;
    showCount?: boolean;
}
export interface TextareaProps extends CommonFieldProps, Omit<TextFeatures, "onPressEnter" | "onEscape" | "maskChar" | "showLast" | "revealMs" | "hideOnBlur">, Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "defaultValue" | "onChange" | "className"> {
    onPressEnter?: React.KeyboardEventHandler<HTMLTextAreaElement>;
    onEscape?: React.KeyboardEventHandler<HTMLTextAreaElement>;
    value?: string;
    defaultValue?: string;
    onChange?: (value: string, event: React.ChangeEvent<HTMLTextAreaElement>) => void;
    clearable?: boolean;
    isClearable?: boolean;
    onClear?: () => void;
    showCount?: boolean;
}
export interface CheckboxProps extends CommonFieldProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "checked" | "defaultChecked" | "onChange" | "value" | "defaultValue" | "className"> {
    checked?: boolean;
    defaultChecked?: boolean;
    value?: boolean;
    defaultValue?: boolean;
    onChange?: (checked: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
}
export interface CheckboxGroupProps<T = string> extends CommonFieldProps {
    options: FieldOption<T>[];
    value?: T[];
    defaultValue?: T[];
    onChange?: (values: T[]) => void;
    direction?: "vertical" | "horizontal";
    labelKey?: string;
    valueKey?: string;
}
export interface RadioProps extends CommonFieldProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "checked" | "defaultChecked" | "onChange" | "className"> {
    checked?: boolean;
    defaultChecked?: boolean;
    onChange?: (checked: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
}
export interface RadioGroupProps<T = string> extends CommonFieldProps {
    options: FieldOption<T>[];
    value?: T;
    defaultValue?: T;
    onChange?: (value: T) => void;
    direction?: "vertical" | "horizontal";
    labelKey?: string;
    valueKey?: string;
}
export interface SwitchProps extends CommonFieldProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "checked" | "defaultChecked" | "onChange" | "value" | "defaultValue" | "className"> {
    checked?: boolean;
    defaultChecked?: boolean;
    value?: boolean;
    defaultValue?: boolean;
    onChange?: (checked: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
}
export interface SliderProps extends CommonFieldProps, Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "defaultValue" | "onChange" | "className"> {
    value?: number;
    defaultValue?: number;
    min?: number;
    max?: number;
    step?: number;
    showValue?: boolean;
    onChange?: (value: number, event: React.ChangeEvent<HTMLInputElement>) => void;
}
export interface HiddenInputProps {
    name: string;
    value?: string | number;
    defaultValue?: string | number;
    id?: string;
}
export type PaginationMode = "page" | "offset" | "cursor";
export type SelectActionType = "select-option" | "deselect-option" | "remove-value" | "pop-value" | "clear" | "create-option";
export interface ActionMeta<T = Record<string, unknown>> {
    action: SelectActionType;
    option?: T;
    removedValue?: T;
    name?: string;
}
export type InputActionType = "set-value" | "input-change" | "input-blur" | "menu-close";
export interface InputActionMeta {
    action: InputActionType;
    prevInputValue: string;
}
/** Request parameters passed to async `Select` option loaders. */
export interface LoadOptionsParams {
    search: string;
    page: number;
    pageSize: number;
    offset?: number;
    cursor?: string | null;
    signal: AbortSignal;
}
/** Normalized response shape returned by async `Select` option loaders. */
export interface LoadOptionsResponse<T = Record<string, unknown>> {
    options: T[];
    hasMore: boolean;
    total?: number;
    nextCursor?: string | null;
}
/** Flat list item emitted when grouping `Select` options for rendering/virtualization. */
export type FlattenedSelectItem<T = Record<string, unknown>> = {
    kind: "group";
    group: string;
    key: string;
} | {
    kind: "option";
    option: T;
    optionIndex: number;
    key: string;
};
export interface SelectSlotClassNames extends FieldSlotClassNames {
    container?: string;
    valueContainer?: string;
    indicatorsContainer?: string;
    dropdownIndicator?: string;
    clearIndicator?: string;
    loadingIndicator?: string;
    indicatorSeparator?: string;
    placeholder?: string;
    singleValue?: string;
    multiValue?: string;
    multiValueLabel?: string;
    multiValueRemove?: string;
    menu?: string;
    menuList?: string;
    option?: string;
    group?: string;
    groupHeading?: string;
    noOptionsMessage?: string;
    loadingMessage?: string;
}
export interface SelectSlotStyles extends FieldSlotStyles {
    container?: React.CSSProperties;
    valueContainer?: React.CSSProperties;
    indicatorsContainer?: React.CSSProperties;
    dropdownIndicator?: React.CSSProperties;
    clearIndicator?: React.CSSProperties;
    loadingIndicator?: React.CSSProperties;
    indicatorSeparator?: React.CSSProperties;
    placeholder?: React.CSSProperties;
    singleValue?: React.CSSProperties;
    multiValue?: React.CSSProperties;
    multiValueLabel?: React.CSSProperties;
    multiValueRemove?: React.CSSProperties;
    menu?: React.CSSProperties;
    menuList?: React.CSSProperties;
    option?: React.CSSProperties;
    group?: React.CSSProperties;
    groupHeading?: React.CSSProperties;
    noOptionsMessage?: React.CSSProperties;
    loadingMessage?: React.CSSProperties;
}
export interface SelectComponents<T = Record<string, unknown>> {
    Control?: React.ComponentType<any>;
    ValueContainer?: React.ComponentType<any>;
    IndicatorsContainer?: React.ComponentType<any>;
    DropdownIndicator?: React.ComponentType<any>;
    ClearIndicator?: React.ComponentType<any>;
    LoadingIndicator?: React.ComponentType<any>;
    IndicatorSeparator?: React.ComponentType<any>;
    Placeholder?: React.ComponentType<any>;
    SingleValue?: React.ComponentType<any>;
    MultiValue?: React.ComponentType<any>;
    MultiValueLabel?: React.ComponentType<any>;
    MultiValueRemove?: React.ComponentType<any>;
    Input?: React.ComponentType<any>;
    Menu?: React.ComponentType<any>;
    MenuList?: React.ComponentType<any>;
    Option?: React.ComponentType<OptionComponentProps<T>>;
    Group?: React.ComponentType<any>;
    GroupHeading?: React.ComponentType<any>;
    NoOptionsMessage?: React.ComponentType<any>;
    LoadingMessage?: React.ComponentType<any>;
}
export interface OptionComponentProps<T = Record<string, unknown>> {
    data: T;
    isSelected: boolean;
    isFocused: boolean;
    isDisabled: boolean;
    label: React.ReactNode;
    innerProps: React.HTMLAttributes<HTMLDivElement>;
    children: React.ReactNode;
}
export interface AriaLiveMessages<T = Record<string, unknown>> {
    guidance?: (props: {
        context: "menu" | "input" | "value";
        isSearchable?: boolean;
        isMulti?: boolean;
    }) => string;
    onChange?: (props: {
        action: SelectActionType;
        label?: string;
        isDisabled?: boolean;
    }) => string;
    onFocus?: (props: {
        focused: T;
        label: string;
        isSelected: boolean;
        isDisabled: boolean;
        context: "menu" | "value";
    }) => string;
    onFilter?: (props: {
        inputValue: string;
        resultsMessage: string;
    }) => string;
}
export interface SelectRef {
    focus: () => void;
    blur: () => void;
}
export interface SelectProps<T = Record<string, unknown>> extends Omit<CommonFieldProps, "classNames" | "styles"> {
    options?: T[];
    value?: unknown;
    defaultValue?: unknown;
    onChange?: (value: unknown, selectedOption?: T | T[] | null, actionMeta?: ActionMeta<T>) => void;
    placeholder?: React.ReactNode;
    labelKey?: string;
    valueKey?: string;
    groupKey?: string;
    disabledKey?: string;
    fixedKey?: string;
    getOptionLabel?: (option: T) => React.ReactNode;
    getOptionValue?: (option: T) => unknown;
    isOptionDisabled?: (option: T) => boolean;
    isOptionFixed?: (option: T) => boolean;
    isOptionSelected?: (option: T, selectedOptions: T[]) => boolean;
    isMulti?: boolean;
    isClearable?: boolean;
    clearable?: boolean;
    hideSelectedOptions?: boolean;
    autoFocus?: boolean;
    tabIndex?: number;
    delimiter?: string;
    inputId?: string;
    isSearchable?: boolean;
    inputValue?: string;
    defaultInputValue?: string;
    onInputChange?: (newValue: string, actionMeta: InputActionMeta) => void;
    ignoreCase?: boolean;
    ignoreAccents?: boolean;
    searchByValue?: boolean;
    matchFrom?: "any" | "start";
    filterOption?: ((option: T, inputValue: string) => boolean) | null;
    noOptionsMessage?: React.ReactNode | ((obj: {
        inputValue: string;
    }) => React.ReactNode);
    allowCreate?: boolean;
    isCreatable?: boolean;
    createLabel?: (query: string) => React.ReactNode;
    formatCreateLabel?: (query: string) => React.ReactNode;
    onCreateOption?: (query: string) => T | Promise<T>;
    isValidNewOption?: (inputValue: string, selectedOptions: T[], options: T[]) => boolean;
    createOptionPosition?: "first" | "last";
    loadOptions?: (params: LoadOptionsParams, callback?: (res: LoadOptionsResponse<T> | T[]) => void) => Promise<LoadOptionsResponse<T> | T[]> | void;
    defaultOptions?: boolean | T[];
    responseAdapter?: (raw: unknown) => LoadOptionsResponse<T>;
    paginationMode?: PaginationMode;
    pageSize?: number;
    showPaginationControls?: boolean;
    searchDebounceMs?: number;
    cacheOptions?: boolean;
    cacheMaxEntries?: number;
    retryCount?: number;
    resolveValueById?: (ids: unknown[], signal: AbortSignal) => Promise<T[]>;
    dependsOnValue?: unknown;
    menuIsOpen?: boolean;
    defaultMenuIsOpen?: boolean;
    openMenuOnClick?: boolean;
    openMenuOnFocus?: boolean;
    closeMenuOnSelect?: boolean;
    closeMenuOnScroll?: boolean | ((event: Event) => boolean);
    menuPlacement?: "auto" | "bottom" | "top";
    menuPosition?: "absolute" | "fixed";
    menuPortalTarget?: HTMLElement | null;
    menuShouldScrollIntoView?: boolean;
    captureMenuScroll?: boolean;
    maxMenuHeight?: number;
    tabSelectsValue?: boolean;
    escapeClearsValue?: boolean;
    backspaceRemovesValue?: boolean;
    pageJumpSize?: number;
    onKeyDown?: (event: React.KeyboardEvent<HTMLDivElement>) => void;
    onFocus?: (event: React.FocusEvent<HTMLElement>) => void;
    onBlur?: (event: React.FocusEvent<HTMLElement>) => void;
    onMenuOpen?: () => void;
    onMenuClose?: () => void;
    onMenuScrollToTop?: (event: React.UIEvent<HTMLDivElement>) => void;
    onMenuScrollToBottom?: (event: React.UIEvent<HTMLDivElement>) => void;
    virtualize?: boolean;
    itemHeight?: number | ((index: number, item: FlattenedSelectItem<T>) => number);
    overscan?: number;
    menuHeight?: number;
    renderOption?: (option: T, state: {
        isSelected: boolean;
        isHighlighted: boolean;
    }) => React.ReactNode;
    formatOptionLabel?: (option: T, state: {
        isSelected: boolean;
        isHighlighted: boolean;
    }) => React.ReactNode;
    formatGroupLabel?: (groupLabel: string) => React.ReactNode;
    renderValue?: (selected: T | T[]) => React.ReactNode;
    loadingMessage?: React.ReactNode | ((obj: {
        inputValue: string;
    }) => React.ReactNode);
    emptyMessage?: React.ReactNode;
    errorMessage?: (error: Error, retry: () => void) => React.ReactNode;
    classNamePrefix?: string;
    classNames?: SelectSlotClassNames;
    styles?: SelectSlotStyles;
    components?: SelectComponents<T>;
    isAnimated?: boolean;
    isRtl?: boolean;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    "aria-describedby"?: string;
    "aria-errormessage"?: string;
    ariaLiveMessages?: AriaLiveMessages<T>;
    screenReaderStatus?: (obj: {
        count: number;
    }) => string;
}
/** Condition tree evaluated against form values for visibility, required, or disabled rules. */
export type DeclarativeRule = {
    field: string;
    eq?: unknown;
    neq?: unknown;
    in?: unknown[];
    notIn?: unknown[];
    gt?: number;
    lt?: number;
    truthy?: boolean;
} | {
    all: DeclarativeRule[];
} | {
    any: DeclarativeRule[];
};
/** Formula definition for deriving a field's value from other fields in the form. */
export interface ComputedRule {
    op: "add" | "subtract" | "multiply" | "divide" | "concat";
    fields: string[];
    separator?: string;
}
export interface DataSourceConfig<T = Record<string, unknown>> {
    loadOptions?: (params: LoadOptionsParams) => Promise<LoadOptionsResponse<T> | T[]>;
    options?: T[];
    labelKey?: string;
    valueKey?: string;
    responseAdapter?: (raw: unknown) => LoadOptionsResponse<T>;
    pageSize?: number;
    paginationMode?: "page" | "offset" | "cursor";
    resolveValueById?: (ids: unknown[], signal: AbortSignal) => Promise<T[]>;
}
/** Declarative schema definition for a single field (or repeatable array group with `fields`). */
export interface SchemaField extends FieldSecurityConfig, TextOptions, InputSettings, FieldConfig {
    clearable?: boolean;
    autoComplete?: string;
    inputMode?: string;
    lang?: string;
    dir?: string;
    showCount?: boolean;
    minDate?: string | Date;
    maxDate?: string | Date;
    showTime?: boolean;
    disableWeekends?: boolean;
    isPII?: boolean;
    name: string;
    type?: string;
    label?: string;
    placeholder?: string;
    hint?: string;
    helperText?: string;
    default?: unknown;
    defaultValue?: unknown;
    required?: boolean | string;
    disabled?: boolean;
    readOnly?: boolean;
    colSpan?: 1 | 2 | 3 | 4 | "full";
    fieldSize?: "sm" | "md" | "lg";
    step?: number;
    options?: Array<Record<string, unknown> | string | number>;
    source?: string;
    dependsOn?: string;
    isMulti?: boolean;
    isSearchable?: boolean;
    isClearable?: boolean;
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    email?: boolean | string;
    url?: boolean | string;
    validatorId?: string;
    rules?: FieldValidationRules;
    visibleWhen?: DeclarativeRule;
    requiredWhen?: DeclarativeRule;
    disabledWhen?: DeclarativeRule;
    computed?: ComputedRule;
    fields?: SchemaField[];
    minItems?: number;
    maxItems?: number;
    addLabel?: string;
    props?: Record<string, unknown>;
}
export interface VersionedSchema {
    version?: string | number;
    fields: SchemaField[];
    steps?: Array<{
        title: string;
        description?: string;
    }>;
}
/** Accepted schema input formats for `DynamicForm`: JSON string, field array, or versioned object. */
export type JsonSchemaInput = string | SchemaField[] | VersionedSchema;
export interface SchemaPatchOp {
    op: "add" | "remove" | "replace";
    name: string;
    field?: SchemaField;
}
/** Props for the schema-driven `DynamicForm` component. */
export interface DynamicFormProps {
    /** Optional external `FormStore` instance. When omitted, `DynamicForm` creates one via `useForm`. */
    store?: import("./core/formStore").FormStore<Record<string, unknown>>;
    /** Optional ref exposing the active `FormStore` instance for imperative calls (reset, cancelSubmit, retrySubmit, etc.). */
    storeRef?: React.Ref<import("./core/formStore").FormStore<Record<string, unknown>>>;
    draft?: import("./form/formRecovery").DraftConfig;
    history?: boolean;
    historyOptions?: { limit?: number; excludePrivate?: boolean };
    schema: JsonSchemaInput;
    sources?: Record<string, DataSourceConfig<any>>;
    customFields?: Record<string, React.ComponentType<any>>;
    initialValues?: Record<string, unknown>;
    /** Sync or async default values loader forwarded to `useForm`. */
    defaultValues?: Record<string, unknown> | (() => Promise<Record<string, unknown>>);
    /** Reactive controlled values synchronized into the underlying store. */
    values?: Record<string, unknown>;
    /** Reinitialize the store when `initialValues` reference changes. */
    enableReinitialize?: boolean;
    onSubmit: (values: Record<string, unknown>, context: import("./core/formStore").SubmitContext) => unknown | Promise<unknown>;
    onError?: (errors: Record<string, string>) => void;
    onChange?: (values: Record<string, unknown>) => void;
    onReset?: () => void;
    /** Server-side field errors merged into the store via `setServerErrors`. */
    serverErrors?: Record<string, string | string[]>;
    validationMode?: ValidationMode;
    reValidateMode?: ValidationMode;
    /** Control whether only the first error or all validation errors are collected per field. */
    criteriaMode?: import("./core/formStore").CriteriaMode;
    /** Controls concurrent submission behavior: ignore duplicate submits or cancel the previous request. */
    submitConcurrency?: import("./core/formStore").SubmitConcurrency;
    /** Additional field-level validation rules merged into the store config. */
    rules?: Record<string, FieldValidationRules>;
    /** Form-level sync/async validator function. */
    validate?: import("./validation/validators").FormValidator<Record<string, unknown>>;
    /** External schema validation resolver (`zodResolver`, `yupResolver`, `valibotResolver`, `standardSchemaResolver`). */
    resolver?: import("./validation/validators").ValidationResolver<Record<string, unknown>>;
    columns?: 1 | 2 | 3 | 4;
    gap?: "none" | "sm" | "md" | "lg";
    layout?: "vertical" | "horizontal" | "inline";
    fieldSize?: "sm" | "md" | "lg";
    submitLabel?: string;
    showResetButton?: boolean;
    resetLabel?: string;
    showCancelButton?: boolean;
    cancelLabel?: string;
    showRetryButton?: boolean;
    retryLabel?: string;
    resetOnSuccess?: boolean;
    submitChangedOnly?: boolean;
    excludeHiddenOnSubmit?: boolean;
    excludeDisabledOnSubmit?: boolean;
    transformPayload?: (values: Record<string, unknown>) => Record<string, unknown>;
    securityContext?: UserSecurityContext;
    tokens?: FormThemeTokens;
    theme?: ThemeMode;
    themeConfig?: ThemeConfig;
    unstyled?: boolean;
    /** Show extra `useFieldArray` manipulation controls (prepend, move up/down, duplicate) on array fields. */
    showArrayControls?: boolean;
    /** Mount the floating `FormDevTools` inspector panel attached to this form's store. */
    devTools?: boolean | Omit<import("./devtools/DevTools").FormDevToolsProps, "store">;
    /**
     * Controls whether the library's default CSS is automatically applied.
     * Defaults to `true` when omitted. Set to `false` to opt out of injecting default CSS.
     */
    useDefaultCss?: boolean;
    /**
     * Optional custom CSS control:
     * - CSS string: injects a managed `<style>` element and unloads the library's default CSS.
     * - `true`: marks external custom CSS as active and unloads the library's default CSS.
     * - `false` / `null` / `undefined` / empty string: keeps or reloads the default CSS.
     */
    customCss?: string | boolean | null;
    /** Optional unique ID for tracking this form's custom CSS registration across multiple forms. */
    customCssId?: string;
    /** Trusted CSS scoped to this form using native CSS @scope. Does not unload defaults. */
    scopedCss?: string;
    /** Optional CSP nonce for the form-specific style element. */
    styleNonce?: string;
    id?: string;
    "aria-label"?: string;
    className?: string;
}
/** Common text-input props shared across specialized field variants (e.g. search/masked inputs). */
export type SharedProps = Omit<TextInputProps, "type" | "value" | "defaultValue" | "onChange" | "onSearch">;
