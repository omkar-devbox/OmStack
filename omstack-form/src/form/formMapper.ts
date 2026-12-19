// External imports
import type React from "react";

// Internal imports
import { mapTextOptions, type FieldSecurityConfig } from "../utils/helpers";
import {
  type TextOptions,
  type FieldOption,
  type DataSourceConfig,
  type JsonSchemaInput,
  type SchemaField,
  type SchemaPatchOp,
  type VersionedSchema,
} from "../types";
import {
  type FieldConfig,
  fieldRules,
  extractRuleDependencies,
} from "./formRules";
import { type FormFieldProps } from "./FormField";
import { resolveIcon } from "../utils/icons";
import { type DateDisplayFormat } from "../fields/calendar/dateEngine";

// Types
export interface InputSettings {
  dialCodes?: string[];
  countries?: import("../fields/TextInput").CountryPhoneOption[];
  showFlag?: boolean;
  showDialCode?: boolean;
  showPhoneIcon?: boolean;
  clearable?: boolean;
  searchable?: boolean;
  placement?: "auto" | "bottom" | "top";
  maxDigits?: number;
  dropzone?: boolean;
  rows?: number;
  min?: number;
  max?: number;
  stepSize?: number;
  showValue?: boolean;
  showPasswordToggle?: boolean;
  currency?: string;
  decimals?: number;
  mask?: string | boolean;
  length?: number;
  alphanumeric?: boolean;
  maxTags?: number;
  accept?: string;
  maxSizeBytes?: number;
  maxFiles?: number;
  maxTotalSizeBytes?: number;
  multiple?: boolean;
  allowCreate?: boolean;
}

export type AdvancedType = (typeof advancedTypes)[number];

export type JsonFieldType =
  | AdvancedType
  | "autocomplete"
  | "checkbox-group"
  | "text"
  | "email"
  | "password"
  | "number"
  | "tel"
  | "url"
  | "textarea"
  | "select"
  | "checkbox"
  | "radio"
  | "date"
  | "switch"
  | "slider"
  | "hidden"
  | "readonly"
  | "String (Text)"
  | "Select"
  | "Date"
  | "Checkbox"
  | "Radio"
  | "Textarea"
  | "Number"
  | "Email"
  | "URL"
  | "Phone";

export interface JsonFormFieldSchema
  extends FieldSecurityConfig,
    TextOptions,
    InputSettings,
    FieldConfig {
  clearable?: boolean;
  autoComplete?: string;
  inputMode?: string;
  lang?: string;
  dir?: string;
  minLength?: number;
  maxLength?: number;
  id?: string;
  name?: string;
  key?: string;
  label?: string;
  type?: JsonFieldType | string;
  format?: JsonFieldType | string;
  placeholder?: string;
  hint?: string;
  helperText?: string;
  rules?: import("../validation/validators").FieldValidationRules;
  errorMessage?: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  isPII?: boolean;
  idIndex?: number;
  colSpan?: 1 | 2 | 3 | 4 | "full";
  fieldSize?: "sm" | "md" | "lg";
  wrapperClassName?: string;
  className?: string;
  defaultValue?: unknown;
  default?: unknown;
  value?: unknown;

  prefixIcon?: string | React.ReactNode;
  suffixIcon?: string | React.ReactNode;
  prefix?: string | React.ReactNode;
  suffix?: string | React.ReactNode;
  startIcon?: string | React.ReactNode;
  endIcon?: string | React.ReactNode;
  prefixClassName?: string;
  suffixClassName?: string;
  showPasswordToggle?: boolean;
  showCount?: boolean;

  options?: Array<
    FieldOption<unknown> | Record<string, unknown> | string | number
  >;
  isMulti?: boolean;
  isSearchable?: boolean;
  isClearable?: boolean;
  allowCreate?: boolean;
  cacheOptions?: boolean;
  defaultOptions?: boolean;
  loadOptions?: (...args: any[]) => Promise<any>;
  labelKey?: string;
  valueKey?: string;

  dateFormat?: DateDisplayFormat | string;
  showTime?: boolean;
  disableWeekends?: boolean;
  initialView?: "day" | "month" | "year";
  minView?: "day" | "month" | "year";
  minDate?: string | Date;
  maxDate?: string | Date;
  showTodayButton?: boolean;

  rows?: number;
  meta?: Record<string, unknown>;
  [key: string]: unknown;
}

