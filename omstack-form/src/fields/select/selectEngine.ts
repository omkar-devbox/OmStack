"use client";

// External imports
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

// Internal imports
import {
  type FlattenedSelectItem,
  type ActionMeta,
  type InputActionType,
  type LoadOptionsResponse,
  type SelectProps,
} from "../../types";
import { getByPath } from "../../utils/helpers";

// Types
export interface LruCache<V> {
  get: (key: string) => V | undefined;
  set: (key: string, value: V) => void;
  has: (key: string) => boolean;
  clear: () => void;
  size: () => number;
}

export interface VirtualRange {
  startIndex: number;
  endIndex: number;
  totalHeight: number;
  offsetTop: number;
  itemOffsets: number[];
  itemHeights: number[];
}

// Helpers

/**
 * Creates a bounded least-recently-used cache backed by a Map.
 * Relies on Map insertion order: oldest entries sit at the front and
 * accessed/updated entries are moved to the back.
 */
export function createLruCache<V>(maxEntries = 50): LruCache<V> {
  const entries = new Map<string, V>();

  return {
    get(key) {
      if (!entries.has(key)) return undefined;
      const cachedValue = entries.get(key) as V;
      // Delete and re-insert so this key becomes the most recently used entry.
      entries.delete(key);
      entries.set(key, cachedValue);
      return cachedValue;
    },

    set(key, value) {
      if (entries.has(key)) {
        entries.delete(key);
      } else if (entries.size >= maxEntries) {
        const oldestKey = entries.keys().next().value;
        if (oldestKey !== undefined) {
          entries.delete(oldestKey);
        }
      }
      entries.set(key, value);
    },

    has(key) {
      return entries.has(key);
    },

    clear() {
      entries.clear();
    },

    size() {
      return entries.size;
    },
  };
}

/**
 * Computes the visible slice and layout offsets for a virtualized select list.
 * Uses an O(1) calculation for uniform fixed heights and falls back to prefix
 * sums + binary search when dynamic heights or measured overrides exist.
 */
export function computeVirtualRange<T>(params: {
  items: FlattenedSelectItem<T>[];
  scrollTop: number;
  viewportHeight: number;
  itemHeight:
    | number
    | ((index: number, item: FlattenedSelectItem<T>) => number);
  measuredHeights?: Map<number, number>;
  overscan?: number;
}): VirtualRange {
  const {
    items,
    scrollTop,
    viewportHeight,
    itemHeight,
    measuredHeights,
    overscan = 5,
  } = params;

  const itemCount = items.length;
  if (itemCount === 0) {
    return {
      startIndex: 0,
      endIndex: -1,
      totalHeight: 0,
      offsetTop: 0,
      itemOffsets: [],
      itemHeights: [],
    };
  }

  // Fast O(1) path when every row shares the same fixed height
  const hasUniformHeight =
    typeof itemHeight === "number" &&
    (!measuredHeights || measuredHeights.size === 0);
  if (hasUniformHeight) {
    const totalHeight = itemCount * itemHeight;
    const firstVisibleIndex = Math.floor(scrollTop / itemHeight);
    const visibleCount = Math.ceil(viewportHeight / itemHeight);
    const startIndex = Math.max(0, firstVisibleIndex - overscan);
    const endIndex = Math.min(
      itemCount - 1,
      firstVisibleIndex + visibleCount + overscan,
    );
    const offsetTop = startIndex * itemHeight;

    const itemOffsets: number[] = [];
    const itemHeights: number[] = [];
    for (let index = startIndex; index <= endIndex; index++) {
      itemOffsets.push(index * itemHeight);
      itemHeights.push(itemHeight);
    }

    return {
      startIndex,
      endIndex,
      totalHeight,
      offsetTop,
      itemOffsets,
      itemHeights,
    };
  }

  // Dynamic height path: build prefix offsets, then binary search the viewport start
  const offsets = new Array<number>(itemCount);
  const heights = new Array<number>(itemCount);
  let runningOffset = 0;

  for (let index = 0; index < itemCount; index++) {
    offsets[index] = runningOffset;
    const measuredHeight = measuredHeights?.get(index);
    let resolvedHeight: number;
    if (measuredHeight !== undefined) {
      resolvedHeight = measuredHeight;
    } else if (typeof itemHeight === "function") {
      resolvedHeight = itemHeight(index, items[index]);
    } else {
      resolvedHeight = itemHeight;
    }
    heights[index] = resolvedHeight;
    runningOffset += resolvedHeight;
  }

  const totalHeight = runningOffset;

  // Binary search for the first item whose bottom extends past `scrollTop`
  let low = 0;
  let high = itemCount - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (offsets[mid] + heights[mid] <= scrollTop) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }

  const firstVisibleIndex = low;
  const startIndex = Math.max(0, firstVisibleIndex - overscan);

  let lastVisibleIndex = firstVisibleIndex;
  const viewportBottom = scrollTop + viewportHeight;
  while (
    lastVisibleIndex < itemCount - 1 &&
    offsets[lastVisibleIndex] < viewportBottom
  ) {
    lastVisibleIndex++;
  }
  const endIndex = Math.min(itemCount - 1, lastVisibleIndex + overscan);

  return {
    startIndex,
    endIndex,
    totalHeight,
    offsetTop: offsets[startIndex] ?? 0,
    itemOffsets: offsets.slice(startIndex, endIndex + 1),
    itemHeights: heights.slice(startIndex, endIndex + 1),
  };
}

