"use client";

// External imports
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";

// Internal styles (loaded as raw strings so they are only mounted when explicitly managed)
import structureCss from "./omstack-form.css?raw";
import themeCss from "./theme.css?raw";

// Types
/** Lifecycle state of the library's managed default stylesheet. */
export type DefaultCssStatus = "idle" | "loaded" | "unloaded";

/** Read-only snapshot describing the current default/custom CSS state. */
export interface DefaultCssState {
  status: DefaultCssStatus;
  isDefaultLoaded: boolean;
  customCssCount: number;
  hasCustomCss: boolean;
  activeCustomCssIds: string[];
}

/** Options accepted by the `useDefaultCss` hook. */
export interface UseDefaultCssOptions {
  /** Unique registration key used when multiple components manage custom CSS independently. */
  id?: string;
  /**
   * Custom CSS control:
   * - CSS string: injects a managed `<style>` element and unloads the default CSS.
   * - `true`: marks external custom CSS as active and unloads the default CSS.
   * - `false` / `null` / `undefined` / empty string: disables custom CSS for this owner.
   */
  customCss?: string | boolean | null;
  /** When true, ensures default CSS is loaded if no custom CSS is active. Defaults to true. */
  autoLoadDefault?: boolean;
}

type CssStateListener = () => void;

// Context
/** Controls whether nested components automatically load the default stylesheet when `autoLoadDefault` is omitted. */
export const DefaultCssContext = createContext<boolean>(true);

// Constants
const DEFAULT_CSS_ATTRIBUTE = "data-om-default-css";
const CUSTOM_CSS_ATTRIBUTE = "data-om-custom-css";
const GLOBAL_CUSTOM_CSS_ID = "__global__";
const DEFAULT_CSS_SELECTOR = `style[${DEFAULT_CSS_ATTRIBUTE}="true"]`;
const COMBINED_DEFAULT_CSS = `${structureCss}\n${themeCss}`;

/** Stable server snapshot required by `useSyncExternalStore` during SSR and hydration. */
const SERVER_SNAPSHOT: DefaultCssState = Object.freeze({
  status: "idle",
  isDefaultLoaded: false,
  customCssCount: 0,
  hasCustomCss: false,
  activeCustomCssIds: [],
});

// React warns when `useLayoutEffect` runs on the server; fall back to `useEffect` outside the browser.
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" && typeof document !== "undefined"
    ? useLayoutEffect
    : useEffect;

// Module-level singleton state so all components coordinate around one stylesheet instance.
const activeCustomCssIds = new Set<string>();
const stateListeners = new Set<CssStateListener>();

let currentStatus: DefaultCssStatus = "idle";
let cachedSnapshot: DefaultCssState = createSnapshot();

// Helpers
function isBrowser(): boolean {
  return typeof document !== "undefined" && Boolean(document.head);
}

function createSnapshot(): DefaultCssState {
  const ids = Array.from(activeCustomCssIds);
  const isDefaultLoaded = currentStatus === "loaded";

  return {
    status: currentStatus,
    isDefaultLoaded,
    customCssCount: ids.length,
    hasCustomCss: ids.length > 0,
    activeCustomCssIds: ids,
  };
}

function notifyStateListeners(): void {
  cachedSnapshot = createSnapshot();
  for (const listener of stateListeners) {
    listener();
  }
}

function findDefaultCssElements(): HTMLStyleElement[] {
  if (!isBrowser()) {
    return [];
  }
  return Array.from(document.head.querySelectorAll<HTMLStyleElement>(DEFAULT_CSS_SELECTOR));
}

function findCustomCssElement(id: string): HTMLStyleElement | null {
  if (!isBrowser()) {
    return null;
  }
  const elements = Array.from(
    document.head.querySelectorAll<HTMLStyleElement>(`style[${CUSTOM_CSS_ATTRIBUTE}]`),
  );
  return elements.find((element) => element.getAttribute(CUSTOM_CSS_ATTRIBUTE) === id) ?? null;
}

/**
 * Ensures at most one default `<style>` element exists in `document.head`.
 * Adopts an SSR-rendered stylesheet if present so hydration does not create duplicates.
 */
