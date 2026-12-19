"use client";

// External imports
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

// Internal imports
import {
  createFormStore,
  type FieldSnapshot,
  type FormMetaSnapshot,
  type FormStore,
  type FormStoreConfig,
  type RegisterFieldOptions,
} from "./formStore";
import {
  type ArrayElement,
  type ArrayPath,
  type FieldPath,
  type FieldPathValue,
} from "./pathTypes";
import { type FieldValidationRules } from "../validation/validators";

// Types
export interface FormProviderProps<
  TValues extends Record<string, any> = Record<string, unknown>,
> {
  store: FormStore<TValues>;
  children: React.ReactNode;
}

export interface UseFieldReturn<V = unknown> extends FieldSnapshot<V> {
  onChange: (value: V) => void;
  onBlur: () => void;
}

export interface UseFieldArrayOptions<
  TValues extends Record<string, any> = Record<string, unknown>,
  TName extends ArrayPath<TValues> | (string & {}) = string,
> {
  name: TName;
  store?: FormStore<TValues>;
  rules?: FieldValidationRules;
}

export type FieldArrayItem<TItem> = (TItem extends Record<string, unknown>
  ? TItem
  : { value: TItem }) & { id: string };

export interface UseFieldArrayReturn<TItem = unknown> {
  fields: Array<FieldArrayItem<TItem>>;
  append: (item: TItem | TItem[]) => void;
  prepend: (item: TItem | TItem[]) => void;
  insert: (index: number, item: TItem | TItem[]) => void;
  remove: (index?: number | number[]) => void;
  swap: (indexA: number, indexB: number) => void;
  move: (from: number, to: number) => void;
  replace: (items: TItem[]) => void;
  update: (index: number, item: TItem) => void;
  error: string | undefined;
}

// Constants
const FormContext = /* @__PURE__ */ createContext<FormStore<any> | null>(null);

// Module-level constants keep referential stability for useSyncExternalStore.
const EMPTY_VALUES: Record<string, unknown> = {};

const NOOP_SUBSCRIBE = () => () => {};

// WeakMaps associate stable React keys with each store instance without leaking memory on GC.
const FIELD_ARRAY_IDS = /* @__PURE__ */ new WeakMap<
  FormStore<any>,
  Map<string, string[]>
>();
const STORE_ARRAY_ID_COUNTERS = /* @__PURE__ */ new WeakMap<
  FormStore<any>,
  number
>();

/** Generates a unique, store-scoped React key for a field array item. */
function nextArrayId(store: FormStore<any>): string {
  const nextCounter = (STORE_ARRAY_ID_COUNTERS.get(store) ?? 0) + 1;
  STORE_ARRAY_ID_COUNTERS.set(store, nextCounter);
  return `sf-item-${nextCounter}`;
}

/** Retrieves (or initializes) the stable ID list for a given array field path. */
function getArrayIdList(store: FormStore<any>, name: string): string[] {
  let idsByField = FIELD_ARRAY_IDS.get(store);
  if (!idsByField) {
    idsByField = new Map();
    FIELD_ARRAY_IDS.set(store, idsByField);
  }
  let ids = idsByField.get(name);
  if (!ids) {
    ids = [];
    idsByField.set(name, ids);
  }
  return ids;
}

/** Ensures the ID list matches the target array length by appending new IDs or truncating. */
function syncArrayIds(
  store: FormStore<any>,
  ids: string[],
  length: number,
): string[] {
  if (ids.length === length) {
    return ids;
  }
  if (ids.length < length) {
    while (ids.length < length) {
      ids.push(nextArrayId(store));
    }
  } else {
    ids.length = length;
  }
  return ids;
}

// Hooks
/**
 * Returns the nearest `FormStore` from `<FormProvider>`.
 * Throws if called outside a `<FormProvider>`.
 */
export function useFormContext<
  TValues extends Record<string, any> = Record<string, unknown>,
>(): FormStore<TValues> {
  const context = useContext(FormContext);

  if (!context) {
    throw new Error("useFormContext must be used inside a <FormProvider>");
  }

  return context as FormStore<TValues>;
}

/**
 * Creates and persists a `FormStore` instance for the lifetime of the component.
 * Handles deferred async default loading, optional reinitialization when
 * `initialValues` changes, and syncing controlled `values`.
 */
export function useForm<
  TValues extends Record<string, any> = Record<string, unknown>,
