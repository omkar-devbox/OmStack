// Internal imports
import { deleteByPath, getByPath, setByPath } from "../utils/helpers";
import {
  validateFieldAll,
  validateFieldValue,
  type FieldValidationRules,
  type FormValidator,
  type ValidationMode,
  type ValidationResolver,
} from "../validation/validators";
import {
  type FieldPath,
  type FieldPathValue,
} from "./pathTypes";

// Types
export interface FieldSnapshot<V = unknown> {
  value: V;
  error: string | undefined;
  errors?: string[];
  touched: boolean;
  dirty: boolean;
}

export interface FormMetaSnapshot {
  isSubmitting: boolean;
  isSubmitted: boolean;
  isValid: boolean;
  isDirty: boolean;
  isLoading: boolean;
  isCancelled: boolean;
  defaultValuesError: Error | undefined;
  submitCount: number;
}

export type SubmitConcurrency = "ignore" | "cancelPrevious";

export interface SubmissionRecord {
  id: number;
  timestamp: number;
  status: "success" | "error" | "cancelled";
  errors?: Record<string, string>;
}

export interface SubmitContext {
  signal: AbortSignal;
}

export type CriteriaMode = "firstError" | "all";

export interface ResetOptions {
  keepDirty?: boolean;
  keepTouched?: boolean;
  keepErrors?: boolean;
  keepValues?: boolean;
}

export interface FormStoreConfig<
  TValues extends Record<string, any> = Record<string, unknown>,
> {
  initialValues?: TValues;
  defaultValues?: TValues | (() => Promise<TValues>);
  deferAsyncDefaults?: boolean;
  values?: TValues;
  enableReinitialize?: boolean;
  validationMode?: ValidationMode;
  reValidateMode?: ValidationMode;
  criteriaMode?: CriteriaMode;
  resetOnSuccess?: boolean;
  submitConcurrency?: SubmitConcurrency;
  rules?: Record<string, FieldValidationRules>;
  validate?: FormValidator<TValues>;
  resolver?: ValidationResolver<TValues>;
}

/** Handled by the form UI but still a failed submission for the store. */
export class HandledSubmitError extends Error {}

export interface RegisterFieldOptions {
  retainRules?: boolean;
  defaultValue?: unknown;
  rules?: FieldValidationRules;
}

export interface FormStore<
  TValues extends Record<string, any> = Record<string, unknown>,
