// External imports
import { type CSSProperties } from "react";

// Internal imports
import {
  type FormThemeTokens,
  type FormFieldStyleConfig,
  type TextFeatures,
  type TextOptions,
} from "../types";

import { characters } from "../validation/validators";
export { characters };

// Types
export type RoleAction = "hide" | "disable" | "readonly";

export interface PermissionRequirement {
  resource: string;
  action?: string;
}

export interface FieldSecurityConfig {
  roles?: string[];
  permissions?: Array<string | PermissionRequirement>;
  permissionResource?: string;
  permissionAction?: string;
  roleAction?: RoleAction;
  userRoles?: string[];
  userPermissions?: Record<string, unknown> | string[];
  hasPermission?: (resource: string, action?: string) => boolean;
}

export interface UserSecurityContext {
  roles?: string[];
  permissions?: Record<string, unknown> | string[] | null;
  hasPermission?: (resource: string, action?: string) => boolean;
}

export interface FieldAccessResult {
  isAllowed: boolean;
  action: "allow" | RoleAction;
}


// Constants
const FORBIDDEN_KEYS = /* @__PURE__ */ new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const MAX_PATH_DEPTH = 32;

// Theme variables
export const TOKEN_VAR_MAP: Record<keyof FormThemeTokens, string> = {
  primaryColor: "--sf-primary",
  primaryHoverColor: "--sf-primary-hover",
  bg: "--sf-bg",
  surfaceBg: "--sf-surface",
  text: "--sf-text",
  mutedText: "--sf-muted",
  borderColor: "--sf-border",
  hoverBorderColor: "--sf-border-hover",
  focusRingColor: "--sf-focus-ring",
  errorColor: "--sf-error",
  errorBg: "--sf-error-bg",
  disabledBg: "--sf-disabled-bg",
  disabledText: "--sf-disabled-text",
  borderRadius: "--sf-radius",
  fontSize: "--sf-font-size",
  fontFamily: "--sf-font-family",
  inputHeight: "--sf-input-height",
  paddingX: "--sf-px",
  paddingY: "--sf-py",
};

// Text options and transformations
const TEXT_OPTION_KEYS = [
  "trimOnBlur",
  "removeExtraSpaces",
  "noSpaces",
  "normalizeUnicode",
  "allowLeadingSpace",
  "allowConsecutiveSpaces",
  "allowSpecialCharacters",
  "trimOnPaste",
  "singleLinePaste",
  "floatingLabel",
  "loading",
  "copyable",
  "pasteable",
  "showOptional",
  "skeleton",
  "editable",
  "selectOnFocus",
  "clearOnEscape",
  "blurOnEnter",
  "focusNextOnEnter",
  "autoFocusNext",
  "hideOnBlur",
  "highlightMatches",
  "inlineAutocomplete",
  "errorTooltip",
  "showMinimum",
  "allowedCharacters",
  "blockedCharacters",
  "tooltip",
  "successMessage",
  "warningMessage",
  "maskChar",
  "keyboardShortcut",
  "locale",
  "debounceMs",
  "showLast",
  "revealMs",
  "warningAt",
  "historySize",
  "suggestions",
  "errors",
  "textCase",
  "allowCharacters",
  "digits",
  "variant",
  "focusEffect",
  "validationStatus",
  "counter",
  "direction",
  "radius",
] as const satisfies readonly (keyof TextOptions)[];

const TEXT_FEATURE_KEYS: readonly string[] = /* @__PURE__ */ (
  TEXT_OPTION_KEYS as readonly string[]
).concat([
    "transform",
    "parser",
    "formatter",
    "transliterate",
    "inputFilter",
    "transformPaste",
    "onValueChange",
    "onDebouncedChange",
    "onValueCommit",
    "onValueTransform",
    "onPressEnter",
    "onEscape",
    "actions",
    "renderSuggestion",
    "loadSuggestions",
    "formatCounter",
    "actionRef",
    "checkAvailability",
  ]);


// Helpers
/** Joins truthy class name strings separated by a single space. */
export function cn(
  ...classes: Array<string | undefined | null | false>
): string {
  let result = "";
  for (let index = 0; index < classes.length; index++) {
    const className = classes[index];
    if (className) {
      result = result ? `${result} ${className}` : className;
    }
  }
  return result;
}

/** Returns false for prototype-polluting object keys (`__proto__`, `constructor`, `prototype`). */
export function isSafeKey(key: string): boolean {
  return !FORBIDDEN_KEYS.has(key);
}

/**
 * Parses a dot/bracket field path (e.g. `items[0].name`) into safe string segments.
 * Throws if the path exceeds `MAX_PATH_DEPTH` or contains a forbidden key.
 */
