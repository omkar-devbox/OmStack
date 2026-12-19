type Segmenter = new (locale?: string) => {
  segment(value: string): Iterable<{ segment: string }>;
};

let cachedSegmenter: { segment(value: string): Iterable<{ segment: string }> } | undefined;

/** Lazily instantiates and caches an `Intl.Segmenter` when supported by the runtime. */
function getSegmenter() {
  if (cachedSegmenter) return cachedSegmenter;
  const IntlSegmenter = (Intl as typeof Intl & { Segmenter?: Segmenter })
    .Segmenter;
  if (IntlSegmenter) {
    cachedSegmenter = new IntlSegmenter();
  }
  return cachedSegmenter;
}

/**
 * Splits a string into user-perceived grapheme clusters when `Intl.Segmenter`
 * is available, falling back to Unicode code points otherwise.
 */
export function characters(value: string): string[] {
  const segmenter = getSegmenter();
  return segmenter
    ? Array.from(segmenter.segment(value), (item) => item.segment)
    : Array.from(value);
}

// Types
export type ValidationMode = "onChange" | "onBlur" | "onSubmit" | "manual";

export type RuleWithMessage<T> = T | { value: T; message: string };

export interface ValidatorContext {
  name: string;
  values: Record<string, unknown>;
  signal?: AbortSignal;
}

export type SyncValidatorFn = (
  value: unknown,
  context: ValidatorContext,
) => string | undefined | null;

export type AsyncValidatorFn = (
  value: unknown,
  context: ValidatorContext,
) => Promise<string | undefined | null>;

export interface FieldValidationRules {
  indianId?: IndianId;
  /** Count false as a provided answer instead of requiring acceptance. */
  allowFalse?: boolean;
  /** Defaults to UTF-16 units for compatibility. */
  lengthUnit?: "codeUnit" | "grapheme";
  required?: boolean | string;
  min?: RuleWithMessage<number>;
  max?: RuleWithMessage<number>;
  minLength?: RuleWithMessage<number>;
  maxLength?: RuleWithMessage<number>;
  email?: boolean | string;
  url?: boolean | string;
  pattern?: RuleWithMessage<RegExp | string>;
  validate?: SyncValidatorFn | AsyncValidatorFn;
  validatorId?: string;
  debounceMs?: number;
  when?: (values: Record<string, unknown>) => boolean;
  dependsOn?: string[];
}

export type ValidationResult = Record<string, string>;

export type FormValidator<
  TValues extends Record<string, any> = Record<string, unknown>,
> = (
  values: TValues,
) =>
  | Record<string, string | string[]>
  | undefined
  | void
  | Promise<Record<string, string | string[]> | undefined | void>;

export interface ResolverResult<
  TValues extends Record<string, any> = Record<string, unknown>,
> {
  values?: TValues;
  errors: Record<string, string | string[]>;
}

export type ValidationResolver<
  TValues extends Record<string, any> = Record<string, unknown>,
> = (
  values: TValues,
) => ResolverResult<TValues> | Promise<ResolverResult<TValues>>;

export type IndianId = "pan" | "gstin" | "aadhaar";

// Constants
// Verhoeff multiplication and position permutation tables.
const VERHOEFF_MULTIPLICATION_TABLE = [
  "0123456789",
  "1234067895",
  "2340178956",
  "3401289567",
  "4012395678",
  "5987604321",
  "6598710432",
  "7659821043",
  "8765932104",
  "9876543210",
];

