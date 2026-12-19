// Internal imports
import { type ResolverResult, type ValidationResolver } from "./validators";

// Types
export interface StandardSchemaPathSegment {
  key: PropertyKey;
}

export interface StandardSchemaIssue {
  message: string;
  path?: ReadonlyArray<PropertyKey | StandardSchemaPathSegment>;
}

export interface StandardSchemaV1<TOutput = unknown> {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) =>
      | { readonly value: TOutput; readonly issues?: undefined }
      | { readonly issues: ReadonlyArray<StandardSchemaIssue> }
      | Promise<
          | { readonly value: TOutput; readonly issues?: undefined }
          | { readonly issues: ReadonlyArray<StandardSchemaIssue> }
        >;
  };
}

export interface ZodLikeIssue {
  message: string;
  path: Array<string | number>;
}

export interface ZodLikeSchema<TOutput = unknown> {
  "~standard"?: StandardSchemaV1<TOutput>["~standard"];
  safeParseAsync?: (
    data: unknown,
  ) => Promise<
    | { success: true; data: TOutput }
    | { success: false; error: { issues: ZodLikeIssue[] } }
  >;
}

export interface YupLikeInnerError {
  path?: string;
  message: string;
}

export interface YupLikeSchema<TOutput = unknown> {
  validate: (
    value: unknown,
    options?: { abortEarly?: boolean },
  ) => Promise<TOutput>;
}

export interface ValibotLikeIssue {
  message: string;
  path?: Array<{ key: PropertyKey }>;
}

export interface ValibotLikeSchema<TOutput = unknown> {
  "~standard"?: StandardSchemaV1<TOutput>["~standard"];
  safeParseAsync?: (
    data: unknown,
  ) => Promise<
    | { success: true; output: TOutput }
    | { success: false; issues: ValibotLikeIssue[] }
  >;
}

// Helpers
/**
 * Converts a schema issue path array into a dot-separated field key.
 * Falls back to `"_form"` for root-level issues that have no field path.
 */
function formatIssuePath(
  path?: ReadonlyArray<PropertyKey | StandardSchemaPathSegment>,
): string {
  if (!path || path.length === 0) return "_form";
  return path
    .map((segment) =>
      typeof segment === "object" && segment !== null && "key" in segment
        ? String(segment.key)
        : String(segment),
    )
    .join(".");
}

/** Normalizes Yup bracket notation (e.g. `items[0].name`) into dot notation. */
function normalizeYupPath(path?: string): string {
  return path ? path.replace(/\[(\d+)\]/g, ".$1") : "_form";
}

/** Appends a validation message to the list of errors for a given field path. */
function appendIssue(
  errors: Record<string, string[]>,
  path: string,
  message: string,
): void {
  if (!errors[path]) {
    errors[path] = [message];
  } else {
    errors[path].push(message);
  }
}

// Resolvers
/**
 * Adapts any Standard Schema v1 compliant schema into a `ValidationResolver`.
 */
export function standardSchemaResolver<
  TValues extends Record<string, unknown> = Record<string, unknown>,
>(schema: StandardSchemaV1<TValues>): ValidationResolver<TValues> {
  return async (values): Promise<ResolverResult<TValues>> => {
    const result = await schema["~standard"].validate(values);
    if (!result.issues || result.issues.length === 0) {
      return {
        values: "value" in result ? result.value : undefined,
        errors: {},
      };
    }
    const errors: Record<string, string[]> = {};
    for (const issue of result.issues) {
      appendIssue(errors, formatIssuePath(issue.path), issue.message);
    }
    return { errors };
  };
}

/**
 * Adapts a Zod schema into a `ValidationResolver`.
 * Prefers the Standard Schema v1 protocol when exposed, falling back to `safeParseAsync`.
 */
export function zodResolver<
  TValues extends Record<string, unknown> = Record<string, unknown>,
>(schema: ZodLikeSchema<TValues>): ValidationResolver<TValues> {
  if (schema["~standard"]) {
    return standardSchemaResolver(schema as StandardSchemaV1<TValues>);
  }
  return async (values): Promise<ResolverResult<TValues>> => {
    if (!schema.safeParseAsync) {
      throw new Error("Invalid Zod schema passed to zodResolver");
    }
    const parsed = await schema.safeParseAsync(values);
    if (parsed.success) {
      return { values: parsed.data, errors: {} };
    }
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      appendIssue(errors, formatIssuePath(issue.path), issue.message);
    }
    return { errors };
  };
}

/**
 * Adapts a Yup schema into a `ValidationResolver`.
 * Runs validation with `abortEarly: false` so all field errors are collected at once.
 */
export function yupResolver<
  TValues extends Record<string, any> = Record<string, any>,
>(schema: YupLikeSchema<any>): ValidationResolver<TValues> {
  return async (values): Promise<ResolverResult<TValues>> => {
    try {
      const validated = await schema.validate(values, { abortEarly: false });
      return { values: validated, errors: {} };
    } catch (error: unknown) {
      const errors: Record<string, string[]> = {};
      const yupError = error as {
        inner?: YupLikeInnerError[];
        path?: string;
        message?: string;
      };
      if (Array.isArray(yupError.inner) && yupError.inner.length > 0) {
        for (const item of yupError.inner) {
          appendIssue(errors, normalizeYupPath(item.path), item.message);
        }
      } else if (yupError.message) {
        appendIssue(errors, normalizeYupPath(yupError.path), yupError.message);
      }
      return { errors };
    }
  };
}

/**
 * Adapts a Valibot schema into a `ValidationResolver`.
 * Prefers the Standard Schema v1 protocol when exposed, falling back to `safeParseAsync`.
 */
export function valibotResolver<
  TValues extends Record<string, unknown> = Record<string, unknown>,
>(schema: ValibotLikeSchema<TValues>): ValidationResolver<TValues> {
  if (schema["~standard"]) {
    return standardSchemaResolver(schema as StandardSchemaV1<TValues>);
  }
  return async (values): Promise<ResolverResult<TValues>> => {
    if (!schema.safeParseAsync) {
      throw new Error("Invalid Valibot schema passed to valibotResolver");
    }
    const parsed = await schema.safeParseAsync(values);
    if (parsed.success) {
      return { values: parsed.output, errors: {} };
    }
    const errors: Record<string, string[]> = {};
    for (const issue of parsed.issues) {
      appendIssue(errors, formatIssuePath(issue.path), issue.message);
    }
    return { errors };
  };
}