export type JsonFormSchema = JsonFormFieldSchema[] | string;

// Constants
export const advancedTypes = [
  "rich-text",
  "signature",
  "address",
  "country-phone",
  "password-strength",
  "voice",
  "pan",
  "gstin",
  "aadhaar",
  "camera",
  "image-crop",
  "scanner",
  "import",
  "decimal",
  "currency",
  "percentage",
  "masked",
  "search",
  "otp",
  "pin",
  "rating",
  "color",
  "tags",
  "file",
  "multi-file",
] as const;

export const fieldCategories = {
  "Text & contact": ["text", "textarea", "rich-text", "email", "tel", "country-phone", "address", "url", "search", "masked"],
  "Choices": ["select", "multi-select", "autocomplete", "checkbox", "checkbox-group", "radio", "switch", "tags", "color"],
  "Numbers & dates": ["number", "decimal", "currency", "percentage", "slider", "rating", "date"],
  "Security & identity": ["password", "password-strength", "otp", "pin", "pan", "gstin", "aadhaar", "signature"],
  "Files & media": ["file", "multi-file", "image-crop", "camera", "voice", "scanner", "import"],
  "Display & data": ["readonly", "hidden"],
};

export const builderTypes = new Set(Object.values(fieldCategories).flat());
const PRIVATE_FIELD_TYPES = /* @__PURE__ */ new Set([
  "password",
  "password-strength",
  "otp",
  "pin",
  "pan",
  "gstin",
  "aadhaar",
  "signature",
  "camera",
  "file",
  "multi-file",
  "image-crop",
  "import",
  "hidden",
  "array",
]);


export function isPrivateField(field: SchemaField) {
  return PRIVATE_FIELD_TYPES.has(normalizeFieldType(field.type)) ||
    Boolean(field.isPII || field.props?.isPII || field.roles || field.permissions || field.permissionResource);
}

export function emptyDependentValue(field: { type?: string; isMulti?: boolean }) {
  return field.isMulti || field.type === "checkbox-group" ? [] : "";
}

export function builderDefaults(type: string): Partial<SchemaField> {
  if (type === "masked") return { mask: "AA-999" };
  if (["radio", "select", "checkbox-group", "autocomplete"].includes(type)) {
    return { options: ["First", "Second"] };
  }
  return {};
}

const textTypes = new Set([
  "text",
  "email",
  "password",
  "url",
  "tel",
  "number",
  "readonly",
  "textarea",
  "decimal",
  "currency",
  "percentage",
  "masked",
  "search",
]);

const numericTypes = new Set(["decimal", "currency", "percentage"]);

const MAX_SCHEMA_FIELDS = 2000;

const MAX_SCHEMA_DEPTH = 10;

const sourceRegistry = new Map<string, DataSourceConfig<any>>();

const templateRegistry = new Map<string, SchemaField[]>();

// Helpers
/**
 * Normalizes legacy/alias field type names into their canonical input type identifiers.
 */
export function normalizeInputType(type: string) {
  switch (type) {
    case "phone":
      return "tel";
    case "tag":
      return "tags";
    case "multifile":
      return "multi-file";
    case "color-picker":
      return "color";
    default:
      return type;
  }
}

/**
 * Extracts type-specific input options from a schema field definition so only relevant props are forwarded.
 */