> {
  /** Registers a field path and optional validation rules/default value. Returns an unregister cleanup function. */
  registerField: <P extends FieldPath<TValues> | (string & {})>(
    name: P,
    options?: RegisterFieldOptions,
  ) => () => void;
  /** Unregisters a field path and cancels any pending debounced or async validation for it. */
  unregisterField: (name: FieldPath<TValues> | (string & {})) => void;
  /** Returns the current value at the given field path. */
  getValue<P extends FieldPath<TValues>>(name: P): FieldPathValue<TValues, P>;
  getValue<V = unknown>(name: string): V;
  /** Returns the current form values object. */
  getValues: () => TValues;
  /** Returns an object containing only the fields currently marked dirty. */
  getDirtyValues: () => Partial<TValues>;
  /** Sets a field value, updates dirty/touched state, notifies subscribers, and optionally triggers validation. */
  setValue<P extends FieldPath<TValues>>(
    name: P,
    value: FieldPathValue<TValues, P>,
    options?: { shouldValidate?: boolean; shouldTouch?: boolean },
  ): void;
  setValue(
    name: string,
    value: unknown,
    options?: { shouldValidate?: boolean; shouldTouch?: boolean },
  ): void;
  /** Replaces all form values from a snapshot, cancels pending validations, clears errors, and recomputes dirty flags. */
  restoreValues: (snapshot: TValues) => void;
  /** Applies a batch of partial field updates and marks each updated path as dirty. */
  setValues: (partial: Partial<TValues> | Record<string, unknown>) => void;
  /** Updates a field's touched status and optionally runs validation based on the configured validation mode. */
  setTouched: (
    name: FieldPath<TValues> | (string & {}),
    isTouched?: boolean,
    shouldValidate?: boolean,
  ) => void;
  /** Returns whether the given field (or any field if omitted) differs from its initial value. */
  isDirty: (name?: FieldPath<TValues> | (string & {})) => boolean;
  /** Returns whether the given field (or any field if omitted) has been touched. */
  isTouched: (name?: FieldPath<TValues> | (string & {})) => boolean;
  /** Returns the primary (first) error message for a field, if any. */
  getError: (name: FieldPath<TValues> | (string & {})) => string | undefined;
  /** Returns all error messages recorded for a field. */
  getFieldErrors: (name: FieldPath<TValues> | (string & {})) => string[];
  /** Returns the form-level error message stored under the `_form` key, if any. */
  getFormError: () => string | undefined;
  /** Returns a map of field paths to their primary error message. */
  getErrors: () => Record<string, string>;
  /** Sets or clears validation error message(s) for a specific field path. */
  setError: (
    name: FieldPath<TValues> | (string & {}),
    error: string | string[] | undefined,
  ) => void;
  /** Merges server-returned validation errors into the store without removing existing unrelated errors. */
  setServerErrors: (errors: Record<string, string | string[]>) => void;
  /** Clears errors for a specific field path, or all field errors when omitted. */
  clearErrors: (name?: FieldPath<TValues> | (string & {})) => void;
  /** Runs validation rules for a single field and resolves to true if valid (or superseded). */
  validateField: (name: FieldPath<TValues> | (string & {})) => Promise<boolean>;
  /** Runs all field-level and form-level validators/resolvers and resolves to true if no errors remain. */
  validateForm: () => Promise<boolean>;
  /** Resets form state back to initial values (or provided nextInitialValues), honoring selective keep options. */
  reset: (nextInitialValues?: TValues, options?: ResetOptions) => void;
  /** Synchronizes external controlled values into the store and recomputes dirty flags against initial values. */
  syncExternalValues: (nextValues: TValues) => void;
  /** Resets a single field back to its initial value and clears its dirty, touched, and error state. */
  resetField: (name: FieldPath<TValues> | (string & {})) => void;
  /** Invokes the async defaultValues loader (if configured) and merges results while preserving dirty user edits. */
  loadDefaultValues: () => void;
  /** Validates the form and invokes onSubmit (or onError) while tracking concurrency, cancellation, and history. */
  handleSubmit: (
    onSubmit: (values: TValues, context: SubmitContext) => void | Promise<void>,
    onError?: (errors: Record<string, string>) => void,
  ) => Promise<boolean>;
  /** Aborts the currently running submission, records it as cancelled, and updates meta state. */
  cancelSubmit: () => void;
  /** Re-runs the most recent handleSubmit call using the last saved submit/error handlers. */
  retrySubmit: () => Promise<boolean>;
  /** Returns a shallow copy of recorded submission attempts (capped at the latest 50 entries). */
  getSubmissionHistory: () => SubmissionRecord[];
  /** Returns the list of currently registered field paths. */
  getRegisteredFields: () => string[];
  /** Returns a cached snapshot of a field's value, errors, touched, and dirty state for useSyncExternalStore. */
  getFieldSnapshot<P extends FieldPath<TValues>>(
    name: P,
  ): FieldSnapshot<FieldPathValue<TValues, P>>;
  getFieldSnapshot<V = unknown>(name: string): FieldSnapshot<V>;
  /** Returns the current cached form-level metadata snapshot for useSyncExternalStore. */
  getMetaSnapshot: () => FormMetaSnapshot;
  /** Subscribes a listener to state changes for a single field path. Returns an unsubscribe function. */
  subscribeField: (
    name: FieldPath<TValues> | (string & {}),
    listener: () => void,
  ) => () => void;
  /** Subscribes a listener to form-level metadata changes. Returns an unsubscribe function. */
  subscribeMeta: (listener: () => void) => () => void;
  /** Subscribes a listener to any form value update. Returns an unsubscribe function. */
  subscribeValues: (listener: () => void) => () => void;
}

// Helpers
const MAX_SUBMISSION_HISTORY = 50;

/**
 * Normalizes a single error message, message list, or undefined into a
 * filtered array of non-empty error strings.
 */
function normalizeErrorList(
  errorInput: string | string[] | undefined,
): string[] {
  if (Array.isArray(errorInput)) {
    return errorInput.filter(Boolean);
  }
  if (errorInput) {
    return [errorInput];
  }
  return [];
}

/**
 * Returns true when two optional string arrays represent the exact same list
 * of messages in order.
 */
function areStringArraysEqual(
  first: string[] | undefined,
  second: string[],
): boolean {
  if (first === undefined) {
    return second.length === 0;
  }
  if (first.length !== second.length) {
    return false;
  }
  return first.every((value, index) => value === second[index]);
}