export function parsePath(path: string): string[] {
  if (!path) return [];
  const normalized = path.replace(/\[(\d+)\]/g, ".$1");
  const segments = normalized.split(".").filter((segment) => segment.length > 0);
  if (segments.length > MAX_PATH_DEPTH) {
    throw new Error(
      `Path exceeds maximum nesting depth (${MAX_PATH_DEPTH}): ${path}`,
    );
  }
  for (let index = 0; index < segments.length; index++) {
    if (!isSafeKey(segments[index])) {
      throw new Error(`Unsafe path segment "${segments[index]}" in path "${path}"`);
    }
  }
  return segments;
}

/**
 * Reads a nested value from `obj` using a dot/bracket path, returning `defaultValue`
 * if the path does not exist or resolves to `undefined`.
 */
export function getByPath<T = unknown>(
  obj: unknown,
  path: string,
  defaultValue?: T,
): T {
  if (obj == null || !path) return defaultValue as T;
  // Fast path for flat top-level keys without parsing.
  if (!path.includes(".") && !path.includes("[")) {
    if (!isSafeKey(path)) return defaultValue as T;
    const record = obj as Record<string, unknown>;
    return (record[path] !== undefined ? record[path] : defaultValue) as T;
  }

  const segments = parsePath(path);
  let current: unknown = obj;
  for (let index = 0; index < segments.length; index++) {
    if (current == null || typeof current !== "object") {
      return defaultValue as T;
    }
    const segment = segments[index];
    current = (current as Record<string, unknown>)[segment];
  }
  return (current !== undefined ? current : defaultValue) as T;
}

/**
 * Immutably sets a value at a dot/bracket path by shallow-cloning only the containers
 * along the path. Missing numeric segments create arrays; other missing segments create objects.
 */
export function setByPath<T extends Record<string, unknown>>(
  obj: T,
  path: string,
  value: unknown,
): T {
  const segments = parsePath(path);
  if (segments.length === 0) return obj;

  const cloneContainer = (
    container: unknown,
    nextSegment: string,
  ): Record<string, unknown> | unknown[] => {
    if (Array.isArray(container)) return container.slice();
    if (container != null && typeof container === "object") {
      return { ...(container as Record<string, unknown>) };
    }
    return /^\d+$/.test(nextSegment) ? [] : {};
  };

  const root = cloneContainer(obj, segments[0]) as Record<string, unknown>;
  let currentContainer: Record<string, unknown> | unknown[] = root;

  for (let index = 0; index < segments.length - 1; index++) {
    const segment = segments[index];
    const nextSegment = segments[index + 1];
    const existing = (currentContainer as Record<string, unknown>)[segment];
    const nextContainer = cloneContainer(existing, nextSegment);
    (currentContainer as Record<string, unknown>)[segment] = nextContainer;
    currentContainer = nextContainer;
  }

  const lastSegment = segments[segments.length - 1];
  (currentContainer as Record<string, unknown>)[lastSegment] = value;
  return root as T;
}

/**
 * Immutably removes a key or splices an array item at a dot/bracket path.
 * Returns the original object unchanged if an intermediate container is missing.
 */
export function deleteByPath<T extends Record<string, unknown>>(
  obj: T,
  path: string,
): T {
  const segments = parsePath(path);
  if (segments.length === 0 || obj == null) return obj;

  if (segments.length === 1) {
    const copy = { ...obj };
    delete copy[segments[0]];
    return copy;
  }

  const root = (Array.isArray(obj) ? [...obj] : { ...obj }) as Record<
    string,
    unknown
  >;
  let currentContainer: Record<string, unknown> = root;
  for (let index = 0; index < segments.length - 1; index++) {
    const segment = segments[index];
    const next = currentContainer[segment];
    if (next == null || typeof next !== "object") return obj;
    const cloned = Array.isArray(next)
      ? [...next]
      : { ...(next as Record<string, unknown>) };
    currentContainer[segment] = cloned;
    currentContainer = cloned as Record<string, unknown>;
  }

  const lastSegment = segments[segments.length - 1];
  if (Array.isArray(currentContainer)) {
    const arrayIndex = Number(lastSegment);
    if (
      Number.isInteger(arrayIndex) &&
      arrayIndex >= 0 &&
      arrayIndex < currentContainer.length
    ) {
      currentContainer.splice(arrayIndex, 1);
    }
  } else {
    delete currentContainer[lastSegment];
  }
  return root as T;
}