/**
 * Interleaves group heading items before consecutive options sharing the same
 * non-empty group string so the renderer and virtualizer can iterate a flat list.
 */
export function flattenGroupedOptions<T>(
  options: T[],
  groupKey = "group",
): FlattenedSelectItem<T>[] {
  const flattened: FlattenedSelectItem<T>[] = [];
  let previousGroup: string | undefined;

  for (let index = 0; index < options.length; index++) {
    const option = options[index];
    const rawGroup =
      option && typeof option === "object"
        ? (option as Record<string, unknown>)[groupKey]
        : undefined;
    const groupLabel =
      typeof rawGroup === "string" && rawGroup.length > 0
        ? rawGroup
        : undefined;

    if (groupLabel && groupLabel !== previousGroup) {
      flattened.push({
        kind: "group",
        group: groupLabel,
        key: `group-${groupLabel}-${index}`,
      });
      previousGroup = groupLabel;
    }

    flattened.push({
      kind: "option",
      option,
      optionIndex: index,
      key: `opt-${index}`,
    });
  }

  return flattened;
}

/**
 * Removes Unicode combining diacritical marks so accent-insensitive search
 * matches characters like "é" with "e".
 */
function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Normalizes array or structured responses from `loadOptions` into a consistent shape.
 */
function normalizeResponse<T>(
  raw: LoadOptionsResponse<T> | T[],
  adapter?: (raw: unknown) => LoadOptionsResponse<T>,
): LoadOptionsResponse<T> {
  if (adapter) return adapter(raw);
  if (Array.isArray(raw)) {
    return { options: raw, hasMore: false };
  }
  return {
    options: Array.isArray(raw?.options) ? raw.options : [],
    hasMore: Boolean(raw?.hasMore),
    total: raw?.total,
    nextCursor: raw?.nextCursor ?? null,
  };
}

/**
 * Appends options whose resolved string keys are not already present in `existing`.
 */
function mergeUniqueOptions<T>(
  existing: T[],
  incoming: T[],
  resolveValue: (option: T) => unknown,
): T[] {
  const seenKeys = new Set(
    existing.map((option) => String(resolveValue(option))),
  );
  const merged = [...existing];
  for (const item of incoming) {
    const key = String(resolveValue(item));
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      merged.push(item);
    }
  }
  return merged;
}

// Hooks

/**
 * Headless state and async-loading engine powering `Select`.
 * Manages controlled/uncontrolled value, menu open state, search filtering,
 * LRU-cached pagination/cursor loading with retry & abort, and option creation.
 */