/**
 * Creates a standalone, framework-agnostic form store managing values,
 * dirty/touched tracking, field and form-level validation, submission lifecycle,
 * and granular subscriptions compatible with `useSyncExternalStore`.
 *
 * When `config.defaultValues` is an async loader function, loading starts
 * immediately unless `config.deferAsyncDefaults` is true.
 */
export function createFormStore<
  TValues extends Record<string, any> = Record<string, unknown>,
>(config: FormStoreConfig<TValues> = {}): FormStore<TValues> {
  const syncDefaultValues =
    typeof config.defaultValues === "function"
      ? undefined
      : config.defaultValues;
  let initialValues: TValues = {
    ...(syncDefaultValues ?? ({} as TValues)),
    ...(config.initialValues ?? ({} as TValues)),
  };
  let values: TValues = { ...(config.values ?? initialValues) };
  let errors: Record<string, string> = {};
  let errorMessages: Record<string, string[]> = {};
  const touchedSet = new Set<string>();
  const dirtySet = new Set<string>();
  const registeredFields = new Map<string, RegisterFieldOptions>();
  const fieldRules = new Map<string, FieldValidationRules>(
    Object.entries(config.rules ?? {}),
  );

  const validationMode: ValidationMode = config.validationMode ?? "onBlur";
  const reValidateMode: ValidationMode = config.reValidateMode ?? "onChange";
  const criteriaMode: CriteriaMode = config.criteriaMode ?? "firstError";

  let isSubmitting = false;
  let isSubmitted = false;
  let isCancelled = false;
  let isLoading = typeof config.defaultValues === "function";
  let defaultValuesError: Error | undefined;
  let submitCount = 0;
  // Monotonic sequence counters prevent stale async operations from overwriting newer state.
  let asyncDefaultSeq = 0;
  let activeSubmitController: AbortController | null = null;
  let submitSeq = 0;
  const pendingSubmissions = new Map<number, number>();
  let lastSubmitHandlers: {
    onSubmit: (values: TValues, context: SubmitContext) => void | Promise<void>;
    onError?: (errors: Record<string, string>) => void;
  } | null = null;
  const submissionHistory: SubmissionRecord[] = [];

  const fieldListeners = new Map<string, Set<() => void>>();
  const metaListeners = new Set<() => void>();
  const valuesListeners = new Set<() => void>();

  const fieldSnapshotCache = new Map<string, FieldSnapshot>();
  let metaSnapshotCache: FormMetaSnapshot = {
    isSubmitting,
    isSubmitted,
    isValid: true,
    isDirty: false,
    isLoading,
    isCancelled,
    defaultValuesError,
    submitCount,
  };

  const asyncControllers = new Map<string, AbortController>();
  const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
  // Tracks which error keys were produced by form-level validate/resolver so
  // subsequent form validations only clear errors they own.
  const formIssues = new Map<string, string[]>();
  const fieldIssues = new Map<string, string[]>();

  function mergedIssues(name: string) {
    const local = fieldIssues.get(name) ?? [];
    const form = formIssues.get(name) ?? [];
    return criteriaMode === "all"
      ? [...new Set([...local, ...form])]
      : (local.length ? local : form).slice(0, 1);
  }

  function clearIssueSources(name?: string) {
    for (const source of [fieldIssues, formIssues]) {
      if (name === undefined) source.clear();
      else source.delete(name);
    }
  }
  let formValidationSeq = 0;
  let lastResolvedValues: TValues | undefined;

  /** Invalidates a field's cached snapshot and notifies its subscribers. */
  const notifyField = (name: string) => {
    // Delete before invoking listeners so subscribers calling getFieldSnapshot read fresh data.
    fieldSnapshotCache.delete(name);
    const listeners = fieldListeners.get(name);
    if (listeners) {
      listeners.forEach((listener) => listener());
    }
  };

  function notifyPath(name: string) {
    notifyField(name);
    fieldListeners.forEach((_, path) => {
      if (path.startsWith(name + ".") || path.startsWith(name + "[")) notifyField(path);
    });
  }

  function mergeEdits(base: TValues): TValues {
    let result = { ...base };
    dirtySet.forEach(name => {
      result = setByPath(result, name, getByPath(values, name));
    });
    return result;
  }

  function cancelField(name: string) {
    clearTimeout(debounceTimers.get(name));
    debounceTimers.delete(name);
    asyncControllers.get(name)?.abort();
    asyncControllers.delete(name);
  }

  function invalidateValidation() {
    formValidationSeq++;
    lastResolvedValues = undefined;
    debounceTimers.forEach(timer => clearTimeout(timer));
    debounceTimers.clear();
    asyncControllers.forEach(controller => controller.abort());
    asyncControllers.clear();
  }

  /** Rebuilds the cached meta snapshot and notifies meta subscribers only if a flag changed. */
  const notifyMeta = () => {
    const nextValid = Object.keys(errors).length === 0;
    const nextDirty = dirtySet.size > 0;
    // Skip updates when all fields match so useSyncExternalStore keeps referential stability.
    const isUnchanged =
      metaSnapshotCache.isSubmitting === isSubmitting &&
      metaSnapshotCache.isSubmitted === isSubmitted &&
      metaSnapshotCache.isValid === nextValid &&
      metaSnapshotCache.isDirty === nextDirty &&
      metaSnapshotCache.isLoading === isLoading &&
      metaSnapshotCache.isCancelled === isCancelled &&
      metaSnapshotCache.defaultValuesError === defaultValuesError &&
      metaSnapshotCache.submitCount === submitCount;
    if (isUnchanged) {
      return;
    }
    metaSnapshotCache = {
      isSubmitting,
      isSubmitted,
      isValid: nextValid,
      isDirty: nextDirty,
      isLoading,
      isCancelled,
      defaultValuesError,
      submitCount,
    };
    metaListeners.forEach((listener) => listener());
  };

  /** Notifies listeners subscribed to any form value change. */
  const notifyValues = () => {
    valuesListeners.forEach((listener) => listener());
  };

  /** Appends a submission record if this sequence ID has not already been logged. */
  const pushSubmissionRecord = (
    sequenceId: number,
    status: SubmissionRecord["status"],
    submissionErrors?: Record<string, string>,
  ) => {
    const id = pendingSubmissions.get(sequenceId);
    if (id === undefined) return;
    pendingSubmissions.delete(sequenceId);
    const hasErrors =
      submissionErrors !== undefined &&
      Object.keys(submissionErrors).length > 0;
    submissionHistory.push({
      id,
      timestamp: Date.now(),
      status,
      ...(hasErrors ? { errors: { ...submissionErrors } } : {}),
    });
    // Cap history size to bound memory usage in long-lived forms.
    if (submissionHistory.length > MAX_SUBMISSION_HISTORY) {
      submissionHistory.shift();
    }
  };

  /** Updates a field's error entries and notifies subscribers only when the error set changes. */
  const setFieldErrorInternal = (
    name: string,
    messageOrList: string | string[] | undefined,
  ) => {
    const nextList = normalizeErrorList(messageOrList);
    const nextFirst = nextList[0];
    const previousFirst = errors[name];
    const previousList = errorMessages[name];

    if (
      previousFirst === nextFirst &&
      areStringArraysEqual(previousList, nextList)
    ) {
      return;
    }

    if (nextFirst) {
      errors = { ...errors, [name]: nextFirst };
      errorMessages = { ...errorMessages, [name]: nextList };
    } else {
      const nextErrors = { ...errors };
      delete nextErrors[name];
      errors = nextErrors;
      const nextMessages = { ...errorMessages };
      delete nextMessages[name];
      errorMessages = nextMessages;
    }
    notifyField(name);
    notifyMeta();
  };

  function publishFieldIssues(name: string, result?: string | string[]) {
    const issues = normalizeErrorList(result);
    if (issues.length) fieldIssues.set(name, issues);
    else fieldIssues.delete(name);
    setFieldErrorInternal(name, mergedIssues(name));
  }

  /**
   * Executes validation rules for a single field, aborting any in-flight async
   * validation for the same field. Returns true when valid or superseded.
   */
  const runFieldValidation = async (name: string): Promise<boolean> => {
    cancelField(name);
    const rules = fieldRules.get(name);
    if (!rules) {
      publishFieldIssues(name);
      return true;
    }

    const controller = new AbortController();
    asyncControllers.set(name, controller);

    const fieldValue = getByPath(values, name);
    const validationContext = { name, values, signal: controller.signal };

    try {
      const result = criteriaMode === "all"
        ? await validateFieldAll(fieldValue, rules, validationContext)
        : await validateFieldValue(fieldValue, rules, validationContext);
      if (controller.signal.aborted) return true;
      publishFieldIssues(name, result);
      return !result?.length;
    } catch (error) {
      if (controller.signal.aborted) return true;
      throw error;
    } finally {
      if (asyncControllers.get(name) === controller) asyncControllers.delete(name);
    }
  };

  /**
   * Runs form-level `validate` and `resolver` functions against the current
   * values snapshot, merges their errors into `formIssues`, and
   * updates `lastResolvedValues`. Returns true when valid or superseded.
   */
  const runFormValidation = async (): Promise<boolean> => {
    if (!config.validate && !config.resolver) {
      lastResolvedValues = undefined;
      return true;
    }

    const sequenceId = ++formValidationSeq;
    const snapshotValues = values;
    const nextFormErrors: Record<string, string[]> = {};
    let resolvedValues: TValues | undefined;

    if (config.validate) {
      const validateResult = await config.validate(snapshotValues);
      if (sequenceId !== formValidationSeq) {
        return true;
      }
      if (validateResult) {
        for (const [fieldName, rawError] of Object.entries(validateResult)) {
          const errorList = normalizeErrorList(rawError);
          if (errorList.length > 0) {
            nextFormErrors[fieldName] = errorList;
          }
        }
      }
    }

    if (config.resolver) {
      const resolverResult = await config.resolver(snapshotValues);
      if (sequenceId !== formValidationSeq) {
        return true;
      }
      if (resolverResult.values !== undefined) {
        resolvedValues = resolverResult.values;
      }
      for (const [fieldName, rawError] of Object.entries(
        resolverResult.errors,
      )) {
        const errorList = normalizeErrorList(rawError);
        if (errorList.length === 0) {
          continue;
        }
        if (!nextFormErrors[fieldName]) {
          nextFormErrors[fieldName] = errorList;
        } else if (criteriaMode === "all") {
          nextFormErrors[fieldName] = [
            ...nextFormErrors[fieldName],
            ...errorList,
          ];
        }
      }
    }

    const hasFormErrors = Object.keys(nextFormErrors).length > 0;
    lastResolvedValues = hasFormErrors ? undefined : resolvedValues;

    // Keep field and resolver errors separate so completion order cannot erase either.
    const affected = new Set([...formIssues.keys(), ...Object.keys(nextFormErrors)]);
    formIssues.clear();
    for (const [name, messages] of Object.entries(nextFormErrors)) {
      formIssues.set(name, messages);
    }
    for (const name of affected) setFieldErrorInternal(name, mergedIssues(name));
    return !hasFormErrors;
  };

  /** Re-validates any other fields whose rules declare a dependency on `changedName`. */
  const triggerDependents = (changedName: string) => {
    fieldRules.forEach((rules, fieldName) => {
      if (fieldName !== changedName && rules.dependsOn?.includes(changedName)) {
        void runFieldValidation(fieldName);
      }
    });
  };

  const store: FormStore<TValues> = {
    registerField(name, options = {}) {
      registeredFields.set(name, options);
      const rules = options.rules ?? config.rules?.[name];
      if (rules) fieldRules.set(name, rules);
      else fieldRules.delete(name);
      if (
        options.defaultValue !== undefined &&
        getByPath(values, name) === undefined
      ) {
        values = setByPath(values, name, options.defaultValue);
        initialValues = setByPath(initialValues, name, options.defaultValue);
        notifyField(name);
      }
      return () => {
        store.unregisterField(name);
      };
    },

    unregisterField(name) {
      const registration = registeredFields.get(name);
      registeredFields.delete(name);
      cancelField(name);
      if (registration?.retainRules) return;
      const persistent = config.rules?.[name];
      if (persistent) fieldRules.set(name, persistent);
      else fieldRules.delete(name);
      if (registration?.rules || fieldIssues.has(name)) publishFieldIssues(name);
    },

    getValue(name: string): any {
      return getByPath(values, name);
    },

    getValues() {
      return values;
    },

    getDirtyValues() {
      let dirtyValues: Record<string, unknown> = {};
      dirtySet.forEach((name) => {
        dirtyValues = setByPath(dirtyValues, name, getByPath(values, name));
      });
      return dirtyValues as Partial<TValues>;
    },

    setValue(
      name: string,
      value: unknown,
      options: { shouldValidate?: boolean; shouldTouch?: boolean } = {},
    ) {
      const previousValue = getByPath(values, name);
      // Use Object.is so NaN and signed zero (-0/+0) are compared accurately.
      if (Object.is(previousValue, value)) {
        return;
      }

      cancelField(name);
      values = setByPath(values, name, value);
      const initialValue = getByPath(initialValues, name);
      if (Object.is(value, initialValue)) {
        dirtySet.delete(name);
      } else {
        dirtySet.add(name);
      }

      if (options.shouldTouch) {
        touchedSet.add(name);
      }

      notifyPath(name);
      notifyValues();
      notifyMeta();

      const hasFormValidator = Boolean(config.validate || config.resolver);
      const shouldValidateOnChange = validationMode === "onChange";
      const shouldRevalidateAfterSubmit =
        isSubmitted && reValidateMode === "onChange";
      const shouldRevalidateExistingError = Boolean(
        errors[name] && reValidateMode === "onChange",
      );
      const shouldValidate =
        options.shouldValidate ??
        (shouldValidateOnChange ||
          shouldRevalidateAfterSubmit ||
          shouldRevalidateExistingError);

      if (shouldValidate) {
        const rules = fieldRules.get(name);
        const debounceMs = rules?.debounceMs ?? 0;
        if (debounceMs > 0) {
          const previousTimer = debounceTimers.get(name);
          if (previousTimer) {
            clearTimeout(previousTimer);
          }
          debounceTimers.set(
            name,
            setTimeout(() => {
              void runFieldValidation(name);
              if (hasFormValidator) {
                void runFormValidation();
              }
            }, debounceMs),
          );
        } else {
          void runFieldValidation(name);
          if (hasFormValidator) {
            void runFormValidation();
          }
        }
      } else if (
        hasFormValidator &&
        (shouldValidateOnChange || shouldRevalidateAfterSubmit)
      ) {
        void runFormValidation();
      }

      triggerDependents(name);
    },

    restoreValues(snapshot) {
      invalidateValidation();
      values = { ...snapshot };
      errors = {};
      errorMessages = {};
      clearIssueSources();
      fieldSnapshotCache.clear();
      dirtySet.clear();
      const knownFieldNames = new Set([
        ...fieldListeners.keys(),
        ...fieldRules.keys(),
        ...registeredFields.keys(),
      ]);
      knownFieldNames.forEach((name) => {
        if (!Object.is(getByPath(values, name), getByPath(initialValues, name))) {
          dirtySet.add(name);
        }
        notifyField(name);
      });
      notifyValues();
      notifyMeta();
    },

    setValues(partial) {
      let nextValues = values;
      const changedFieldNames: string[] = [];
      for (const [fieldName, fieldValue] of Object.entries(partial)) {
        cancelField(fieldName);
        nextValues = setByPath(nextValues, fieldName, fieldValue);
        dirtySet.add(fieldName);
        changedFieldNames.push(fieldName);
      }
      values = nextValues;
      changedFieldNames.forEach(notifyPath);
      notifyValues();
      notifyMeta();
    },

    setTouched(name, isTouched = true, shouldValidate) {
      if (isTouched) {
        touchedSet.add(name);
      } else {
        touchedSet.delete(name);
      }

      notifyField(name);

      const shouldValidateOnBlur = validationMode === "onBlur";
      const shouldRevalidateOnBlur =
        isSubmitted && reValidateMode === "onBlur";
      const doValidate =
        shouldValidate ?? (shouldValidateOnBlur || shouldRevalidateOnBlur);

      if (doValidate) {
        void runFieldValidation(name);
        if (config.validate || config.resolver) {
          void runFormValidation();
        }
      }
    },

    isDirty(name) {
      if (name) return dirtySet.has(name);
      return dirtySet.size > 0;
    },

    isTouched(name) {
      if (name) return touchedSet.has(name);
      return touchedSet.size > 0;
    },

    getError(name) {
      return errors[name];
    },

    getFieldErrors(name) {
      return errorMessages[name] ?? (errors[name] ? [errors[name]] : []);
    },

    getFormError() {
      return errors._form;
    },

    getErrors() {
      return errors;
    },

    setError(name, error) {
      clearIssueSources(name);
      setFieldErrorInternal(name, error);
    },

    setServerErrors(serverErrors) {
      const nextErrors = { ...errors };
      const nextMessages = { ...errorMessages };
      for (const [name, rawError] of Object.entries(serverErrors)) {
        clearIssueSources(name);
        const errorList = normalizeErrorList(rawError);
        if (errorList.length > 0) {
          nextErrors[name] = errorList[0];
          nextMessages[name] = errorList;
        }
      }
      errors = nextErrors;
      errorMessages = nextMessages;
      for (const name of Object.keys(serverErrors)) {
        notifyField(name);
      }
      notifyMeta();
    },

    clearErrors(name) {
      clearIssueSources(name);
      if (name) {
        setFieldErrorInternal(name, undefined);
      } else {
        const previousKeys = Object.keys(errors);
        errors = {};
        errorMessages = {};
        previousKeys.forEach(notifyField);
        notifyMeta();
      }
    },

    validateField: runFieldValidation,

    async validateForm() {
      const fieldNames = new Set<string>([
        ...registeredFields.keys(),
        ...fieldRules.keys(),
      ]);
      const validatedValues = values;
      const [fieldResults, formValid] = await Promise.all([
        Promise.all(
          Array.from(fieldNames).map((fieldName) =>
            runFieldValidation(fieldName),
          ),
        ),
        runFormValidation(),
      ]);
      return (
        validatedValues === values &&
        fieldResults.every(Boolean) &&
        formValid &&
        Object.keys(errors).length === 0
      );
    },

    reset(nextInitialValues, options = {}) {
      // Invalidate any in-flight async defaultValues load so it does not overwrite the reset state.
      asyncDefaultSeq += 1;
      isLoading = false;
      defaultValuesError = undefined;
      invalidateValidation();
      fieldSnapshotCache.clear();
      if (nextInitialValues) {
        initialValues = { ...nextInitialValues };
      }
      if (!options.keepValues) {
        if (options.keepDirty) {
          values = mergeEdits(initialValues);
        } else {
          values = { ...initialValues };
        }
      }
      const previousErrorKeys = Object.keys(errors);
      if (!options.keepErrors) {
        errors = {};
        errorMessages = {};
        clearIssueSources();
      }
      if (!options.keepTouched) {
        touchedSet.clear();
      }
      if (!options.keepDirty) {
        dirtySet.clear();
      }
      isSubmitted = false;

      const allNames = new Set([
        ...fieldListeners.keys(),
        ...registeredFields.keys(),
        ...previousErrorKeys,
      ]);
      allNames.forEach(notifyField);
      notifyValues();
      notifyMeta();
    },

    syncExternalValues(nextValues) {
      invalidateValidation();
      values = { ...nextValues };
      dirtySet.clear();
      const knownFieldNames = new Set([
        ...fieldListeners.keys(),
        ...fieldRules.keys(),
        ...registeredFields.keys(),
      ]);
      knownFieldNames.forEach((name) => {
        if (!Object.is(getByPath(values, name), getByPath(initialValues, name))) {
          dirtySet.add(name);
        }
        notifyField(name);
      });
      notifyValues();
      notifyMeta();
    },

    resetField(name) {
      cancelField(name);
      formValidationSeq++;
      lastResolvedValues = undefined;
      clearIssueSources(name);
      const initialValue = getByPath(initialValues, name);
      // Delete the key when there is no initial value to avoid leaving explicit `undefined` entries.
      values =
        initialValue === undefined
          ? deleteByPath(values, name)
          : setByPath(values, name, initialValue);
      dirtySet.delete(name);
      touchedSet.delete(name);
      setFieldErrorInternal(name, undefined);
      notifyPath(name);
      notifyValues();
      notifyMeta();
    },

    loadDefaultValues() {
      if (typeof config.defaultValues !== "function") {
        return;
      }
      const sequenceId = ++asyncDefaultSeq;
      const loader = config.defaultValues;
      const load = async () => loader();
      load()
        .then((resolved) => {
          if (sequenceId !== asyncDefaultSeq) {
            return;
          }
          initialValues = {
            ...(resolved ?? ({} as TValues)),
            ...(config.initialValues ?? ({} as TValues)),
          };
          // Preserve edits the user already made while defaults were still loading.
          values = mergeEdits(initialValues);
          isLoading = false;
          defaultValuesError = undefined;
          const namesToNotify = new Set([
            ...fieldListeners.keys(),
            ...registeredFields.keys(),
            ...Object.keys(initialValues),
          ]);
          namesToNotify.forEach(notifyField);
          notifyValues();
          notifyMeta();
        })
        .catch((error: unknown) => {
          if (sequenceId !== asyncDefaultSeq) {
            return;
          }
          isLoading = false;
          defaultValuesError =
            error instanceof Error ? error : new Error(String(error));
          notifyMeta();
        });
    },

    async handleSubmit(onSubmit, onError) {
      lastSubmitHandlers = { onSubmit, onError };
      if (isSubmitting) {
        if (config.submitConcurrency === "cancelPrevious") {
          activeSubmitController?.abort();
        } else {
          return false;
        }
      }

      const sequenceId = ++submitSeq;
      const controller = new AbortController();
      activeSubmitController = controller;
      isSubmitting = true;
      isSubmitted = true;
      isCancelled = false;
      submitCount += 1;
      pendingSubmissions.set(sequenceId, submitCount);
      notifyMeta();

      const wasSuperseded = () =>
        controller.signal.aborted || sequenceId !== submitSeq;

      try {
        const isValid = await store.validateForm();
        if (wasSuperseded()) {
          pushSubmissionRecord(sequenceId, "cancelled");
          return false;
        }
        if (!isValid) {
          pushSubmissionRecord(sequenceId, "error", errors);
          onError?.(errors);
          return false;
        }
        // Prefer transformed values returned by a resolver when validation succeeds.
        await onSubmit(lastResolvedValues ?? values, {
          signal: controller.signal,
        });
        if (wasSuperseded()) {
          pushSubmissionRecord(sequenceId, "cancelled");
          return false;
        }
        pushSubmissionRecord(sequenceId, "success");
        if (config.resetOnSuccess) {
          store.reset();
        }
        return true;
      } catch (error) {
        if (wasSuperseded()) {
          pushSubmissionRecord(sequenceId, "cancelled");
          return false;
        }
        pushSubmissionRecord(sequenceId, "error", errors);
        if (error instanceof HandledSubmitError) return false;
        throw error;
      } finally {
        if (sequenceId === submitSeq) {
          activeSubmitController = null;
          isSubmitting = false;
          notifyMeta();
        }
      }
    },

    cancelSubmit() {
      if (!isSubmitting && !activeSubmitController) {
        return;
      }
      const cancelledSequenceId = submitSeq;
      submitSeq += 1;
      activeSubmitController?.abort();
      activeSubmitController = null;
      isSubmitting = false;
      isCancelled = true;
      pushSubmissionRecord(cancelledSequenceId, "cancelled");
      notifyMeta();
    },

    async retrySubmit() {
      if (!lastSubmitHandlers) {
        return false;
      }
      return store.handleSubmit(
        lastSubmitHandlers.onSubmit,
        lastSubmitHandlers.onError,
      );
    },

    getSubmissionHistory() {
      return [...submissionHistory];
    },

    getRegisteredFields() {
      return Array.from(registeredFields.keys());
    },

    getFieldSnapshot(name: string): FieldSnapshot<any> {
      const cached = fieldSnapshotCache.get(name);
      if (cached) {
        return cached;
      }
      const messages = errorMessages[name];
      const snapshot: FieldSnapshot<any> = {
        value: getByPath(values, name),
        error: errors[name],
        ...(messages && messages.length > 0 ? { errors: messages } : {}),
        touched: touchedSet.has(name),
        dirty: dirtySet.has(name),
      };
      fieldSnapshotCache.set(name, snapshot);
      return snapshot;
    },

    getMetaSnapshot() {
      return metaSnapshotCache;
    },

    subscribeField(name, listener) {
      let listeners = fieldListeners.get(name);
      if (!listeners) {
        listeners = new Set();
        fieldListeners.set(name, listeners);
      }
      listeners.add(listener);
      return () => {
        listeners?.delete(listener);
        if (listeners?.size === 0) {
          fieldListeners.delete(name);
        }
      };
    },

    subscribeMeta(listener) {
      metaListeners.add(listener);
      return () => {
        metaListeners.delete(listener);
      };
    },

    subscribeValues(listener) {
      valuesListeners.add(listener);
      return () => {
        valuesListeners.delete(listener);
      };
    },
  };

  // Defer loading when callers (such as React's useForm) invoke loadDefaultValues inside an effect.
  if (
    typeof config.defaultValues === "function" &&
    !config.deferAsyncDefaults
  ) {
    store.loadDefaultValues();
  }

  return store;
}