/** Expands a flat map of dot/bracket paths into a nested object structure. */
export function unflattenObject(
  flat: Record<string, unknown>,
): Record<string, unknown> {
  let result: Record<string, unknown> = {};
  for (const key of Object.keys(flat)) {
    result = setByPath(result, key, flat[key]);
  }
  return result;
}

/**
 * Fail-closed RBAC evaluation for form fields.
 * If roles or permissions are required and context is missing/unmatched,
 * access is denied with the configured roleAction (defaults to "hide").
 */
export function checkFieldAccess(
  field: FieldSecurityConfig,
  context?: UserSecurityContext,
): FieldAccessResult {
  const roleAction: RoleAction = field.roleAction ?? "hide";

  const activeRoles = field.userRoles ?? context?.roles ?? [];
  const activePermissions =
    field.userPermissions ?? context?.permissions ?? null;
  const permissionChecker = field.hasPermission ?? context?.hasPermission;

  if (field.roles && field.roles.length > 0) {
    const userRoleSet = new Set(
      activeRoles.map((role) => String(role).toLowerCase()),
    );
    const hasRoleMatch = field.roles.some(
      (role) => role === "*" || userRoleSet.has(String(role).toLowerCase()),
    );
    if (!hasRoleMatch) {
      return { isAllowed: false, action: roleAction };
    }
  }

  if (field.permissionResource) {
    const action = field.permissionAction ?? "read";
    if (!permissionChecker || !permissionChecker(field.permissionResource, action)) {
      return { isAllowed: false, action: roleAction };
    }
  }

  if (field.permissions && field.permissions.length > 0) {
    let hasPermissionMatch = false;

    if (permissionChecker) {
      hasPermissionMatch = field.permissions.some((permission) =>
        typeof permission === "string"
          ? permissionChecker(permission) || permissionChecker(permission, "read")
          : permissionChecker(permission.resource, permission.action ?? "read"),
      );
    } else if (activePermissions) {
      hasPermissionMatch = field.permissions.some((permission) => {
        const target =
          typeof permission === "string" ? permission : permission.resource;
        const normalizedTarget = target.toLowerCase();

        if (Array.isArray(activePermissions)) {
          return activePermissions.some(
            (userPermission) =>
              String(userPermission).toLowerCase() === normalizedTarget,
          );
        }
        if (typeof activePermissions === "object") {
          return Object.keys(activePermissions).some(
            (permissionKey) =>
              permissionKey.toLowerCase() === normalizedTarget &&
              Boolean(activePermissions[permissionKey]),
          );
        }
        return false;
      });
    }

    if (!hasPermissionMatch) {
      return { isAllowed: false, action: roleAction };
    }
  }

  return { isAllowed: true, action: "allow" };
}

/** Converts `FormThemeTokens` into inline `--sf-*` CSS custom properties. */
export function tokensToCssVars(
  tokens?: FormThemeTokens,
): CSSProperties | undefined {
  if (!tokens) return undefined;
  const vars: Record<string, string> = {};
  for (const key of Object.keys(tokens) as Array<keyof FormThemeTokens>) {
    const value = tokens[key];
    const cssVar = TOKEN_VAR_MAP[key];
    if (value && cssVar) {
      vars[cssVar] = value;
    }
  }
  return vars as CSSProperties;
}

/**
 * Converts per-field `FormFieldStyleConfig` into both shared `--sf-*` tokens
 * and field-scoped `--ff-*` CSS custom properties.
 */
export function styleConfigToCssVars(
  config?: FormFieldStyleConfig,
): CSSProperties | undefined {
  if (!config) return undefined;
  const vars: Record<string, string> = {};
  if (config.bg) vars["--sf-bg"] = config.bg;
  if (config.text) vars["--sf-text"] = config.text;
  if (config.border) vars["--sf-border"] = config.border;
  if (config.hoverBorder) vars["--sf-border-hover"] = config.hoverBorder;
  if (config.activeBorder) vars["--sf-primary"] = config.activeBorder;
  if (config.disabledBg) vars["--sf-disabled-bg"] = config.disabledBg;
  if (config.disabledText) vars["--sf-disabled-text"] = config.disabledText;
  if (config.errorBg) vars["--sf-error-bg"] = config.errorBg;
  if (config.errorText) vars["--sf-error"] = config.errorText;
  // Fall back to errorBorder for `--sf-error` only when errorText is not set.
  if (config.errorBorder && !vars["--sf-error"]) {
    vars["--sf-error"] = config.errorBorder;
  }
  if (config.radius) vars["--sf-radius"] = config.radius;
  if (config.padding) vars["--sf-px"] = config.padding;
  for (const [key, value] of Object.entries(config)) {
    if (value) vars[`--ff-${key}`] = value;
  }
  return vars as CSSProperties;
}