export function mapInputOptions(type: string, field: InputSettings) {
  const options: Record<string, unknown> = textTypes.has(type)
    ? mapTextOptions(field)
    : {};

  const copyDefinedKeys = (...keys: string[]) => {
    for (const [key, value] of Object.entries(field)) {
      if (keys.includes(key) && value !== undefined) {
        options[key] = value;
      }
    }
  };

  if (numericTypes.has(type)) {
    copyDefinedKeys("min", "max", "decimals");
  }

  switch (type) {
    case "textarea":
      copyDefinedKeys("rows");
      // Textarea does not support single-line masking/reveal controls inherited from textTypes.
      for (const key of ["showLast", "maskChar", "hideOnBlur", "revealMs"]) {
        delete options[key];
      }
      break;
    case "password":
      copyDefinedKeys("showPasswordToggle");
      break;
    case "currency":
      copyDefinedKeys("currency");
      break;
    case "masked":
      if (typeof field.mask === "string") options.mask = field.mask;
      break;
    case "number":
    case "slider":
      copyDefinedKeys("min", "max");
      if (field.stepSize !== undefined) options.step = field.stepSize;
      if (type === "slider") copyDefinedKeys("showValue");
      break;
    case "otp":
    case "pin":
      copyDefinedKeys(
        "length",
        "alphanumeric",
        "textCase",
        "digits",
        "clearable",
        "clearOnEscape",
        "selectOnFocus",
        "autoComplete",
      );
      if (type === "otp" && typeof field.mask === "boolean") {
        options.mask = field.mask;
      }
      break;
    case "rating":
      copyDefinedKeys("max");
      break;
    case "tags":
      copyDefinedKeys(
        "maxTags",
        "textCase",
        "trimOnPaste",
        "allowCharacters",
        "blockedCharacters",
        "normalizeUnicode",
        "removeExtraSpaces",
        "clearOnEscape",
      );
      break;
    case "file":
    case "multi-file":
      copyDefinedKeys("accept", "maxSizeBytes", "maxFiles", "maxTotalSizeBytes", "multiple", "dropzone");
      break;
    case "voice":
      copyDefinedKeys("lang");
      break;
    case "country-phone":
      copyDefinedKeys(
        "dialCodes",
        "countries",
        "showFlag",
        "showDialCode",
        "showPhoneIcon",
        "clearable",
        "searchable",
        "placement",
        "maxDigits",
      );
      break;
    case "address":
      copyDefinedKeys("suggestions", "debounceMs");
      break;
  }

  return options;
}

/**
 * Coerces a raw form value into the runtime shape expected by the given field type.
 */
export function fieldValue(type: string, value: unknown) {
  if (numericTypes.has(type)) {
    if (value == null || value === "") return null;
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : null;
  }
  if (type === "camera" || type === "image-crop") return value || null;
  if (
    [
      "signature",
      "import",
      "file",
      "multi-file",
      "tags",
      "checkbox-group",
    ].includes(type)
  ) {
    return Array.isArray(value) ? value : [];
  }
  if (type === "checkbox" || type === "switch") return Boolean(value);
  if (type === "otp" || type === "pin") return String(value ?? "");
  if (type === "rating" || type === "color" || type === "slider") {
    return value ?? undefined;
  }
  return value ?? "";
}

/**
 * Parses a JSON string or array/object schema input into an array of `JsonFormFieldSchema` items.
 * Returns an empty array on empty input or invalid JSON.
 */
export function parseJsonFormSchema(
  schemaInput: JsonFormSchema,
): JsonFormFieldSchema[] {
  if (!schemaInput) return [];
  if (typeof schemaInput === "string") {
    try {
      const parsed = JSON.parse(schemaInput);
      return Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return [];
    }
  }
  return Array.isArray(schemaInput) ? schemaInput : [schemaInput];
}

/**
 * Maps a raw JSON schema `type` or `format` string to a supported `FormFieldProps["type"]`, defaulting to `"text"`.
 */
export function normalizeJsonFieldType(
  typeOrFormat?: JsonFieldType | string,
): FormFieldProps["type"] {
  const type = normalizeFieldType(typeOrFormat);
  if (type === "autocomplete") return "select";
  return builderTypes.has(type) && type !== "multi-select"
    ? type as FormFieldProps["type"]
    : "text";
}

/**
 * Normalizes mixed primitive/object option arrays into `{ label, value, disabled }` objects.
 */
export function normalizeOptions(
  rawOptions?: unknown[],
  preserveObjects = false,
): FieldOption<unknown>[] | undefined {
  if (!Array.isArray(rawOptions)) return undefined;
  return rawOptions.map((option) => {
    if (typeof option === "object" && option !== null) {
      if (preserveObjects) return option as FieldOption<unknown>;
      const optionRecord = option as Record<string, unknown>;
      return {
        ...optionRecord,
        label: String(
          optionRecord.label ??
            optionRecord.name ??
            optionRecord.title ??
            optionRecord.value ??
            "",
        ),
        value: optionRecord.value ?? optionRecord.id ?? optionRecord.key,
        disabled: Boolean(optionRecord.disabled),
      };
    }
    return { label: String(option), value: option };
  });
}