>(config: FormStoreConfig<TValues> = {}): FormStore<TValues> {
  const storeRef = useRef<FormStore<TValues> | null>(null);
  const previousInitialRef = useRef<TValues | undefined>(config.initialValues);
  const previousValuesRef = useRef<TValues | undefined>(config.values);

  if (!storeRef.current) {
    // Defer async default loading to useEffect so it does not run during render.
    const storeConfig =
      typeof config.defaultValues === "function"
        ? { ...config, deferAsyncDefaults: true }
        : config;
    storeRef.current = createFormStore<TValues>(storeConfig);
  }
  const store = storeRef.current;

  useEffect(() => {
    if (typeof config.defaultValues === "function") {
      store.loadDefaultValues();
    }
  }, [store]);

  useEffect(() => {
    if (
      config.enableReinitialize &&
      config.initialValues !== undefined &&
      !Object.is(previousInitialRef.current, config.initialValues)
    ) {
      previousInitialRef.current = config.initialValues;
      store.reset(config.initialValues);
    }
  }, [store, config.enableReinitialize, config.initialValues]);

  useEffect(() => {
    if (
      config.values !== undefined &&
      !Object.is(previousValuesRef.current, config.values)
    ) {
      previousValuesRef.current = config.values;
      store.syncExternalValues(config.values);
    }
  }, [store, config.values]);

  return store;
}

/**
 * Subscribes a component to a single field path, registers its rules/default value
 * on mount, and returns its snapshot along with `onChange` and `onBlur` handlers.
 */
export function useField<
  TValues extends Record<string, any>,
  TName extends FieldPath<TValues>,
>(
  name: TName,
  options?: RegisterFieldOptions & { store?: FormStore<TValues> },
): UseFieldReturn<FieldPathValue<TValues, TName>>;
export function useField<V = unknown>(
  name: string,
  options?: RegisterFieldOptions & { store?: FormStore<any> },
): UseFieldReturn<V>;
export function useField<V = unknown>(
  name: string,
  options?: RegisterFieldOptions & { store?: FormStore<any> },
): UseFieldReturn<V> {
  const contextStore = useContext(FormContext);
  const store = options?.store ?? contextStore;
  if (!store) {
    throw new Error(
      "useField requires either a store option or <FormProvider>",
    );
  }

  const subscribe = useCallback(
    (listener: () => void) => store.subscribeField(name, listener),
    [store, name],
  );
  const getSnapshot = useCallback(
    () => store.getFieldSnapshot<V>(name),
    [store, name],
  );
  const snapshot: FieldSnapshot<V> = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getSnapshot,
  );
  const onChange = useCallback(
    (value: V) => store.setValue(name, value),
    [store, name],
  );
  const onBlur = useCallback(() => store.setTouched(name, true), [store, name]);

  useEffect(() => {
    store.registerField(name, {
      retainRules: options?.retainRules,
      defaultValue: options?.defaultValue,
      rules: options?.rules,
    });
  }, [store, name, options?.rules, options?.defaultValue, options?.retainRules]);

  useEffect(() => () => store.unregisterField(name), [store, name]);

  // Fall back to defaultValue before the registration effect populates the store.
  const value =
    snapshot.value !== undefined || snapshot.dirty
      ? snapshot.value
      : (options?.defaultValue as V);

  return {
    ...snapshot,
    value,
    onChange,
    onBlur,
  };
}

/**
 * Subscribes to changes across the entire form or a specified list of field paths
 * and returns the latest form values object. Passing an empty array disables subscriptions.
 */
export function useWatch<
  TValues extends Record<string, any> = Record<string, unknown>,