function ensureSingleDefaultCssElement(existingElements = findDefaultCssElements()): HTMLStyleElement | null {
  if (!isBrowser()) {
    return null;
  }

  if (existingElements.length > 0) {
    const [primaryElement, ...duplicateElements] = existingElements;
    for (const duplicateElement of duplicateElements) {
      duplicateElement.remove();
    }
    if (!primaryElement.textContent) {
      primaryElement.textContent = COMBINED_DEFAULT_CSS;
    }
    return primaryElement;
  }

  const styleElement = document.createElement("style");
  styleElement.setAttribute(DEFAULT_CSS_ATTRIBUTE, "true");
  styleElement.textContent = COMBINED_DEFAULT_CSS;
  document.head.appendChild(styleElement);
  return styleElement;
}

/**
 * Removes every managed default `<style>` element from the DOM.
 * Returns true if at least one element was removed.
 */
function removeDefaultCssElements(): boolean {
  const existingElements = findDefaultCssElements();
  for (const element of existingElements) {
    element.remove();
  }
  return existingElements.length > 0;
}

/**
 * Inserts or updates a managed custom `<style>` element in place.
 * Updating `textContent` avoids tearing down and recreating the tag (prevents flicker).
 */
function upsertCustomCssElement(id: string, cssText: string): void {
  if (!isBrowser()) {
    return;
  }

  const existingElement = findCustomCssElement(id);
  if (existingElement) {
    if (existingElement.textContent !== cssText) {
      existingElement.textContent = cssText;
    }
    return;
  }

  const styleElement = document.createElement("style");
  styleElement.setAttribute(CUSTOM_CSS_ATTRIBUTE, id);
  styleElement.textContent = cssText;
  document.head.appendChild(styleElement);
}

function removeCustomCssElement(id: string): void {
  const existingElement = findCustomCssElement(id);
  if (existingElement) {
    existingElement.remove();
  }
}

function isCustomCssEnabled(customCss: string | boolean | null | undefined): boolean {
  if (customCss === true) {
    return true;
  }
  if (typeof customCss === "string") {
    return customCss.trim().length > 0;
  }
  return false;
}

// Public API
/**
 * Returns the combined default CSS text (`omstack-form.css` + `theme.css`).
 * Useful for inlining `<style data-om-default-css="true">{getDefaultCssText()}</style>` during SSR.
 */
export function getDefaultCssText(): string {
  return COMBINED_DEFAULT_CSS;
}

/** Returns true when at least one custom CSS source is currently registered as active. */
export function hasActiveCustomCss(): boolean {
  return activeCustomCssIds.size > 0;
}

/** Returns true when the managed default CSS `<style>` element is currently mounted in the DOM. */
export function isDefaultCssLoaded(): boolean {
  if (!isBrowser()) {
    return false;
  }
  return findDefaultCssElements().length > 0;
}

/** Returns the cached snapshot of the current CSS loading state. */
export function getDefaultCssState(): DefaultCssState {
  if (!isBrowser()) {
    return SERVER_SNAPSHOT;
  }
  return cachedSnapshot;
}

/**
 * Subscribes to changes in the CSS loading state.
 * Returns an unsubscribe function compatible with `useSyncExternalStore`.
 */
export function subscribeDefaultCss(listener: CssStateListener): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

/**
 * Loads the library's default CSS into `document.head` when no custom CSS is active.
 * Never creates duplicate default `<style>` elements.
 *
 * @returns `true` if the default CSS is mounted in the DOM after the call, `false` otherwise.
 */
export function loadDefaultCss(): boolean {
  if (!isBrowser()) {
    return false;
  }

  // Never reload default CSS while any custom CSS source is active.
  if (activeCustomCssIds.size > 0) {
    return false;
  }

  const elements = findDefaultCssElements();
  const wasLoaded = currentStatus === "loaded" && elements.length === 1;
  ensureSingleDefaultCssElement(elements);
  currentStatus = "loaded";

  if (!wasLoaded) {
    notifyStateListeners();
  }
  return true;
}

/**
 * Completely removes the library's default CSS `<style>` element(s) from the DOM.
 */
export function unloadDefaultCss(): void {
  if (!isBrowser()) {
    return;
  }

  const removedAny = removeDefaultCssElements();
  const statusChanged = currentStatus !== "unloaded";
  currentStatus = "unloaded";

  if (removedAny || statusChanged) {
    notifyStateListeners();
  }
}

/**
 * Registers or updates a custom CSS owner by ID.
 * - When `customCss` is a non-empty string, inserts/updates its `<style>` tag FIRST
 *   and then removes the default CSS to avoid flicker or layout shift.
 * - When `customCss` is `true`, unloads the default CSS without injecting a style tag.
 * - When `customCss` is `false`, `null`, `undefined`, or blank, unregisters this owner
 *   (and reloads default CSS if no other custom CSS owners remain active).
 */