/** Returns true if the given props object includes any enhanced text feature key. */
export function hasTextFeatures(props: TextFeatures): boolean {
  return TEXT_FEATURE_KEYS.some((key) => key in props);
}

/** Returns a shallow copy of `props` with all `TextFeatures` keys stripped out. */
export function splitTextProps<T extends TextFeatures>(props: T): Omit<T, keyof TextFeatures> {
  const rest = { ...props };
  for (const key of TEXT_FEATURE_KEYS) {
    delete rest[key as keyof T];
  }
  return rest;
}

/** Picks text-related option properties from a schema field definition. */
export function mapTextOptions(field: object): Record<string, unknown> {
  const allowedKeys: readonly string[] = [
    ...TEXT_OPTION_KEYS,
    "clearable",
    "isClearable",
    "showCount",
    "minLength",
    "maxLength",
    "autoComplete",
    "inputMode",
    "isPII",
    "lang",
    "dir",
  ];
  return Object.fromEntries(
    Object.entries(field).filter(([key]) => allowedKeys.includes(key)),
  );
}


// Keep combining marks (\p{M}) and ZWJ/ZWNJ (\u200c\u200d) so Indic and complex scripts stay intact.
const CHARACTER_PATTERNS = {
  letters: /[^\p{L}\p{M}\u200c\u200d]/gu,
  "letters-and-spaces": /[^\p{L}\p{M}\u200c\u200d \n]/gu,
  digits: /[^\p{Nd}]/gu,
  alphanumeric: /[^\p{L}\p{M}\p{Nd}\u200c\u200d]/gu,
};

// Code point of Devanagari digit zero ('०'), used to convert between Latin and Devanagari digits.
const DEVANAGARI_ZERO_CODE_POINT = 2406;

/**
 * Runs the configured text normalization, filtering, and casing pipeline.
 * Pass `isCommit = true` (e.g. on blur/submit) to also apply `transliterate` and `trimOnBlur`,
 * which are skipped during live typing to avoid disrupting the cursor.
 */
export function processText(
  input: string,
  props: TextFeatures,
  isCommit = false,
): string {
  let value = props.parser?.(input) ?? input;
  if (props.normalizeUnicode) value = value.normalize();
  if (isCommit && props.transliterate) value = props.transliterate(value);
  if (props.digits === "latin") {
    value = value.replace(/[०-९]/g, (digit) =>
      String(digit.charCodeAt(0) - DEVANAGARI_ZERO_CODE_POINT),
    );
  }
  if (props.digits === "devanagari") {
    value = value.replace(/[0-9]/g, (digit) =>
      String.fromCharCode(DEVANAGARI_ZERO_CODE_POINT + Number(digit)),
    );
  }
  switch (props.textCase) {
    case "upper":
      value = value.toLocaleUpperCase(props.locale);
      break;
    case "lower":
      value = value.toLocaleLowerCase(props.locale);
      break;
    case "capitalize":
      value = value.replace(/^\s*\p{L}/u, (char) =>
        char.toLocaleUpperCase(props.locale),
      );
      break;
    case "title":
      value = value
        .toLocaleLowerCase(props.locale)
        .replace(/(^|\s)\p{L}/gu, (char) =>
          char.toLocaleUpperCase(props.locale),
        );
      break;
  }
  if (
    props.allowCharacters &&
    Object.hasOwnProperty.call(CHARACTER_PATTERNS, props.allowCharacters)
  ) {
    value = value.replace(CHARACTER_PATTERNS[props.allowCharacters], "");
  }
  if (props.allowSpecialCharacters === false) {
    value = value.replace(/[^\p{L}\p{M}\p{Nd}\s\u200c\u200d]/gu, "");
  }
  if (props.allowedCharacters != null || props.blockedCharacters) {
    value = Array.from(value)
      .filter(
        (char) =>
          (props.allowedCharacters == null ||
            props.allowedCharacters.includes(char)) &&
          !props.blockedCharacters?.includes(char),
      )
      .join("");
  }
  if (props.noSpaces) value = value.replace(/\s/g, "");
  if (props.removeExtraSpaces || props.allowConsecutiveSpaces === false) {
    value = value.replace(/[^\S\r\n]+/g, " ");
  }
  if (props.allowLeadingSpace === false) value = value.trimStart();
  if (isCommit && props.trimOnBlur) value = value.trim();
  if (props.inputFilter) value = props.inputFilter(value);
  return props.transform?.(value) ?? value;
}

// Export
export * from "./icons";