/**
 * Converts a single `JsonFormFieldSchema` entry into props ready for `FormField`, applying optional overrides.
 */
export function mapFieldSchemaToFormFieldProps(
  schema: JsonFormFieldSchema,
  overrideProps?: Partial<FormFieldProps>,
): FormFieldProps {
  const name = schema.name || schema.key || schema.id || "unnamed_field";
  const id = schema.id || `field-${name}`;
  const type = normalizeJsonFieldType(schema.type || schema.format);

  const baseProps: Record<string, unknown> = {
    id,
    name,
    type,
    label: schema.label,
    placeholder: schema.placeholder,
    hint: schema.hint,
    error: schema.error || schema.errorMessage,
    helperText: schema.helperText,
    required: schema.required,
    disabled: schema.disabled,
    readOnly: schema.readOnly,
    isPII: schema.isPII,
    colSpan: schema.colSpan,
    fieldSize: schema.fieldSize,
    roles: schema.roles,
    permissions: schema.permissions,
    permissionResource: schema.permissionResource,
    permissionAction: schema.permissionAction,
    roleAction: schema.roleAction,
    userRoles: schema.userRoles,
    userPermissions: schema.userPermissions,
    hasPermission: schema.hasPermission,
    wrapperClassName: schema.wrapperClassName,
    className: schema.className,
    value: schema.value,
    defaultValue:
      schema.defaultValue !== undefined ? schema.defaultValue : schema.default,
    prefixIcon: resolveIcon(schema.prefixIcon),
    suffixIcon: resolveIcon(schema.suffixIcon),
    startIcon: resolveIcon(schema.startIcon),
    endIcon: resolveIcon(schema.endIcon),
    prefix: resolveIcon(schema.prefix),
    suffix: resolveIcon(schema.suffix),
    prefixClassName: schema.prefixClassName,
    suffixClassName: schema.suffixClassName,
    showPasswordToggle: schema.showPasswordToggle,
    showCount: schema.showCount,
    ...mapInputOptions(type, schema),
    ...overrideProps,
  };

  switch (type) {
    case "textarea":
      return {
        ...baseProps,
        type: "textarea",
        rows: schema.rows || 3,
      } as FormFieldProps;

    case "select":
      return {
        ...baseProps,
        type: "select",
        options: normalizeOptions(schema.options),
        loadOptions: schema.loadOptions,
        cacheOptions: schema.cacheOptions,
        allowCreate:
          schema.allowCreate ??
          (String(schema.type || schema.format).toLowerCase() ===
            "autocomplete" ||
            undefined),
        isMulti: schema.isMulti,
        isSearchable: schema.isSearchable ?? true,
        isClearable: schema.isClearable ?? true,
        labelKey: schema.labelKey,
        valueKey: schema.valueKey,
      } as FormFieldProps;

    case "checkbox-group":
    case "radio":
      return {
        ...baseProps,
        type,
        options: normalizeOptions(schema.options) || [],
        labelKey: schema.labelKey,
        valueKey: schema.valueKey,
      } as FormFieldProps;

    case "checkbox":
      return {
        ...baseProps,
        type: "checkbox",
        value: schema.value !== undefined ? Boolean(schema.value) : undefined,
      } as FormFieldProps;

    case "date":
      return {
        ...baseProps,
        type: "date",
        dateFormat: schema.dateFormat as DateDisplayFormat | undefined,
        showTime: schema.showTime,
        disableWeekends: schema.disableWeekends,
        initialView: schema.initialView,
        minView: schema.minView,
        minDate: schema.minDate,
        maxDate: schema.maxDate,
        showTodayButton: schema.showTodayButton,
      } as FormFieldProps;

    default:
      return {
        ...baseProps,
        type,
      } as FormFieldProps;
  }
}

/**
 * Parses a JSON form schema and maps each field definition to `FormFieldProps`.
 */
export function mapJsonToFormFields(
  schemaInput: JsonFormSchema,
  overrideMapper?: (schema: JsonFormFieldSchema) => Partial<FormFieldProps>,
): FormFieldProps[] {
  const schemas = parseJsonFormSchema(schemaInput);
  return schemas.map((schema) => {
    const overrides = overrideMapper ? overrideMapper(schema) : undefined;
    return mapFieldSchemaToFormFieldProps(schema, overrides);
  });
}