export function registerCustomCss(
  id: string,
  customCss?: string | boolean | null,
): void {
  if (!isCustomCssEnabled(customCss)) {
    unregisterCustomCss(id);
    return;
  }

  const wasAlreadyRegistered = activeCustomCssIds.has(id);
  activeCustomCssIds.add(id);

  if (isBrowser()) {
    // Inject or update custom CSS before removing default CSS to avoid an unstyled frame.
    if (typeof customCss === "string") {
      upsertCustomCssElement(id, customCss);
    } else {
      removeCustomCssElement(id);
    }
    removeDefaultCssElements();
  }

  const statusChanged = currentStatus !== "unloaded";
  currentStatus = "unloaded";

  if (!wasAlreadyRegistered || statusChanged) {
    notifyStateListeners();
  }
}

/**
 * Removes a custom CSS owner by ID.
 * Reloads default CSS BEFORE removing the custom `<style>` element when the last
 * active custom CSS owner is unregistered, preventing flicker or layout shift.
 */
export function unregisterCustomCss(id: string): void {
  const wasRegistered = activeCustomCssIds.delete(id);
  const noCustomCssRemains = activeCustomCssIds.size === 0;
  let statusChanged = false;

  if (isBrowser()) {
    // Reload default CSS before tearing down the last custom stylesheet to prevent an unstyled frame.
    if (noCustomCssRemains) {
      ensureSingleDefaultCssElement();
      statusChanged = currentStatus !== "loaded";
      currentStatus = "loaded";
    }
    removeCustomCssElement(id);
  } else if (noCustomCssRemains && currentStatus !== "idle") {
    currentStatus = "idle";
    statusChanged = true;
  }

  if (wasRegistered || statusChanged) {
    notifyStateListeners();
  }
}

/**
 * Convenience helper to enable or disable an external custom CSS flag globally
 * (or under a specific owner ID) without injecting a `<style>` element.
 */
export function setCustomCssActive(
  isActive: boolean,
  id: string = GLOBAL_CUSTOM_CSS_ID,
): void {
  if (isActive) {
    registerCustomCss(id, true);
  } else {
    unregisterCustomCss(id);
  }
}

/**
 * Resets all managed CSS state and removes managed `<style>` elements from the DOM.
 * Intended for tests and full application teardown.
 */
export function resetDefaultCssManager(): void {
  if (isBrowser()) {
    removeDefaultCssElements();
    const customElements = Array.from(
      document.head.querySelectorAll<HTMLStyleElement>(`style[${CUSTOM_CSS_ATTRIBUTE}]`),
    );
    for (const element of customElements) {
      element.remove();
    }
  }

  activeCustomCssIds.clear();
  currentStatus = "idle";
  notifyStateListeners();
}

// React Hook
/**
 * React hook that manages dynamic default CSS loading and unloading for a component.
 * Uses `useLayoutEffect` on the client so stylesheet swaps happen before browser paint,
 * and falls back to `useEffect` on the server to preserve SSR compatibility.
 */
export function useDefaultCss(options: UseDefaultCssOptions = {}): DefaultCssState {
  const generatedId = useId();
  const contextDefaultCss = useContext(DefaultCssContext);
  const ownerId = options.id ?? `om-css-${generatedId}`;
  const customCss = options.customCss;
  const autoLoadDefault = options.autoLoadDefault ?? contextDefaultCss;
  const isCustomActive = isCustomCssEnabled(customCss);

  useIsomorphicLayoutEffect(() => {
    if (isCustomActive) {
      registerCustomCss(ownerId, customCss);
      return;
    }

    // Remove this owner's custom CSS if it was previously registered.
    if (activeCustomCssIds.has(ownerId)) {
      unregisterCustomCss(ownerId);
      return;
    }

    if (autoLoadDefault) {
      loadDefaultCss();
    }
  }, [ownerId, customCss, isCustomActive, autoLoadDefault]);

  useIsomorphicLayoutEffect(() => {
    return () => {
      if (activeCustomCssIds.has(ownerId)) {
        unregisterCustomCss(ownerId);
      }
    };
  }, [ownerId]);

  return useSyncExternalStore(
    subscribeDefaultCss,
    getDefaultCssState,
    () => SERVER_SNAPSHOT,
  );
}
