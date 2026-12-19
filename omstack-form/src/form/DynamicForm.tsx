"use client";

// External imports
import React, {
  Suspense,
  lazy,
  useEffect,
  useImperativeHandle,
  useMemo,
  useState,
} from "react";

// Internal imports
import {
  fieldRules,
  dependentOptions,
  waiting,
  evaluateComputed,
  evaluateRule,
  extractRuleDependencies,
} from "./formRules";
import {
  validateFieldValue,
  type FieldValidationRules,
} from "../validation/validators";
import { type FormFieldProps, FormField } from "./FormField";
import { FormItem, FormActions, FormLayout } from "./FormLayout";
import {
  type FormThemeTokens,
  type ThemeMode,
  type DataSourceConfig,
  type DynamicFormProps,
  type SchemaField,
} from "../types";
import {
  mapFieldSchemaToFormFieldProps,
  parseJsonFormSchema,
  type JsonFormFieldSchema,
  type JsonFormSchema,
  fieldValue,
  mapInputOptions,
  emptyDependentValue,
  normalizeOptions,
  isPrivateField,
  getRegisteredSource,
  normalizeSchema,
} from "./formMapper";
import { HandledSubmitError } from "../core/formStore";
import { useRecovery } from "./formRecovery";
import {
  DefaultCssContext,
  useDefaultCss as useManagedDefaultCss,
} from "../styles/defaultCssManager";
import {
  OmstackThemeProvider,
  useResolvedTheme,
  type ThemeConfig,
} from "../styles/themeManager";
import { FormDevTools } from "../devtools/DevTools";
import {
  FormProvider,
  useField,
  useFieldArray,
  useForm,
  useFormMeta,
  useWatch,
} from "../core/formHooks";
import {
  checkFieldAccess,
  cn,
  tokensToCssVars,
  type UserSecurityContext,
  deleteByPath,
  getByPath,
} from "../utils/helpers";

// Types
interface DynamicFieldNodeProps {
  field: SchemaField;
  sources?: Record<string, DataSourceConfig<any>>;
  customFields?: Record<string, React.ComponentType<any>>;
  securityContext?: UserSecurityContext;
  tokens?: DynamicFormProps["tokens"];
  theme?: DynamicFormProps["theme"];
  fieldSize?: DynamicFormProps["fieldSize"];
  unstyled?: boolean;
  showArrayControls?: boolean;
  retainRules?: boolean;
  onVisibilityChange?: (name: string, visible: boolean) => void;
  onDisabledChange?: (name: string, disabled: boolean) => void;
}

export interface JsonFormRendererProps {
  schema: JsonFormSchema;
  values?: Record<string, unknown>;
  errors?: Record<string, string>;
  onChange?: (name: string, value: unknown) => void;
  onBlur?: (name: string) => void;
  gridCols?: 1 | 2 | 3 | 4;
  gap?: "none" | "sm" | "md" | "lg";
  fieldSize?: "sm" | "md" | "lg";
  className?: string;
  userRoles?: string[];
  userPermissions?: Record<string, unknown> | string[];
  hasPermission?: (resource: string, action?: string) => boolean;
  fieldMapper?: (schema: JsonFormFieldSchema) => Partial<FormFieldProps>;
  tokens?: FormThemeTokens;
  theme?: ThemeMode;
  themeConfig?: ThemeConfig;
  unstyled?: boolean;
  /** Automatically apply default library CSS when omitted (`true`). Set `false` to opt out. */
  useDefaultCss?: boolean;
}

// Constants
const CUSTOM_FIELD_REGISTRY = /* @__PURE__ */ new Map<
  string,
  React.ComponentType<any>
>();

// Helpers
/**
 * Registers a custom React component under a field type name so `DynamicForm` can render it from schema JSON.
 */
export function registerFieldType(
  type: string,
  component: React.ComponentType<any>,
): void {
  CUSTOM_FIELD_REGISTRY.set(type.toLowerCase(), component);
}

/**
 * Combines a schema field's top-level constraints and nested `rules` into a single validation rule object.
 */
function buildFieldRules(
  field: SchemaField,
  isRequired: boolean,
): FieldValidationRules {
  return {
    ...field.rules,
    required: isRequired ? field.required || true : undefined,
    min: field.min ?? field.rules?.min,
    max: field.max ?? field.rules?.max,
    minLength: field.minLength ?? field.rules?.minLength,
    maxLength: field.maxLength ?? field.rules?.maxLength,
    email: field.email ?? field.rules?.email,
    url: field.url ?? field.rules?.url,
    pattern: field.pattern ?? field.rules?.pattern,
    validatorId: field.validatorId ?? field.rules?.validatorId,
    dependsOn: field.dependsOn
      ? [field.dependsOn, ...(field.rules?.dependsOn ?? [])]
      : field.rules?.dependsOn,
  };
}