/** Registers a named async/static data source for select and autocomplete fields. */
export function registerSource(
  id: string,
  config: DataSourceConfig<any>,
): void {
  sourceRegistry.set(id, config);
}

/** Retrieves a previously registered data source configuration by ID. */
export function getRegisteredSource(
  id: string,
): DataSourceConfig<any> | undefined {
  return sourceRegistry.get(id);
}

/** Registers a reusable array of schema fields under a template ID. */
export function registerFormTemplate(id: string, fields: SchemaField[]): void {
  templateRegistry.set(id, fields);
}

/** Retrieves a previously registered form template by ID. */
export function getFormTemplate(id: string): SchemaField[] | undefined {
  return templateRegistry.get(id);
}

/**
 * Converts a field path such as `user.first_name` or `items[0].zipCode` into a readable Title Case label.
 */
export function humanizeFieldName(name: string): string {
  const leafSegment = name.split(".").pop() ?? name;
  return leafSegment
    .replace(/\[(\d+)\]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .trim();
}

/**
 * Normalizes a schema field `type` string into its canonical lowercase identifier, defaulting to `"text"`.
 */
export function normalizeFieldType(type?: string): string {
  if (!type) return "text";
  const normalizedRaw = type.trim().toLowerCase();
  switch (normalizedRaw) {
    case "string (text)":
    case "string":
    case "text":
      return "text";
    case "checkbox select":
    case "select":
      return "select";
    case "phone":
    case "tel":
      return "tel";
    default:
      return normalizeInputType(normalizedRaw);
  }
}

/**
 * Checks field dependencies (`dependsOn`, rules, computed fields) for cycles using DFS.
 * Returns the cycle path when found, or `null` if the dependency graph is acyclic.
 */
export function detectCyclicDependencies(
  fields: SchemaField[],
): string[] | null {
  const dependencyGraph = new Map<string, Set<string>>();

  for (const field of fields) {
    const dependencies = new Set<string>();
    if (field.dependsOn) dependencies.add(field.dependsOn);
    extractRuleDependencies(field.visibleWhen).forEach((dep) =>
      dependencies.add(dep),
    );
    extractRuleDependencies(field.requiredWhen).forEach((dep) =>
      dependencies.add(dep),
    );
    extractRuleDependencies(field.disabledWhen).forEach((dep) =>
      dependencies.add(dep),
    );
    field.computed?.fields.forEach((dep) => dependencies.add(dep));
    field.rules?.dependsOn?.forEach((dep) => dependencies.add(dep));
    dependencyGraph.set(field.name, dependencies);
  }

  // Track DFS visit state: 0 = unvisited, 1 = currently on call stack, 2 = fully explored.
  const visitState = new Map<string, 0 | 1 | 2>();
  const pathStack: string[] = [];

  const findCycleFrom = (node: string): string[] | null => {
    visitState.set(node, 1);
    pathStack.push(node);

    const neighbors = dependencyGraph.get(node);
    if (neighbors) {
      for (const nextNode of neighbors) {
        if (nextNode === node) return [node, node];
        const nextState = visitState.get(nextNode) ?? 0;
        if (nextState === 1) {
          const cycleStartIndex = pathStack.indexOf(nextNode);
          return [...pathStack.slice(cycleStartIndex), nextNode];
        }
        if (nextState === 0) {
          const cycle = findCycleFrom(nextNode);
          if (cycle) return cycle;
        }
      }
    }

    pathStack.pop();
    visitState.set(node, 2);
    return null;
  };

  for (const fieldName of dependencyGraph.keys()) {
    if ((visitState.get(fieldName) ?? 0) === 0) {
      const cycle = findCycleFrom(fieldName);
      if (cycle) return cycle;
    }
  }
  return null;
}

/**
 * Recursively normalizes a list of schema fields while enforcing maximum nesting depth and field count limits.
 */
function normalizeFieldList(
  fields: SchemaField[],
  depth: number,
  budget = { remaining: MAX_SCHEMA_FIELDS },
): SchemaField[] {
  if (depth > MAX_SCHEMA_DEPTH) {
    throw new Error(
      `Schema exceeds maximum nesting depth (${MAX_SCHEMA_DEPTH})`,
    );
  }
  budget.remaining -= fields.length;
  if (budget.remaining < 0) {
    throw new Error(
      `Schema exceeds maximum field count (${MAX_SCHEMA_FIELDS})`,
    );
  }

  return fields.map((field) => {
    const normalizedType = normalizeFieldType(field.type);
    return {
      ...field,
      type: normalizedType,
      required:
        field.required ?? field.validation?.required ?? field.rules?.required,
      rules: fieldRules({ ...field, type: normalizedType }),
      label: field.label ?? humanizeFieldName(field.name),
      defaultValue:
        field.defaultValue !== undefined ? field.defaultValue : field.default,
      fields: field.fields
        ? normalizeFieldList(field.fields, depth + 1, budget)
        : undefined,
    };
  });
}

/**
 * Parses, validates, and normalizes a `JsonSchemaInput` (array, versioned object, or JSON string).
 * Throws on oversized JSON strings, excessive nesting/field count, or cyclic dependencies.
 */
export function normalizeSchema(input: JsonSchemaInput): VersionedSchema {
  let parsed: unknown = input;
  if (typeof input === "string") {
    if (input.length > 512_000) {
      throw new Error("JSON schema string exceeds 500KB size limit");
    }
    parsed = JSON.parse(input);
  }

  let version: string | number | undefined;
  let steps: VersionedSchema["steps"];
  let rawFields: SchemaField[];

  if (Array.isArray(parsed)) {
    rawFields = parsed as SchemaField[];
  } else if (parsed && typeof parsed === "object" && "fields" in parsed) {
    const versionedObj = parsed as VersionedSchema;
    version = versionedObj.version;
    steps = versionedObj.steps;
    rawFields = Array.isArray(versionedObj.fields) ? versionedObj.fields : [];
  } else {
    rawFields = [];
  }

  const fields = normalizeFieldList(rawFields, 1);
  const cycle = detectCyclicDependencies(fields);
  if (cycle) {
    throw new Error(`Cyclic field dependency detected: ${cycle.join(" -> ")}`);
  }

  return { version, steps, fields };
}

/**
 * Computes `remove`, `add`, and `replace` patch operations transforming `prev` fields into `next` fields.
 */
export function diffSchemas(
  prev: SchemaField[],
  next: SchemaField[],
): SchemaPatchOp[] {
  const prevByName = new Map(prev.map((field) => [field.name, field]));
  const nextByName = new Map(next.map((field) => [field.name, field]));
  const operations: SchemaPatchOp[] = [];
  const retained = prev.filter(field => nextByName.has(field.name));
  // Legacy patches have no move operation. Rebuild the changed suffix using
  // remove/add so older consumers also preserve the target order.
  const mismatch = retained.findIndex((field, i) => field.name !== next[i]?.name);
  if (mismatch >= 0) {
    const prefix = next.slice(0, mismatch);
    const kept = new Set(prefix.map(field => field.name));
    return [
      ...diffSchemas(retained.slice(0, mismatch), prefix),
      ...prev.filter(field => !kept.has(field.name)).map(field =>
        ({ op: "remove" as const, name: field.name })),
      ...next.slice(mismatch).map(field =>
        ({ op: "add" as const, name: field.name, field })),
    ];
  }

  for (const field of prev) {
    if (!nextByName.has(field.name)) {
      operations.push({ op: "remove", name: field.name });
    }
  }
  for (const field of next) {
    const previousField = prevByName.get(field.name);
    if (!previousField) {
      operations.push({ op: "add", name: field.name, field });
    } else if (JSON.stringify(previousField) !== JSON.stringify(field)) {
      operations.push({ op: "replace", name: field.name, field });
    }
  }
  return operations;
}

/**
 * Applies a sequence of `SchemaPatchOp` operations to a base field list without mutating it.
 */
export function patchSchema(
  base: SchemaField[],
  ops: SchemaPatchOp[],
): SchemaField[] {
  let result = [...base];
  for (const operation of ops) {
    if (operation.op === "remove") {
      result = result.filter((field) => field.name !== operation.name);
    } else if (operation.op === "add" && operation.field) {
      result.push(operation.field);
    } else if (operation.op === "replace" && operation.field) {
      result = result.map((field) =>
        field.name === operation.name ? operation.field! : field,
      );
    }
  }
  return result;
}