const VERHOEFF_PERMUTATION_TABLE = [
  "0123456789",
  "1576283094",
  "5803796142",
  "8916043527",
  "9453126870",
  "4286573901",
  "2793806415",
  "7046913258",
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const VALIDATOR_REGISTRY = /* @__PURE__ */ new Map<
  string,
  SyncValidatorFn | AsyncValidatorFn
>();

// Helpers
/** Validates the 10-character Indian PAN format (entity type code at index 3). */
export function isPAN(value: string): boolean {
  return /^[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]$/i.test(value);
}

/**
 * Validates an Indian GSTIN: checks state code & format, embedded PAN (chars 2..11),
 * and the trailing base-36 weighted checksum digit.
 */
export function isGSTIN(value: string): boolean {
  const code = value.toUpperCase();
  if (
    !/^(0[1-9]|[12]\d|3[0-8]|97)[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(code)
  ) {
    return false;
  }
  if (!isPAN(code.slice(2, 12))) return false;
  let sum = 0;
  for (let index = 0; index < 14; index++) {
    const multiplier = 1 + (index % 2);
    const weightedDigit = parseInt(code[index], 36) * multiplier;
    sum += Math.floor(weightedDigit / 36) + (weightedDigit % 36);
  }
  const expectedCheckDigit = (36 - (sum % 36)) % 36;
  return expectedCheckDigit === parseInt(code[14], 36);
}

/**
 * Validates a 12-digit Indian Aadhaar number (ignoring spaces/hyphens)
 * using the Verhoeff checksum algorithm.
 */
export function isAadhaar(value: string): boolean {
  const code = value.replace(/[ -]/g, "");
  if (!/^[2-9]\d{11}$/.test(code)) return false;
  let state = 0;
  for (let index = 0; index < 12; index++) {
    const digit = Number(code[11 - index]);
    const permuted = Number(VERHOEFF_PERMUTATION_TABLE[index % 8][digit]);
    state = Number(VERHOEFF_MULTIPLICATION_TABLE[state][permuted]);
  }
  return state === 0;
}

/** Validates an Indian ID value of the given kind and returns an error message if invalid. */
export function idError(kind: IndianId, value: unknown): string | undefined {
  if (value == null || value === "") return undefined;
  const validator = { pan: isPAN, gstin: isGSTIN, aadhaar: isAadhaar }[kind];
  if (!validator(String(value))) {
    return "Invalid " + (kind === "aadhaar" ? "Aadhaar" : kind.toUpperCase());
  }
  return undefined;
}

/** Registers a named sync or async validator so schemas can reference it by `validatorId`. */
export function registerValidator(
  id: string,
  fn: SyncValidatorFn | AsyncValidatorFn,
): void {
  VALIDATOR_REGISTRY.set(id, fn);
}

/** Retrieves a previously registered validator function by id, if present. */
export function getValidator(
  id: string,
): (SyncValidatorFn | AsyncValidatorFn) | undefined {
  return VALIDATOR_REGISTRY.get(id);
}

/**
 * Normalizes a rule that may be either a bare value or `{ value, message }`.
 * Excludes `RegExp` instances since they are objects but represent bare pattern values.
 */
function unwrapRule<T>(rule: RuleWithMessage<T>): {
  value: T;
  message?: string;
} {
  if (
    typeof rule === "object" &&
    rule !== null &&
    "value" in rule &&
    !(rule instanceof RegExp)
  ) {
    return { value: rule.value, message: rule.message };
  }
  return { value: rule as T };
}

/** Returns true when a value is nullish, whitespace-only, or an empty array. */
export function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/** Converts a field value to a number for `min`/`max` checks, returning `NaN` if invalid. */
function toNumericValue(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

/**
 * Runs all synchronous validation rules for a field value.
 * Set `stopOnFirst` to `true` to return immediately after the first failing rule.
 */
export function validateFieldSyncAll(
  value: unknown,
  rules: FieldValidationRules,
  context: ValidatorContext,
  stopOnFirst = false,
): string[] {
  const issues: string[] = [];

  if (rules.when && !rules.when(context.values)) {
    return issues;
  }

  if (rules.required) {
    const isMissing = isEmptyValue(value) || (value === false && !rules.allowFalse);
    if (isMissing) {
      issues.push(
        typeof rules.required === "string"
          ? rules.required
          : "This field is required",
      );
      if (stopOnFirst) return issues;
    }
  }

  // Skip format/range checks on empty optional values.
  if (isEmptyValue(value)) {
    return issues;
  }

  if (rules.indianId) {
    const error = idError(rules.indianId, value);
    if (error) {
      issues.push(error);
      if (stopOnFirst) return issues;
    }
  }

  const length = typeof value === "string" && rules.lengthUnit === "grapheme"
    ? characters(value).length
    : typeof value === "string" || Array.isArray(value) ? value.length : 0;
  if (rules.minLength !== undefined) {
    const { value: minLength, message } = unwrapRule(rules.minLength);
    if (length < minLength) {
      issues.push(message || `Must be at least ${minLength} characters`);
      if (stopOnFirst) return issues;
    }
  }

  if (rules.maxLength !== undefined) {
    const { value: maxLength, message } = unwrapRule(rules.maxLength);
    if (length > maxLength) {
      issues.push(message || `Must be at most ${maxLength} characters`);
      if (stopOnFirst) return issues;
    }
  }

  if (rules.min !== undefined || rules.max !== undefined) {
    const numericValue = toNumericValue(value);
    if (Number.isNaN(numericValue)) {
      issues.push("Must be a valid number");
      if (stopOnFirst) return issues;
    } else {
      if (rules.min !== undefined) {
        const { value: minValue, message } = unwrapRule(rules.min);
        if (numericValue < minValue) {
          issues.push(message || `Must be at least ${minValue}`);
          if (stopOnFirst) return issues;
        }
      }
      if (rules.max !== undefined) {
        const { value: maxValue, message } = unwrapRule(rules.max);
        if (numericValue > maxValue) {
          issues.push(message || `Must be at most ${maxValue}`);
          if (stopOnFirst) return issues;
        }
      }
    }
  }

  if (rules.email) {
    if (typeof value !== "string" || !EMAIL_RE.test(value.trim())) {
      issues.push(
        typeof rules.email === "string"
          ? rules.email
          : "Please enter a valid email address",
      );
      if (stopOnFirst) return issues;
    }
  }

  if (rules.url) {
    let validUrl = false;
    if (typeof value === "string") {
      try {
        const parsed = new URL(value.trim());
        validUrl = parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        validUrl = false;
      }
    }
    if (!validUrl) {
      issues.push(
        typeof rules.url === "string" ? rules.url : "Please enter a valid URL",
      );
      if (stopOnFirst) return issues;
    }
  }

  if (rules.pattern !== undefined) {
    const { value: pattern, message } = unwrapRule(rules.pattern);
    let regex: RegExp;
    try {
      regex = new RegExp(pattern);
    } catch {
      issues.push(message ?? "Invalid validation pattern");
      return issues;
    }
    if (typeof value !== "string" || !regex.test(value)) {
      issues.push(message || "Invalid format");
      if (stopOnFirst) return issues;
    }
  }

  return issues;
}

/** Runs synchronous validation rules and returns only the first error message, if any. */
export function validateFieldSync(
  value: unknown,
  rules: FieldValidationRules,
  context: ValidatorContext,
): string | undefined {
  return validateFieldSyncAll(value, rules, context, true)[0];
}

/**
 * Runs all synchronous rules and any custom/registered validator for a field.
 * Discards results if `context.signal` is aborted while awaiting async validation.
 */
export async function validateFieldAll(
  value: unknown,
  rules: FieldValidationRules,
  context: ValidatorContext,
): Promise<string[]> {
  return validateWithCustom(value, rules, context, false);
}

async function validateWithCustom(
  value: unknown,
  rules: FieldValidationRules,
  context: ValidatorContext,
  stopOnFirst: boolean,
): Promise<string[]> {
  const { when, ...active } = rules;
  if (when && !when(context.values)) return [];
  const issues = validateFieldSyncAll(value, active, context, stopOnFirst);
  if (stopOnFirst && issues.length) return issues;
  const validator = active.validate ??
    (active.validatorId ? getValidator(active.validatorId) : undefined);
  if (validator) {
    const result = await validator(value, context);
    if (context.signal?.aborted) return [];
    if (result) issues.push(result);
  } else if (active.validatorId) {
    issues.push("Unknown validator: " + active.validatorId);
  }
  return issues;
}

/** Return the first error without starting custom work after a failed sync check. */
export async function validateFieldValue(
  value: unknown,
  rules: FieldValidationRules,
  context: ValidatorContext,
): Promise<string | undefined> {
  return (await validateWithCustom(value, rules, context, true))[0];
}