/**
 * Normalizes mixed string/object options into `{ label, value }` objects for choice-based components.
 */
function normalizeChoiceOptions(options?: SchemaField["options"]) {
  return normalizeOptions(options, true);
}

// Component
const LazySelect = /* @__PURE__ */ lazy(() =>
  import("../fields/select/Select").then((module) => ({
    default: module.Select,
  })),
);

const LazyDatePicker = /* @__PURE__ */ lazy(() =>
  import("../fields/calendar/DatePicker").then((module) => ({
    default: module.DatePicker,
  })),
);

/**
 * Renders a repeatable group of nested schema fields backed by `useFieldArray`.
 */
const DynamicArrayField: React.FC<{
  finalDisabled: boolean;
  rules: FieldValidationRules;
} & DynamicFieldNodeProps> = ({
  field,
  finalDisabled,
  rules,
  sources,
  customFields,
  securityContext,
  tokens,
  theme,
  fieldSize,
  unstyled,
  showArrayControls = false,
}) => {
  const {
    fields: items,
    append,
    prepend,
    insert,
    remove,
    swap,
    move,
    replace,
    update,
    error,
  } = useFieldArray({
    name: field.name,
    rules,
  });
  const canAdd =
    field.maxItems === undefined || items.length < field.maxItems;
  const canRemove =
    field.minItems === undefined || items.length > field.minItems;

  const createInitialItem = () => {
    const initialItem: Record<string, unknown> = {};
    field.fields?.forEach((subField) => {
      if (subField.defaultValue !== undefined) {
        initialItem[subField.name] = subField.defaultValue;
      }
    });
    return initialItem;
  };

  return (
    <div
      className={unstyled ? undefined : "sf-array"}
      style={{
        gridColumn: "1 / -1",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 8,
        }}
      >
        <strong>{field.label}</strong>
        {!finalDisabled && (
          <div className={unstyled ? undefined : "sf-array-actions"} style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {showArrayControls && canAdd && (
              <button
                type="button"
                onClick={() => prepend(createInitialItem())}
              >
                + Prepend
              </button>
            )}
            {canAdd && (
              <button
                type="button"
                onClick={() => append(createInitialItem())}
              >
                {field.addLabel ?? `+ Add ${field.label}`}
              </button>
            )}
            {showArrayControls && canRemove && items.length > 0 && (
              <button type="button" onClick={() => replace([])}>
                Clear All
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className={!unstyled ? "sf-error" : undefined}>
          {error}
        </p>
      )}

      {items.map((item, itemIndex) => (
        <div
          key={item.id}
          style={{
            padding: 12,
            border: "1px solid var(--sf-border, #cbd5e1)",
            borderRadius: "var(--sf-radius, 6px)",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <FormLayout columns={2} unstyled={unstyled}>
            {field.fields!.map((subField) => (
              <DynamicFieldNode
                key={`${item.id}.${subField.name}`}
                field={{
                  ...subField,
                  name: `${field.name}[${itemIndex}].${subField.name}`,
                }}
                sources={sources}
                customFields={customFields}
                securityContext={securityContext}
                tokens={tokens}
                theme={theme}
                fieldSize={fieldSize}
                unstyled={unstyled}
                showArrayControls={showArrayControls}
              />
            ))}
          </FormLayout>
          {!finalDisabled && (canRemove || showArrayControls) && (
            <div
              className={unstyled ? undefined : "sf-array-actions"}
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 6,
                flexWrap: "wrap",
              }}
            >
              {showArrayControls && (
                <>
                  <button
                    type="button"
                    disabled={itemIndex === 0}
                    onClick={() => move(itemIndex, itemIndex - 1)}
                    aria-label={`Move item ${itemIndex + 1} up`}
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    disabled={itemIndex === items.length - 1}
                    onClick={() => swap(itemIndex, itemIndex + 1)}
                    aria-label={`Move item ${itemIndex + 1} down`}
                  >
                    Down
                  </button>
                  {canAdd && (
                    <button
                      type="button"
                      onClick={() => insert(itemIndex + 1, createInitialItem())}
                    >
                      Insert Below
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => update(itemIndex, createInitialItem())}
                  >
                    Reset Row
                  </button>
                </>
              )}
              {canRemove && (
                <button type="button" onClick={() => remove(itemIndex)}>
                  Remove
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

/**
 * Connects a single `SchemaField` to the form store, evaluates conditional/security rules,
 * keeps computed values in sync, and renders the appropriate field widget.
 */
const DynamicFieldNode: React.FC<DynamicFieldNodeProps> = ({
  field,
  sources,
  customFields,
  securityContext,
  tokens,
  theme,
  fieldSize,
  unstyled,
  showArrayControls,
  retainRules,
  onVisibilityChange,
  onDisabledChange,
}) => {
  // Hooks
  const dependencyNames = useMemo(() => {
    const names = new Set<string>();
    if (field.dependsOn) names.add(field.dependsOn);
    extractRuleDependencies(field.visibleWhen).forEach((dep) => names.add(dep));
    extractRuleDependencies(field.requiredWhen).forEach((dep) => names.add(dep));
    extractRuleDependencies(field.disabledWhen).forEach((dep) => names.add(dep));
    field.computed?.fields.forEach((dep) => names.add(dep));
    return Array.from(names);
  }, [field]);
  const watchedValues = useWatch(dependencyNames);
  const isVisible = useMemo(
    () => evaluateRule(field.visibleWhen, watchedValues),
    [field.visibleWhen, watchedValues],
  );
  const isCondRequired = useMemo(
    () =>
      Boolean(field.required) ||
      (field.requiredWhen
        ? evaluateRule(field.requiredWhen, watchedValues)
        : false),
    [field.required, field.requiredWhen, watchedValues],
  );
  const isCondDisabled = useMemo(
    () =>
      Boolean(field.disabled) ||
      (field.disabledWhen
        ? evaluateRule(field.disabledWhen, watchedValues)
        : false),
    [field.disabled, field.disabledWhen, watchedValues],
  );
  const access = checkFieldAccess(field, securityContext);
  const finalVisible =
    isVisible && (access.isAllowed || access.action !== "hide");
  const parentValue = field.dependsOn
    ? getByPath(watchedValues, field.dependsOn)
    : undefined;
  const availableOptions = dependentOptions(field, parentValue) ?? field.options;
  const finalDisabled =
    waiting(field, parentValue) ||
    isCondDisabled ||
    (!access.isAllowed && access.action === "disable");
  const finalReadOnly =
    Boolean(field.readOnly) ||
    (!access.isAllowed && access.action === "readonly");
  // Hidden or disabled fields skip validation so they cannot block form submission.
  const rules = useMemo(
    () =>
      !finalVisible || finalDisabled
        ? {}
        : buildFieldRules(field, isCondRequired),
    [field, isCondRequired, finalDisabled, finalVisible],
  );
  const { value, error, onChange, onBlur } = useField(field.name, {
    defaultValue: field.defaultValue,
    retainRules,
    rules,
  });

  // Effects
  useEffect(() => {
    onVisibilityChange?.(field.name, finalVisible);
  }, [field.name, finalVisible, onVisibilityChange]);
  useEffect(() => {
    onDisabledChange?.(field.name, finalDisabled);
  }, [field.name, finalDisabled, onDisabledChange]);
  // Re-evaluate computed fields whenever any watched operand changes.
  useEffect(() => {
    if (!field.computed) return;
    const computedValue = evaluateComputed(field.computed, watchedValues);
    if (!Object.is(computedValue, value)) {
      onChange(computedValue);
    }
  }, [field.computed, watchedValues, value, onChange]);

  // Conditional returns
  if (!finalVisible) return null;

  // Derived values
  const fieldType = (field.type ?? "text").toLowerCase();
  const controlProps = {
    name: field.name,
    label: field.label,
    placeholder: field.placeholder,
    hint: field.hint,
    helperText: field.helperText,
    error,
    required: isCondRequired,
    disabled: finalDisabled,
    readOnly: finalReadOnly,
    colSpan: field.colSpan,
    fieldSize: field.fieldSize ?? fieldSize,
    tokens,
    theme,
    unstyled,
  };
  const overrides = {
    ...field.props,
    ...(finalDisabled && { disabled: true }),
    ...(finalReadOnly && { readOnly: true }),
  };

  // Repeatable array group
  if (fieldType === "array" && field.fields) {
    return (
      <DynamicArrayField
        field={field}
        finalDisabled={finalDisabled}
        rules={rules}
        sources={sources}
        customFields={customFields}
        securityContext={securityContext}
        tokens={tokens}
        theme={theme}
        fieldSize={fieldSize}
        unstyled={unstyled}
        showArrayControls={showArrayControls}
      />
    );
  }

  // Custom field registry (per-form override takes precedence over global registry)
  const CustomComponent =
    customFields?.[fieldType] ?? CUSTOM_FIELD_REGISTRY.get(fieldType);
  if (CustomComponent) {
    return (
      <CustomComponent
        name={field.name}
        label={field.label}
        value={value}
        error={error}
        required={isCondRequired}
        disabled={finalDisabled}
        readOnly={finalReadOnly}
        onChange={onChange}
        onBlur={onBlur}
        {...overrides}
      />
    );
  }

  // Select field (lazy-loaded)
  if (fieldType === "select" || fieldType === "autocomplete") {
    const dataSource = field.source
      ? (sources?.[field.source] ?? getRegisteredSource(field.source))
      : undefined;

    return (
      <Suspense fallback={<div>Loading select...</div>}>
        <LazySelect
          {...controlProps}
          value={value}
          onChange={(selectedValue) => onChange(selectedValue)}
          options={
            (dataSource?.options ?? normalizeChoiceOptions(availableOptions)) as any
          }
          loadOptions={dataSource?.loadOptions}
          labelKey={dataSource?.labelKey}
          valueKey={dataSource?.valueKey}
          responseAdapter={dataSource?.responseAdapter}
          pageSize={dataSource?.pageSize}
          paginationMode={dataSource?.paginationMode}
          resolveValueById={dataSource?.resolveValueById}
          dependsOnValue={parentValue}
          isMulti={field.isMulti}
          allowCreate={field.allowCreate ?? fieldType === "autocomplete"}
          isSearchable={
            field.isSearchable ??
            (fieldType === "autocomplete" || Boolean(dataSource?.loadOptions))
          }
          isClearable={field.isClearable ?? true}
          {...overrides}
        />
      </Suspense>
    );
  }

  // Date / Calendar field (lazy-loaded)
  if (
    fieldType === "date" ||
    fieldType === "datetime" ||
    fieldType === "time" ||
    fieldType === "daterange"
  ) {
    return (
      <Suspense fallback={<div>Loading date picker...</div>}>
        <LazyDatePicker
          {...controlProps}
          minDate={field.minDate}
          maxDate={field.maxDate}
          showTime={field.showTime}
          disableWeekends={field.disableWeekends}
          mode={fieldType === "daterange" ? "range" : fieldType}
          value={value}
          onChange={(selectedDate) => onChange(selectedDate)}
          {...overrides}
        />
      </Suspense>
    );
  }

  // Derived values
  const normalizedOptions = normalizeChoiceOptions(availableOptions);

  // Render
  return (
    <FormField
      type={fieldType as any}
      {...controlProps}
      value={
        fieldValue(
          fieldType,
          value !== undefined ? value : field.defaultValue,
        ) as any
      }
      {...mapInputOptions(fieldType, field)}
      {...(["radio", "checkbox-group"].includes(fieldType)
        ? { options: normalizedOptions as any }
        : {})}
      onChange={(nextValue: unknown) => {
        // Coerce numeric strings on number inputs so validation rules receive actual numbers.
        const isNumericString =
          fieldType === "number" &&
          typeof nextValue === "string" &&
          nextValue.trim() !== "" &&
          !Number.isNaN(Number(nextValue));
        const coercedValue = isNumericString ? Number(nextValue) : nextValue;
        onChange(coercedValue);
      }}
      onBlur={onBlur}
      {...overrides}
    />
  );
};

/**
 * Submit button that disables itself and shows progress text while the parent form is submitting.
 */
const SubmitButton: React.FC<{ label: string }> = ({ label }) => {
  // Hooks
  const meta = useFormMeta();

  // Render
  return (
    <button type="submit" disabled={meta.isSubmitting}>
      {meta.isSubmitting ? "Submitting..." : label}
    </button>
  );
};

const FormStatusBanners: React.FC<{ unstyled?: boolean }> = ({ unstyled }) => {
  const meta = useFormMeta();
  return (
    <>
      {meta.isLoading && (
        <p role="status" className={!unstyled ? "sf-helper" : undefined}>
          Loading default values...
        </p>
      )}
      {meta.defaultValuesError && (
        <p role="alert" className={!unstyled ? "sf-error" : undefined}>
          {meta.defaultValuesError.message}
        </p>
      )}
    </>
  );
};

const ActionButtons: React.FC<{
  submitLabel: string;
  showResetButton: boolean;
  resetLabel: string;
  showCancelButton: boolean;
  cancelLabel: string;
  showRetryButton: boolean;
  retryLabel: string;
  hasSubmitError: boolean;
  onReset: () => void;
  onCancel: () => void;
  onRetry: () => void;
}> = ({
  submitLabel,
  showResetButton,
  resetLabel,
  showCancelButton,
  cancelLabel,
  showRetryButton,
  retryLabel,
  hasSubmitError,
  onReset,
  onCancel,
  onRetry,
}) => {
  const meta = useFormMeta();
  return (
    <>
      {showResetButton && (
        <button type="button" onClick={onReset} disabled={meta.isSubmitting}>
          {resetLabel}
        </button>
      )}
      {showCancelButton && meta.isSubmitting && (
        <button type="button" onClick={onCancel}>
          {cancelLabel}
        </button>
      )}
      {showRetryButton && !meta.isSubmitting && (hasSubmitError || meta.isCancelled) && (
        <button type="button" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
      <SubmitButton label={submitLabel} />
    </>
  );
};

/**
 * Full-featured schema-driven form backed by the internal form store.
 * Supports multi-step flows, conditional rules, computed fields, draft recovery,
 * undo/redo history, dependent clearing, security policies, payload shaping,
 * external store config (async defaults, resolvers, concurrency, criteriaMode),
 * server error mapping, reset/cancel/retry controls, and optional FormDevTools.
 */
const DynamicForm: React.FC<DynamicFormProps> = ({
  store: externalStore,
  storeRef,
  schema,
  draft,
  history,
  historyOptions,
  sources,
  customFields,
  initialValues,
  defaultValues,
  values,
  enableReinitialize,
  onSubmit,
  onError,
  onChange,
  onReset,
  serverErrors,
  validationMode = "onBlur",
  reValidateMode,
  criteriaMode,
  submitConcurrency,
  rules,
  validate,
  resolver,
  columns = 2,
  gap = "md",
  layout = "vertical",
  fieldSize,
  submitLabel = "Submit",
  showResetButton = false,
  resetLabel = "Reset",
  showCancelButton = false,
  cancelLabel = "Cancel",
  showRetryButton = false,
  retryLabel = "Retry",
  resetOnSuccess = false,
  submitChangedOnly = false,
  excludeHiddenOnSubmit = true,
  excludeDisabledOnSubmit = false,
  transformPayload,
  securityContext,
  tokens,
  theme,
  themeConfig,
  unstyled = false,
  useDefaultCss = true,
  showArrayControls = false,
  devTools = false,
  customCss,
  customCssId,
  scopedCss,
  styleNonce,
  id,
  "aria-label": ariaLabel,
  className,
}) => {
  // Hooks
  const scopeId = React.useId();
  useManagedDefaultCss({
    id: customCssId,
    customCss,
    autoLoadDefault: useDefaultCss && !unstyled,
  });
  const { resolvedTheme, themeVars } = useResolvedTheme(theme, themeConfig);
  const internalStore = useForm({
    initialValues,
    defaultValues,
    values,
    enableReinitialize,
    validationMode,
    reValidateMode,
    criteriaMode,
    submitConcurrency,
    rules,
    validate,
    resolver,
  });
  const store = externalStore ?? internalStore;
  useImperativeHandle(storeRef, () => store, [store]);
  const normalized = useMemo(() => normalizeSchema(schema), [schema]);
  const recovery = useRecovery(store, normalized.fields, draft, history, historyOptions);

  // State
  const [currentStep, setCurrentStep] = useState(0);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Derived values
  const visibilityByField = useMemo(() => new Map<string, boolean>(), []);
  const disabledByField = useMemo(() => new Map<string, boolean>(), []);
  const totalSteps = normalized.steps?.length || 1;
  const previousNames = React.useRef(new Set<string>());
  useEffect(() => {
    const names = new Set(normalized.fields.map(field => field.name));
    for (const name of previousNames.current) {
      if (names.has(name)) continue;
      store.unregisterField(name);
      visibilityByField.delete(name);
      disabledByField.delete(name);
    }
    previousNames.current = names;
    setCurrentStep(step => Math.min(step, totalSteps - 1));
  }, [store, normalized, totalSteps, visibilityByField, disabledByField]);
  const visibleFields = useMemo(() => {
    if (!normalized.steps || normalized.steps.length === 0) {
      return normalized.fields;
    }
    return normalized.fields.filter(
      (field) => (field.step ?? 0) === currentStep,
    );
  }, [normalized, currentStep]);

  // Event handlers
  const handleReset = () => {
    setSubmitError(null);
    recovery.restoring.current = true;
    try {
      store.reset();
    } finally {
      recovery.restoring.current = false;
    }
    setCurrentStep(0);
    onReset?.();
  };

  const handleFormSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    await store.handleSubmit(async (rawValues, context) => {
      let payload = submitChangedOnly
        ? store.getDirtyValues()
        : { ...rawValues };

      if (excludeHiddenOnSubmit) {
        visibilityByField.forEach((isVisible, fieldName) => {
          if (!isVisible) payload = deleteByPath(payload, fieldName);
        });
      }
      if (excludeDisabledOnSubmit) {
        disabledByField.forEach((isDisabled, fieldName) => {
          if (isDisabled) payload = deleteByPath(payload, fieldName);
        });
      }
      if (transformPayload) {
        payload = transformPayload(payload);
      }

      try {
        await (onSubmit.length >= 2
          ? onSubmit(payload, context)
          : (onSubmit as (v: Record<string, unknown>) => unknown)(payload));
        if (context.signal.aborted) return;
        if (resetOnSuccess) {
          recovery.restoring.current = true;
          try {
            store.reset();
          } finally {
            recovery.restoring.current = false;
          }
        }
        recovery.submitted();
      } catch (err: unknown) {
        if (context.signal.aborted) return;
        const hasFieldErrors =
          err &&
          typeof err === "object" &&
          "fieldErrors" in err &&
          err.fieldErrors;
        if (hasFieldErrors) {
          store.setServerErrors(
            err.fieldErrors as Record<string, string | string[]>,
          );
        } else {
          setSubmitError(
            err instanceof Error ? err.message : "Submission failed",
          );
        }
        throw new HandledSubmitError();
      }
    }, onError);
  };

  // Effects
  useEffect(() => {
    if (serverErrors && Object.keys(serverErrors).length > 0) {
      store.setServerErrors(serverErrors);
    }
  }, [store, serverErrors]);
  useEffect(() => {
    if (!onChange) return;
    return store.subscribeValues(() => {
      onChange(store.getValues());
    });
  }, [store, onChange]);
  useEffect(() => {
    const dependentFields = normalized.fields.filter(
      (field) =>
        field.dependsOn &&
        (field.clearOnParentChange ?? Boolean(field.optionsByParent)),
    );
    const unsubscribers = dependentFields.map((dependentField) => {
      const parentName = dependentField.dependsOn!;
      let previousParentValue = store.getValue(parentName);
      return store.subscribeField(parentName, () => {
        const currentParentValue = store.getValue(parentName);
        if (Object.is(previousParentValue, currentParentValue)) return;
        previousParentValue = currentParentValue;
        // Skip clearing during draft/undo restore or before the user has modified the form.
        if (recovery.restoring.current || !store.isDirty()) return;
        const emptyValue = emptyDependentValue(dependentField);
        store.setValue(dependentField.name, emptyValue, {
          shouldValidate: false,
        });
        store.setError(dependentField.name, undefined);
      });
    });
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [store, normalized]);

  const formLevelError = store.getFormError();

  const formStyle = useMemo(() => {
    const tokenVars = tokensToCssVars(tokens);
    if (!themeVars && !tokenVars) return undefined;
    return { ...themeVars, ...tokenVars };
  }, [themeVars, tokens]);

  // Render
  return (
    <DefaultCssContext.Provider value={useDefaultCss}>
      <OmstackThemeProvider theme={theme} themeConfig={themeConfig}>
      <FormProvider store={store}>
      <form
        id={id}
        data-sf-scope={scopedCss ? scopeId : undefined}
        aria-label={ariaLabel}
        onSubmit={handleFormSubmit}
        noValidate
        data-sf-theme={resolvedTheme}
        style={formStyle}
        className={cn(!unstyled && "sf-form", className)}
      >
        {scopedCss && (
          <style nonce={styleNonce}>{`@scope ([data-sf-scope="${scopeId}"]) { ${scopedCss} }`}</style>
        )}
        <FormStatusBanners unstyled={unstyled} />
        {recovery.controls}
        {normalized.steps && normalized.steps[currentStep] && (
          <div style={{ marginBottom: 16 }}>
            <strong>
              Step {currentStep + 1} of {totalSteps}:{" "}
              {normalized.steps[currentStep].title}
            </strong>
            {normalized.steps[currentStep].description && (
              <p className={!unstyled ? "sf-helper" : undefined}>
                {normalized.steps[currentStep].description}
              </p>
            )}
          </div>
        )}

        <FormLayout
          columns={columns}
          gap={gap}
          layout={layout}
          unstyled={unstyled}
        >
          {visibleFields.map((field) => (
            <DynamicFieldNode
              key={field.name}
              field={field}
              sources={sources}
              customFields={customFields}
              securityContext={securityContext}
              tokens={tokens}
              theme={theme}
              fieldSize={fieldSize}
              unstyled={unstyled}
              showArrayControls={showArrayControls}
              retainRules={Boolean(normalized.steps?.length)}
              onVisibilityChange={(fieldName, isVisible) =>
                visibilityByField.set(fieldName, isVisible)
              }
              onDisabledChange={(fieldName, isDisabled) =>
                disabledByField.set(fieldName, isDisabled)
              }
            />
          ))}
        </FormLayout>

        {(submitError || formLevelError) && (
          <p
            role="alert"
            className={!unstyled ? "sf-error" : undefined}
            style={{ marginTop: 8 }}
          >
            {submitError || formLevelError}
          </p>
        )}

        <FormActions unstyled={unstyled} style={{ ...formStyle, marginTop: 16 }}>
          {currentStep > 0 && (
            <button
              type="button"
              onClick={() => setCurrentStep((step) => step - 1)}
            >
              Previous
            </button>
          )}
          {currentStep < totalSteps - 1 ? (
            <button
              type="button"
              onClick={async () => {
                const isValid = await store.validateForm();
                if (isValid) setCurrentStep((step) => step + 1);
              }}
            >
              Next
            </button>
          ) : (
            <ActionButtons
              submitLabel={submitLabel}
              showResetButton={showResetButton}
              resetLabel={resetLabel}
              showCancelButton={showCancelButton}
              cancelLabel={cancelLabel}
              showRetryButton={showRetryButton}
              retryLabel={retryLabel}
              hasSubmitError={Boolean(submitError)}
              onReset={handleReset}
              onCancel={() => store.cancelSubmit()}
              onRetry={() => {
                setSubmitError(null);
                void store.retrySubmit();
              }}
            />
          )}
        </FormActions>
      </form>
      {devTools && (
        <FormDevTools
          store={store}
          sensitiveFields={normalized.fields.filter(isPrivateField).map(field => field.name)}
          {...(typeof devTools === "object" ? devTools : {})}
        />
      )}
    </FormProvider>
      </OmstackThemeProvider>
    </DefaultCssContext.Provider>
  );
};

/**
 * Lightweight, store-free renderer for JSON field schemas supporting controlled/uncontrolled values,
 * dependent option filtering/clearing, and abortable async validation.
 */
const JsonFormRenderer: React.FC<JsonFormRendererProps> = ({
  schema,
  values = {},
  errors = {},
  onChange,
  onBlur,
  gridCols = 2,
  gap = "md",
  fieldSize,
  className,
  userRoles,
  userPermissions,
  hasPermission,
  fieldMapper,
  tokens,
  theme,
  themeConfig,
  unstyled = false,
  useDefaultCss = true,
}) => {
  // Hooks
  useManagedDefaultCss({ autoLoadDefault: useDefaultCss && !unstyled });
  const { resolvedTheme, themeVars } = useResolvedTheme(theme, themeConfig);
  const rawSchemas = useMemo(() => parseJsonFormSchema(schema), [schema]);
  const [localValues, setLocalValues] = React.useState<Record<string, unknown>>(
    {},
  );
  const [validationErrors, setValidationErrors] = React.useState<
    Record<string, string | undefined>
  >({});
  // Tracks in-flight async validations per field so stale requests can be aborted.
  const pendingValidationsRef = React.useRef(
    new Map<string, AbortController>(),
  );

  // Derived values
  const combinedValues: Record<string, unknown> = {
    ...Object.fromEntries(
      rawSchemas.map((fieldSchema) => [
        fieldSchema.name || fieldSchema.key || fieldSchema.id,
        fieldSchema.value ?? fieldSchema.defaultValue ?? fieldSchema.default,
      ]),
    ),
    ...localValues,
    ...values,
  };

  function validateField(
    fieldName: string,
    rawSchema: JsonFormFieldSchema,
    allValues: Record<string, unknown>,
  ) {
    if (!rawSchema.validation && !rawSchema.required && !rawSchema.rules) return;
    pendingValidationsRef.current.get(fieldName)?.abort();
    const controller = new AbortController();
    pendingValidationsRef.current.set(fieldName, controller);
    const rules = fieldRules(rawSchema);
    validateFieldValue(
      allValues[fieldName],
      { ...rules, required: rawSchema.required ?? rules.required },
      { name: fieldName, values: allValues, signal: controller.signal },
    )
      .catch(() => "Validation failed")
      .then((errorMessage) => {
        if (!controller.signal.aborted) {
          setValidationErrors((prev) => ({
            ...prev,
            [fieldName]: errorMessage,
          }));
        }
      });
  }

  const trackValues = rawSchemas.some(
    (fieldSchema) => fieldSchema.dependsOn || fieldSchema.validation || fieldSchema.required || fieldSchema.rules,
  );

  // Effects
  React.useEffect(
    () => () => {
      pendingValidationsRef.current.forEach((controller) => controller.abort());
    },
    [],
  );

  // Conditional returns
  if (!rawSchemas.length) {
    return null;
  }

  // Render
  return (
    <DefaultCssContext.Provider value={useDefaultCss}>
      <OmstackThemeProvider theme={theme} themeConfig={themeConfig}>
      <FormLayout
        columns={gridCols}
        gap={gap}
        unstyled={unstyled}
        data-sf-theme={resolvedTheme}
        style={themeVars}
        className={cn(!unstyled && "sf-form", className)}
      >
      {rawSchemas.map((rawSchema, index) => {
        const overrides = fieldMapper ? fieldMapper(rawSchema) : undefined;
        const parentValue = rawSchema.dependsOn
          ? combinedValues[rawSchema.dependsOn]
          : undefined;
        const field = mapFieldSchemaToFormFieldProps(
          {
            ...rawSchema,
            required:
              rawSchema.required ?? Boolean(rawSchema.validation?.required ?? rawSchema.rules?.required),
            disabled: rawSchema.disabled || waiting(rawSchema, parentValue),
            options:
              dependentOptions(rawSchema, parentValue) ?? rawSchema.options,
          },
          overrides,
        );
        const fieldName = ("name" in field && field.name) || `field_${index}`;

        let resolvedFieldValue: unknown;
        if (values[fieldName] !== undefined) {
          resolvedFieldValue = values[fieldName];
        } else if (localValues[fieldName] !== undefined) {
          resolvedFieldValue = localValues[fieldName];
        } else if ("value" in field) {
          const isTrackedTextInput =
            trackValues &&
            [
              "text",
              "email",
              "password",
              "url",
              "tel",
              "textarea",
              "number",
            ].includes(field.type);
          const fallbackValue = isTrackedTextInput
            ? (rawSchema.defaultValue ?? rawSchema.default ?? "")
            : undefined;
          resolvedFieldValue = field.value ?? fallbackValue;
        }

        const fieldError =
          errors[fieldName] !== undefined
            ? errors[fieldName]
            : (validationErrors[fieldName] ??
              ("error" in field ? field.error : undefined));

        const handleFieldChange = (valueOrEvent: unknown) => {
          let newValue = valueOrEvent;
          if (
            valueOrEvent &&
            typeof valueOrEvent === "object" &&
            "target" in valueOrEvent &&
            (valueOrEvent as { target?: HTMLInputElement }).target
          ) {
            const target = (valueOrEvent as { target: HTMLInputElement })
              .target;
            newValue =
              target.type === "checkbox" ? target.checked : target.value;
          }

          const patch: Record<string, unknown> = { [fieldName]: newValue };
          // Breadth-first clear of any descendant fields configured with clearOnParentChange.
          if (!Object.is(combinedValues[fieldName], newValue)) {
            const parentQueue = [fieldName];
            for (const parentName of parentQueue) {
              for (const candidate of rawSchemas) {
                const shouldClear =
                  candidate.name &&
                  candidate.dependsOn === parentName &&
                  (candidate.clearOnParentChange ??
                    Boolean(candidate.optionsByParent)) &&
                  !(candidate.name in patch);
                if (!shouldClear) continue;
                patch[candidate.name!] = emptyDependentValue(candidate);
                parentQueue.push(candidate.name!);
                pendingValidationsRef.current.get(candidate.name!)?.abort();
                setValidationErrors((prev) => ({
                  ...prev,
                  [candidate.name!]: undefined,
                }));
              }
            }
          }

          if (trackValues) {
            setLocalValues((prev) => ({ ...prev, ...patch }));
          }
          for (const [patchedName, patchedValue] of Object.entries(patch)) {
            onChange?.(patchedName, patchedValue);
          }
          if (validationErrors[fieldName]) {
            validateField(fieldName, rawSchema, {
              ...combinedValues,
              ...patch,
            });
          }
          if ("onChange" in field && typeof field.onChange === "function") {
            (field.onChange as (val: unknown) => void)(valueOrEvent);
          }
        };

        const handleFieldBlur = () => {
          validateField(fieldName, rawSchema, combinedValues);
          onBlur?.(fieldName);
        };

        if (field.type === "hidden") {
          return (
            <FormField
              key={field.id || fieldName}
              {...field}
              name={fieldName}
              value={resolvedFieldValue as string | number | undefined}
            />
          );
        }

        return (
          <FormItem
            key={field.id || fieldName}
            colSpan={rawSchema.colSpan}
            className={rawSchema.wrapperClassName}
          >
            <FormField
              {...(field as any)}
              name={fieldName}
              value={resolvedFieldValue}
              error={fieldError}
              fieldSize={field.fieldSize ?? fieldSize}
              tokens={field.tokens ?? tokens}
              theme={field.theme ?? theme}
              unstyled={field.unstyled ?? unstyled}
              onChange={handleFieldChange}
              onBlur={handleFieldBlur}
              userRoles={userRoles ?? field.userRoles}
              userPermissions={userPermissions ?? field.userPermissions}
              hasPermission={hasPermission ?? field.hasPermission}
            />
          </FormItem>
        );
      })}
      </FormLayout>
      </OmstackThemeProvider>
    </DefaultCssContext.Provider>
  );
};

// Export
export {
  parseJsonFormSchema,
  normalizeJsonFieldType,
  mapFieldSchemaToFormFieldProps,
  mapJsonToFormFields,
  type JsonFieldType,
  type JsonFormFieldSchema,
  type JsonFormSchema,
} from "./formMapper";
export {
  normalizeSchema,
  normalizeFieldType,
  humanizeFieldName,
  detectCyclicDependencies,
  diffSchemas,
  patchSchema,
  registerSource,
  getRegisteredSource,
  registerFormTemplate,
  getFormTemplate,
} from "./formMapper";
export {
  evaluateRule,
  evaluateComputed,
  extractRuleDependencies,
} from "./formRules";
export type {
  DeclarativeRule,
  ComputedRule,
  DataSourceConfig,
  SchemaField,
  VersionedSchema,
  JsonSchemaInput,
  SchemaPatchOp,
  DynamicFormProps,
} from "../types";
export { FormBuilder, type FormBuilderProps } from "./FormBuilder";
export type { DraftConfig } from "./formRecovery";
export type { FieldConfig } from "./formRules";
export {
  fromJsonSchema,
  isStandardJsonSchema,
  type StandardJsonSchema,
} from "./jsonSchemaConverter";
export { DynamicForm, JsonFormRenderer };