export function useSelect<T = Record<string, unknown>>(props: SelectProps<T>) {
  // Props
  const {
    name,
    options: staticOptions = [],
    value,
    defaultValue,
    onChange,
    labelKey = "label",
    valueKey = "value",
    groupKey = "group",
    disabledKey = "disabled",
    fixedKey = "isFixed",
    getOptionLabel: customGetLabel,
    getOptionValue: customGetValue,
    isOptionDisabled: customIsDisabled,
    isOptionFixed: customIsFixed,
    isOptionSelected: customIsSelected,
    isMulti = false,
    isSearchable = false,
    isClearable: rawIsClearable,
    clearable: rawClearable,
    hideSelectedOptions = false,
    inputValue: controlledInputValue,
    defaultInputValue = "",
    onInputChange,
    ignoreCase = true,
    ignoreAccents = true,
    searchByValue = false,
    matchFrom = "any",
    filterOption,
    allowCreate: rawAllowCreate = false,
    isCreatable = false,
    onCreateOption,
    isValidNewOption,
    loadOptions,
    defaultOptions,
    responseAdapter,
    paginationMode = "page",
    pageSize = 50,
    searchDebounceMs = 300,
    cacheOptions = true,
    cacheMaxEntries = 50,
    retryCount = 1,
    resolveValueById,
    dependsOnValue,
    menuIsOpen: controlledMenuIsOpen,
    defaultMenuIsOpen = false,
    closeMenuOnSelect: rawCloseMenuOnSelect,
    onMenuOpen,
    onMenuClose,
    disabled = false,
    readOnly = false,
  } = props;

  // Hooks
  const isClearable = rawClearable ?? rawIsClearable ?? true;
  const allowCreate = rawAllowCreate || isCreatable;
  const closeMenuOnSelect = rawCloseMenuOnSelect ?? !isMulti;
  const isAsync = typeof loadOptions === "function";
  const isControlled = value !== undefined;
  const isMenuControlled = controlledMenuIsOpen !== undefined;
  const isInputControlled = controlledInputValue !== undefined;
  const [internalValue, setInternalValue] = useState<unknown>(defaultValue);
  const currentValue = isControlled ? value : internalValue;
  const [internalIsOpen, setInternalIsOpen] = useState(defaultMenuIsOpen);
  const isOpen = isMenuControlled
    ? Boolean(controlledMenuIsOpen)
    : internalIsOpen;
  const [internalSearchTerm, setInternalSearchTerm] =
    useState(defaultInputValue);
  const searchTerm = isInputControlled
    ? (controlledInputValue as string)
    : internalSearchTerm;
  const [debouncedSearch, setDebouncedSearch] = useState(searchTerm);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [lastActionMeta, setLastActionMeta] = useState<ActionMeta<T> | null>(
    null,
  );
  // Async & pagination state
  const [asyncOptions, setAsyncOptions] = useState<T[]>(() =>
    Array.isArray(defaultOptions) ? defaultOptions : [],
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | undefined>(undefined);
  const [page, setPage] = useState(1);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<Error | null>(null);
  const [knownOptions, setKnownOptions] = useState<Map<string, T>>(
    () => new Map(),
  );
  const cacheRef = useRef(
    createLruCache<LoadOptionsResponse<T>>(cacheMaxEntries),
  );
  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const inFlightKeyRef = useRef<string | null>(null);
  const prevDepRef = useRef(dependsOnValue);
  const isOpenRef = useRef(isOpen);
  // Keep ref in sync so `setIsOpen` callbacks always read the latest state.
  isOpenRef.current = isOpen;
  const setIsOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(isOpenRef.current) : next;
      if (resolved === isOpenRef.current) return;
      if (!isMenuControlled) {
        setInternalIsOpen(resolved);
      }
      if (resolved) {
        onMenuOpen?.();
      } else {
        onMenuClose?.();
      }
    },
    [isMenuControlled, onMenuOpen, onMenuClose],
  );
  const setSearchTerm = useCallback(
    (nextValue: string, action: InputActionType = "input-change") => {
      const prevInputValue = searchTerm;
      if (!isInputControlled) {
        setInternalSearchTerm(nextValue);
      }
      if (nextValue !== prevInputValue) {
        onInputChange?.(nextValue, { action, prevInputValue });
      }
    },
    [isInputControlled, searchTerm, onInputChange],
  );
  const resolveLabel = useCallback(
    (opt: T): React.ReactNode => {
      if (customGetLabel) return customGetLabel(opt);
      if (opt && typeof opt === "object") {
        const val = getByPath(opt, labelKey);
        if (val !== undefined && val !== null) return val as React.ReactNode;
      }
      return String(opt ?? "");
    },
    [customGetLabel, labelKey],
  );
  const resolveValue = useCallback(
    (opt: T): unknown => {
      if (customGetValue) return customGetValue(opt);
      if (opt && typeof opt === "object") {
        const val = getByPath(opt, valueKey);
        if (val !== undefined) return val;
      }
      return opt;
    },
    [customGetValue, valueKey],
  );
  const resolveDisabled = useCallback(
    (opt: T): boolean => {
      if (customIsDisabled) return customIsDisabled(opt);
      if (opt && typeof opt === "object") {
        return Boolean((opt as Record<string, unknown>)[disabledKey]);
      }
      return false;
    },
    [customIsDisabled, disabledKey],
  );
  const resolveFixed = useCallback(
    (opt: T): boolean => {
      if (customIsFixed) return customIsFixed(opt);
      if (opt && typeof opt === "object") {
        return Boolean((opt as Record<string, unknown>)[fixedKey]);
      }
      return false;
    },
    [customIsFixed, fixedKey],
  );
  const registerKnown = useCallback(
    (opts: T[]) => {
      if (opts.length === 0) return;
      setKnownOptions((prev) => {
        const next = new Map(prev);
        let changed = false;
        for (const opt of opts) {
          const k = String(resolveValue(opt));
          if (!next.has(k)) {
            next.set(k, opt);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [resolveValue],
  );
  const invalidateRequest = useCallback(() => {
    ++requestSeqRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightKeyRef.current = null;
    setIsLoading(false);
    setIsLoadingMore(false);
  }, []);

  const fetchPage = useCallback(
    async (
      targetPage: number,
      search: string,
      cursorVal: string | null,
      append: boolean,
    ) => {
      if (!loadOptions) return;

      const offset = (targetPage - 1) * pageSize;
      const reqKey = JSON.stringify([search, paginationMode, targetPage, cursorVal, pageSize]);

      if (inFlightKeyRef.current === reqKey) return;

      invalidateRequest();
      if (cacheOptions) {
        const cached = cacheRef.current.get(reqKey);
        if (cached) {
          registerKnown(cached.options);
          setAsyncOptions((prev) =>
            append
              ? mergeUniqueOptions(prev, cached.options, resolveValue)
              : cached.options,
          );
          setHasMore(cached.hasMore);
          setTotal(cached.total);
          setNextCursor(cached.nextCursor ?? null);
          setPage(targetPage);
          setFetchError(null);
          return;
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;
      inFlightKeyRef.current = reqKey;
      // Sequence number prevents an earlier slow response from overwriting newer state.
      const requestSeq = ++requestSeqRef.current;

      setFetchError(null);
      if (append) setIsLoadingMore(true);
      else setIsLoading(true);

      const invokeLoadOptions = (): Promise<LoadOptionsResponse<T> | T[]> => {
        return new Promise((resolve, reject) => {
          let settled = false;
          const callback = (cbResult: LoadOptionsResponse<T> | T[]) => {
            if (!settled) {
              settled = true;
              resolve(cbResult);
            }
          };

          try {
            const maybePromise = loadOptions(
              {
                search,
                page: targetPage,
                pageSize,
                offset: paginationMode === "offset" ? offset : undefined,
                cursor: paginationMode === "cursor" ? cursorVal : undefined,
                signal: controller.signal,
              },
              callback,
            );
            if (
              maybePromise &&
              typeof (maybePromise as Promise<unknown>).then === "function"
            ) {
              (maybePromise as Promise<LoadOptionsResponse<T> | T[]>).then(
                (result) => {
                  if (!settled) {
                    settled = true;
                    resolve(result);
                  }
                },
                (error) => {
                  if (!settled) {
                    settled = true;
                    reject(error);
                  }
                },
              );
            }
          } catch (error) {
            if (!settled) {
              settled = true;
              reject(error);
            }
          }
        });
      };

      let attempts = 0;
      while (attempts <= retryCount) {
        try {
          const raw = await invokeLoadOptions();

          if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
            return;
          }

          const response = normalizeResponse(raw, responseAdapter);
          if (cacheOptions) {
            cacheRef.current.set(reqKey, response);
          }
          registerKnown(response.options);

          setAsyncOptions((prev) =>
            append
              ? mergeUniqueOptions(prev, response.options, resolveValue)
              : response.options,
          );

          setHasMore(response.hasMore);
          setTotal(response.total);
          setNextCursor(response.nextCursor ?? null);
          setPage(targetPage);
          setIsLoading(false);
          setIsLoadingMore(false);
          inFlightKeyRef.current = null;
          return;
        } catch (error) {
          if (controller.signal.aborted || requestSeq !== requestSeqRef.current) {
            return;
          }
          attempts++;
          if (attempts > retryCount) {
            setFetchError(
              error instanceof Error ? error : new Error(String(error)),
            );
            setIsLoading(false);
            setIsLoadingMore(false);
            inFlightKeyRef.current = null;
            return;
          }
        }
      }
    },
    [
      invalidateRequest,
      loadOptions,
      pageSize,
      paginationMode,
      cacheOptions,
      retryCount,
      responseAdapter,
      registerKnown,
      resolveValue,
    ],
  );
  // Load initial options on mount if defaultOptions === true
  const initialLoadedRef = useRef(false);
  const loadNextPage = useCallback(() => {
    if (!isAsync || isLoading || isLoadingMore || !hasMore) return;
    void fetchPage(page + 1, debouncedSearch, nextCursor, true);
  }, [
    isAsync,
    isLoading,
    isLoadingMore,
    hasMore,
    fetchPage,
    page,
    debouncedSearch,
    nextCursor,
  ]);
  const loadPrevPage = useCallback(() => {
    if (!isAsync || isLoading || page <= 1) return;
    void fetchPage(page - 1, debouncedSearch, null, false);
  }, [isAsync, isLoading, page, fetchPage, debouncedSearch]);
  const retry = useCallback(() => {
    void fetchPage(page, debouncedSearch, nextCursor, page > 1);
  }, [fetchPage, page, debouncedSearch, nextCursor]);
  const invalidateCache = useCallback(() => {
    cacheRef.current.clear();
  }, []);
  // Selected value helpers
  const selectedValues = useMemo(() => {
    if (isMulti) {
      return Array.isArray(currentValue) ? currentValue : [];
    }
    return currentValue !== undefined &&
      currentValue !== null &&
      currentValue !== ""
      ? [currentValue]
      : [];
  }, [isMulti, currentValue]);
  const selectedValueSet = useMemo(
    () => new Set(selectedValues.map(String)),
    [selectedValues],
  );
  const selectedOptions = useMemo(() => {
    const pool = isAsync ? asyncOptions : staticOptions;
    return selectedValues.map((val) => {
      const key = String(val);
      return (
        pool.find((o) => String(resolveValue(o)) === key) ??
        knownOptions.get(key) ??
        ({ [labelKey]: key, [valueKey]: val } as T)
      );
    });
  }, [
    selectedValues,
    isAsync,
    asyncOptions,
    staticOptions,
    knownOptions,
    resolveValue,
    labelKey,
    valueKey,
  ]);
  const isOptionSelectedFn = useCallback(
    (opt: T): boolean => {
      if (customIsSelected) {
        return customIsSelected(opt, selectedOptions);
      }
      return selectedValueSet.has(String(resolveValue(opt)));
    },
    [customIsSelected, selectedOptions, selectedValueSet, resolveValue],
  );
  // Filtered options (local search when not async, plus hideSelectedOptions)
  const visibleOptions = useMemo(() => {
    const base = isAsync ? asyncOptions : staticOptions;
    let list = base;

    if (!isAsync && searchTerm.trim() && filterOption !== null) {
      const rawQuery = searchTerm.trim();
      const normalizeForSearch = (input: string) => {
        let normalized = ignoreAccents ? stripAccents(input) : input;
        if (ignoreCase) normalized = normalized.toLowerCase();
        return normalized;
      };
      const normalizedQuery = normalizeForSearch(rawQuery);

      list = list.filter((option) => {
        if (typeof filterOption === "function") {
          return filterOption(option, rawQuery);
        }
        const labelText = normalizeForSearch(
          String(resolveLabel(option) ?? ""),
        );
        const matchesLabel =
          matchFrom === "start"
            ? labelText.startsWith(normalizedQuery)
            : labelText.includes(normalizedQuery);
        if (matchesLabel) return true;
        if (searchByValue) {
          const valueText = normalizeForSearch(
            String(resolveValue(option) ?? ""),
          );
          return matchFrom === "start"
            ? valueText.startsWith(normalizedQuery)
            : valueText.includes(normalizedQuery);
        }
        return false;
      });
    }

    if (hideSelectedOptions) {
      list = list.filter((opt) => !isOptionSelectedFn(opt));
    }

    return list;
  }, [
    isAsync,
    asyncOptions,
    staticOptions,
    searchTerm,
    filterOption,
    ignoreAccents,
    ignoreCase,
    matchFrom,
    searchByValue,
    resolveLabel,
    resolveValue,
    hideSelectedOptions,
    isOptionSelectedFn,
  ]);
  const flattenedItems: FlattenedSelectItem<T>[] = useMemo(
    () => flattenGroupedOptions(visibleOptions, groupKey),
    [visibleOptions, groupKey],
  );
  const canCreate = useMemo(() => {
    if (!allowCreate) return false;
    const trimmed = searchTerm.trim();
    if (!trimmed) return false;
    if (isValidNewOption) {
      const pool = isAsync ? asyncOptions : staticOptions;
      return isValidNewOption(trimmed, selectedOptions, pool);
    }
    return true;
  }, [
    allowCreate,
    searchTerm,
    isValidNewOption,
    isAsync,
    asyncOptions,
    staticOptions,
    selectedOptions,
  ]);
  const commitValue = useCallback(
    (nextVal: unknown, nextOpt: T | T[] | null, actionMeta: ActionMeta<T>) => {
      if (!isControlled) {
        setInternalValue(nextVal);
      }
      setLastActionMeta(actionMeta);
      onChange?.(nextVal, nextOpt, actionMeta);
    },
    [isControlled, onChange],
  );
  const selectOption = useCallback(
    (opt: T, isCreated = false) => {
      if (disabled || readOnly || resolveDisabled(opt)) return;
      const optVal = resolveValue(opt);
      registerKnown([opt]);

      if (isMulti) {
        const alreadySelected = isOptionSelectedFn(opt);
        if (alreadySelected && resolveFixed(opt)) return;

        const nextVals = alreadySelected
          ? selectedValues.filter((value) => String(value) !== String(optVal))
          : [...selectedValues, optVal];
        const nextOpts = alreadySelected
          ? selectedOptions.filter(
              (option) => String(resolveValue(option)) !== String(optVal),
            )
          : [...selectedOptions, opt];

        let action: ActionMeta<T>["action"];
        if (isCreated) {
          action = "create-option";
        } else if (alreadySelected) {
          action = "deselect-option";
        } else {
          action = "select-option";
        }

        commitValue(nextVals, nextOpts, {
          action,
          option: opt,
          removedValue: alreadySelected ? opt : undefined,
          name,
        });
        setSearchTerm("", "set-value");
        if (closeMenuOnSelect) {
          setIsOpen(false);
        }
      } else {
        commitValue(optVal, opt, {
          action: isCreated ? "create-option" : "select-option",
          option: opt,
          name,
        });
        setSearchTerm("", "set-value");
        if (closeMenuOnSelect) {
          setIsOpen(false);
        }
      }
    },
    [
      disabled,
      readOnly,
      resolveDisabled,
      resolveValue,
      registerKnown,
      isMulti,
      isOptionSelectedFn,
      resolveFixed,
      selectedValues,
      selectedOptions,
      commitValue,
      name,
      setSearchTerm,
      closeMenuOnSelect,
      setIsOpen,
    ],
  );
  const handleCreate = useCallback(async () => {
    const trimmed = searchTerm.trim();
    if (!canCreate || !trimmed) return;
    const created = onCreateOption
      ? await onCreateOption(trimmed)
      : ({ [labelKey]: trimmed, [valueKey]: trimmed } as T);
    selectOption(created, true);
  }, [canCreate, searchTerm, onCreateOption, labelKey, valueKey, selectOption]);
  const clearSelection = useCallback(() => {
    if (!isClearable || disabled || readOnly) return;
    if (isMulti) {
      // Fixed options cannot be removed by clearing in multi-select mode.
      const fixedOptions = selectedOptions.filter((option) =>
        resolveFixed(option),
      );
      const fixedValues = fixedOptions.map((option) => resolveValue(option));
      commitValue(fixedValues, fixedOptions, {
        action: "clear",
        name,
      });
    } else {
      commitValue(null, null, {
        action: "clear",
        name,
      });
    }
    setSearchTerm("", "set-value");
  }, [
    isClearable,
    disabled,
    readOnly,
    isMulti,
    selectedOptions,
    resolveFixed,
    resolveValue,
    commitValue,
    name,
    setSearchTerm,
  ]);
  const removeMultiValue = useCallback(
    (
      valToRemove: unknown,
      action: "remove-value" | "pop-value" = "remove-value",
    ) => {
      if (!isMulti || disabled || readOnly) return;
      const targetKey = String(valToRemove);
      const targetOption = selectedOptions.find(
        (option) => String(resolveValue(option)) === targetKey,
      );
      if (targetOption && resolveFixed(targetOption)) return;
      const nextValues = selectedValues.filter(
        (value) => String(value) !== targetKey,
      );
      const nextOptions = selectedOptions.filter(
        (option) => String(resolveValue(option)) !== targetKey,
      );
      commitValue(nextValues, nextOptions, {
        action,
        removedValue: targetOption,
        name,
      });
    },
    [
      isMulti,
      disabled,
      readOnly,
      selectedValues,
      selectedOptions,
      resolveValue,
      resolveFixed,
      commitValue,
      name,
    ],
  );

  // Effects
  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, searchDebounceMs);
    return () => clearTimeout(timer);
  }, [searchTerm, searchDebounceMs]);
  // Reset cache & options when cascading dependency changes
  useEffect(() => {
    if (prevDepRef.current !== dependsOnValue) {
      prevDepRef.current = dependsOnValue;
      invalidateRequest();
      setFetchError(null);
      cacheRef.current.clear();
      setKnownOptions(new Map());
      setAsyncOptions(Array.isArray(defaultOptions) ? defaultOptions : []);
      setPage(1);
      setNextCursor(null);
      setHasMore(false);
    }
  }, [dependsOnValue, defaultOptions, invalidateRequest]);
  // Hydrate selected values by ID if missing from loaded options
  useEffect(() => {
    if (!resolveValueById) return;
    let normalizedValues: unknown[];
    if (isMulti) {
      normalizedValues = Array.isArray(currentValue) ? currentValue : [];
    } else if (
      currentValue !== undefined &&
      currentValue !== null &&
      currentValue !== ""
    ) {
      normalizedValues = [currentValue];
    } else {
      normalizedValues = [];
    }

    const missingValues = normalizedValues.filter(
      (value) => !knownOptions.has(String(value)),
    );
    if (missingValues.length === 0) return;

    const controller = new AbortController();
    resolveValueById(missingValues, controller.signal)
      .then((hydrated) => {
        if (!controller.signal.aborted && Array.isArray(hydrated)) {
          registerKnown(hydrated);
        }
      })
      .catch(() => {
        // Ignore abort/hydration errors
      });

    return () => controller.abort();
  }, [currentValue, isMulti, knownOptions, registerKnown, resolveValueById]);
  useEffect(() => {
    if (isAsync && defaultOptions === true && !initialLoadedRef.current) {
      initialLoadedRef.current = true;
      void fetchPage(1, debouncedSearch, null, false);
    }
  }, [isAsync, defaultOptions, debouncedSearch, fetchPage]);
  // Load initial page when opened or search changes
  useEffect(() => {
    if (!isOpen || !isAsync) return;
    if (
      Array.isArray(defaultOptions) &&
      !debouncedSearch.trim() &&
      asyncOptions.length > 0
    ) {
      return;
    }
    void fetchPage(1, debouncedSearch, null, false);
  }, [isOpen, isAsync, debouncedSearch, dependsOnValue, fetchPage]);
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      inFlightKeyRef.current = null;
      initialLoadedRef.current = false;
    };
  }, []);

  // Return
  return {
    isOpen,
    setIsOpen,
    searchTerm,
    setSearchTerm,
    highlightedIndex,
    setHighlightedIndex,
    isLoading,
    isLoadingMore,
    hasMore,
    total,
    page,
    fetchError,
    isAsync,
    isSearchable,
    isClearable,
    allowCreate,
    canCreate,
    flattenedItems,
    visibleOptions,
    selectedValues,
    selectedValueSet,
    selectedOptions,
    lastActionMeta,
    resolveLabel,
    resolveValue,
    resolveDisabled,
    resolveFixed,
    isOptionSelectedFn,
    selectOption,
    handleCreate,
    clearSelection,
    removeMultiValue,
    loadNextPage,
    loadPrevPage,
    retry,
    invalidateCache,
  };
}