>(
  names?: Array<FieldPath<TValues> | (string & {})>,
  explicitStore?: FormStore<TValues>,
): TValues {
  const contextStore = useContext(FormContext) as FormStore<TValues> | null;
  const store = explicitStore ?? contextStore;
  if (!store) {
    throw new Error("useWatch requires either a store or <FormProvider>");
  }

  const isEmptyList = Array.isArray(names) && names.length === 0;
  // Join names into a string key so inline array literals do not force re-subscription every render.
  const namesKey = names?.join(",");

  const subscribe = useCallback(
    (listener: () => void) => {
      if (isEmptyList) {
        return NOOP_SUBSCRIBE();
      }
      if (names && names.length > 0) {
        const unsubscribers = names.map((fieldName) =>
          store.subscribeField(fieldName, listener),
        );
        return () => {
          unsubscribers.forEach((unsubscribe) => unsubscribe());
        };
      }
      return store.subscribeValues(listener);
    },
    [store, isEmptyList, namesKey],
  );
  const getSnapshot = useCallback(
    () => (isEmptyList ? (EMPTY_VALUES as TValues) : store.getValues()),
    [store, isEmptyList],
  );

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Subscribes to form-level metadata (validity, dirty, submitting, loading, etc.)
 * without re-rendering on individual field value changes that leave meta flags intact.
 */
export function useFormMeta(explicitStore?: FormStore<any>): FormMetaSnapshot {
  const contextStore = useContext(FormContext);
  const store = explicitStore ?? contextStore;
  if (!store) {
    throw new Error("useFormMeta requires either a store or <FormProvider>");
  }

  const subscribe = useCallback(
    (listener: () => void) => store.subscribeMeta(listener),
    [store],
  );
  const getSnapshot = useCallback(() => store.getMetaSnapshot(), [store]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * Manages a dynamic array field with stable per-item `id` keys for React rendering
 * and helper mutations (`append`, `prepend`, `insert`, `remove`, `swap`, `move`, `replace`, `update`).
 */
export function useFieldArray<
  TValues extends Record<string, any> = Record<string, unknown>,
  TName extends ArrayPath<TValues> | (string & {}) = string,
  TItem = ArrayElement<FieldPathValue<TValues, TName & string>>,
>(
  options: UseFieldArrayOptions<TValues, TName>,
): UseFieldArrayReturn<TItem> {
  const { name, store: explicitStore, rules } = options;
  const contextStore = useContext(FormContext) as FormStore<TValues> | null;
  const store = explicitStore ?? contextStore;
  if (!store) {
    throw new Error(
      "useFieldArray requires either a store option or <FormProvider>",
    );
  }

  const subscribe = useCallback(
    (listener: () => void) => store.subscribeField(name, listener),
    [store, name],
  );
  const getSnapshot = useCallback(
    () => store.getFieldSnapshot<TItem[]>(name),
    [store, name],
  );
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    store.registerField(name, { rules });
  }, [store, name, rules]);
  useEffect(() => () => store.unregisterField(name), [store, name]);

  const rawItems = Array.isArray(snapshot.value) ? snapshot.value : [];
  const ids = syncArrayIds(store, getArrayIdList(store, name), rawItems.length);

  const fields = useMemo(
    () =>
      rawItems.map((item, index) => {
        const id = ids[index] ?? nextArrayId(store);
        const isPlainObject =
          typeof item === "object" && item !== null && !Array.isArray(item);
        if (isPlainObject) {
          return {
            ...(item as Record<string, unknown>),
            id,
          } as unknown as FieldArrayItem<TItem>;
        }
        // Primitive/array elements cannot carry an `id` property directly, so wrap them.
        return { value: item, id } as unknown as FieldArrayItem<TItem>;
      }),
    [rawItems, ids],
  );

  const getCurrentItems = useCallback((): TItem[] => {
    const storedValue = store.getValue<TItem[]>(name);
    return Array.isArray(storedValue) ? [...storedValue] : [];
  }, [store, name]);

  const commit = useCallback(
    (nextItems: TItem[]) => {
      store.setValue(
        name,
        nextItems as FieldPathValue<TValues, TName & string>,
        { shouldTouch: true },
      );
    },
    [store, name],
  );

  const append = useCallback(
    (item: TItem | TItem[]) => {
      const currentItems = getCurrentItems();
      const itemsToAdd = Array.isArray(item) ? item : [item];
      const idList = syncArrayIds(
        store,
        getArrayIdList(store, name),
        currentItems.length,
      );
      for (let index = 0; index < itemsToAdd.length; index++) {
        idList.push(nextArrayId(store));
      }
      commit([...currentItems, ...itemsToAdd]);
    },
    [store, name, getCurrentItems, commit],
  );

  const prepend = useCallback(
    (item: TItem | TItem[]) => {
      const currentItems = getCurrentItems();
      const itemsToAdd = Array.isArray(item) ? item : [item];
      const idList = syncArrayIds(
        store,
        getArrayIdList(store, name),
        currentItems.length,
      );
      const newIds = itemsToAdd.map(() => nextArrayId(store));
      idList.unshift(...newIds);
      commit([...itemsToAdd, ...currentItems]);
    },
    [store, name, getCurrentItems, commit],
  );

  const insert = useCallback(
    (index: number, item: TItem | TItem[]) => {
      const currentItems = getCurrentItems();
      const itemsToAdd = Array.isArray(item) ? item : [item];
      const clampedIndex = Math.max(0, Math.min(index, currentItems.length));
      const idList = syncArrayIds(
        store,
        getArrayIdList(store, name),
        currentItems.length,
      );
      idList.splice(clampedIndex, 0, ...itemsToAdd.map(() => nextArrayId(store)));
      const nextItems = [...currentItems];
      nextItems.splice(clampedIndex, 0, ...itemsToAdd);
      commit(nextItems);
    },
    [store, name, getCurrentItems, commit],
  );

  const remove = useCallback(
    (index?: number | number[]) => {
      const currentItems = getCurrentItems();
      const idList = syncArrayIds(
        store,
        getArrayIdList(store, name),
        currentItems.length,
      );
      if (index === undefined) {
        idList.length = 0;
        commit([]);
        return;
      }
      const indicesToRemove = new Set(Array.isArray(index) ? index : [index]);
      const nextItems: TItem[] = [];
      const nextIds: string[] = [];
      for (let currentIndex = 0; currentIndex < currentItems.length; currentIndex++) {
        if (!indicesToRemove.has(currentIndex)) {
          nextItems.push(currentItems[currentIndex]);
          nextIds.push(idList[currentIndex]);
        }
      }
      idList.splice(0, idList.length, ...nextIds);
      commit(nextItems);
    },
    [store, name, getCurrentItems, commit],
  );

  const swap = useCallback(
    (indexA: number, indexB: number) => {
      const currentItems = getCurrentItems();
      const isOutOfBounds =
        indexA < 0 ||
        indexB < 0 ||
        indexA >= currentItems.length ||
        indexB >= currentItems.length;
      if (isOutOfBounds || indexA === indexB) {
        return;
      }
      const idList = syncArrayIds(
        store,
        getArrayIdList(store, name),
        currentItems.length,
      );
      [idList[indexA], idList[indexB]] = [idList[indexB], idList[indexA]];
      const nextItems = [...currentItems];
      [nextItems[indexA], nextItems[indexB]] = [
        nextItems[indexB],
        nextItems[indexA],
      ];
      commit(nextItems);
    },
    [store, name, getCurrentItems, commit],
  );

  const move = useCallback(
    (from: number, to: number) => {
      const currentItems = getCurrentItems();
      const isOutOfBounds =
        from < 0 ||
        to < 0 ||
        from >= currentItems.length ||
        to >= currentItems.length;
      if (isOutOfBounds || from === to) {
        return;
      }
      const idList = syncArrayIds(
        store,
        getArrayIdList(store, name),
        currentItems.length,
      );
      const [movedId] = idList.splice(from, 1);
      idList.splice(to, 0, movedId);
      const nextItems = [...currentItems];
      const [movedItem] = nextItems.splice(from, 1);
      nextItems.splice(to, 0, movedItem);
      commit(nextItems);
    },
    [store, name, getCurrentItems, commit],
  );

  const replace = useCallback(
    (items: TItem[]) => {
      const idList = getArrayIdList(store, name);
      idList.splice(0, idList.length, ...items.map(() => nextArrayId(store)));
      commit([...items]);
    },
    [store, name, commit],
  );

  const update = useCallback(
    (index: number, item: TItem) => {
      const currentItems = getCurrentItems();
      if (index < 0 || index >= currentItems.length) {
        return;
      }
      const nextItems = [...currentItems];
      nextItems[index] = item;
      commit(nextItems);
    },
    [getCurrentItems, commit],
  );

  return {
    fields,
    append,
    prepend,
    insert,
    remove,
    swap,
    move,
    replace,
    update,
    error: snapshot.error,
  };
}

// Component
/**
 * Provides a `FormStore` instance to descendant components via React context.
 */
function FormProvider<
  TValues extends Record<string, any> = Record<string, unknown>,
>({ store, children }: FormProviderProps<TValues>) {
  return <FormContext.Provider value={store}>{children}</FormContext.Provider>;
}

// Export
export {
  createFormStore,
  type CriteriaMode,
  type FieldSnapshot,
  type FormMetaSnapshot,
  type FormStoreConfig,
  type RegisterFieldOptions,
  type ResetOptions,
  type SubmissionRecord,
  type SubmitConcurrency,
  type SubmitContext,
  type FormStore,
} from "./formStore";
export { FormProvider };
export type { FieldPath, FieldPathValue, ArrayPath, ArrayElement };
export type {
  FormValidator,
  ResolverResult,
  ValidationResolver,
} from "../validation/validators";
