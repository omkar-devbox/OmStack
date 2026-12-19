// Internal imports
import { type DeclarativeRule, type SchemaField } from "../types";

// Types
export interface StandardJsonSchema {
  $schema?: string;
  $id?: string;
  $ref?: string;
  $defs?: Record<string, StandardJsonSchema>;
  definitions?: Record<string, StandardJsonSchema>;
  title?: string;
  description?: string;
  type?: string | string[];
  format?: string;
  default?: unknown;
  const?: unknown;
  enum?: unknown[];
  properties?: Record<string, StandardJsonSchema>;
  required?: string[];
  items?: StandardJsonSchema;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  readOnly?: boolean;
  allOf?: StandardJsonSchema[];
  oneOf?: StandardJsonSchema[];
  anyOf?: StandardJsonSchema[];
  if?: StandardJsonSchema;
  then?: StandardJsonSchema;
  else?: StandardJsonSchema;
  [key: string]: unknown;
}

// Helpers
/**
 * Type guard that checks whether an input resembles a standard JSON Schema object
 * rather than this library's `fields`-based schema format.
 */
export function isStandardJsonSchema(
  input: unknown,
): input is StandardJsonSchema {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const candidate = input as Record<string, unknown>;
  if ("fields" in candidate) return false;
  return (
    "$schema" in candidate ||
    "properties" in candidate ||
    "allOf" in candidate ||
    "oneOf" in candidate ||
    "anyOf" in candidate ||
    candidate.type === "object"
  );
}

/**
 * Resolves a local JSON Pointer reference (`#/...`) against the root schema document.
 * Returns `undefined` for non-local pointers or missing paths.
 */
function resolvePointer(
  root: StandardJsonSchema,
  ref: string,
): StandardJsonSchema | undefined {
  if (!ref.startsWith("#/")) return undefined;
  // Decode RFC 6901 JSON Pointer escapes (~1 -> /, ~0 -> ~).
  const segments = ref
    .slice(2)
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
  let current: unknown = root;
  for (const segment of segments) {
    if (current == null || typeof current !== "object") return undefined;
    if (!Object.prototype.hasOwnProperty.call(current, segment)) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }
  return current && typeof current === "object"
    ? (current as StandardJsonSchema)
    : undefined;
}

/**
 * Expands `$ref` pointers and merges `allOf` branches into a single flattened schema object.
 * Throws if a circular or unresolved local `$ref` is encountered.
 */
function resolveSchema(
  node: StandardJsonSchema,
  root: StandardJsonSchema,
  visitedRefs = new Set<string>(),
): StandardJsonSchema {
  let current = node;
  if (current.$ref) {
    if (visitedRefs.has(current.$ref)) {
      throw new Error(`Circular $ref detected: ${current.$ref}`);
    }
    const targetSchema = resolvePointer(root, current.$ref);
    if (!targetSchema) {
      throw new Error(`Unresolved $ref: ${current.$ref}`);
    }
    const nextVisitedRefs = new Set(visitedRefs);
    nextVisitedRefs.add(current.$ref);
    const { $ref: _ignored, ...siblingOverrides } = current;
    current = {
      ...resolveSchema(targetSchema, root, nextVisitedRefs),
      ...siblingOverrides,
    };
  }

  if (Array.isArray(current.allOf) && current.allOf.length > 0) {
    const mergedProperties: Record<string, StandardJsonSchema> = {
      ...(current.properties ?? {}),
    };
    const mergedRequired = new Set<string>(current.required ?? []);
    let mergedSchema: StandardJsonSchema = { ...current };
    delete mergedSchema.allOf;

    for (const branch of current.allOf) {
      const resolvedBranch = resolveSchema(branch, root, visitedRefs);
      if (resolvedBranch.properties) {
        Object.assign(mergedProperties, resolvedBranch.properties);
      }
      if (resolvedBranch.required) {
        resolvedBranch.required.forEach((reqKey) => mergedRequired.add(reqKey));
      }
      mergedSchema = { ...resolvedBranch, ...mergedSchema };
    }

    if (Object.keys(mergedProperties).length > 0) {
      mergedSchema.properties = mergedProperties;
    }
    if (mergedRequired.size > 0) {
      mergedSchema.required = Array.from(mergedRequired);
    }
    current = mergedSchema;
  }

  return current;
}

/**
 * Translates a JSON Schema `if` block into a declarative rule (optionally negated for `else` branches).
 * Returns `undefined` when no supported constraints are present.
 */
function buildConditionRule(
  ifSchema: StandardJsonSchema,
  root: StandardJsonSchema,
  prefix: string,
  negate = false,
): DeclarativeRule | undefined {
  const resolvedIf = resolveSchema(ifSchema, root);
  if (!resolvedIf.properties) return undefined;

  const rules: DeclarativeRule[] = [];
  for (const [key, propSchema] of Object.entries(resolvedIf.properties)) {
    const resolvedProp = resolveSchema(propSchema, root);
    const fieldName = prefix ? `${prefix}.${key}` : key;
    if (resolvedProp.const !== undefined) {
      rules.push(
        negate
          ? { field: fieldName, neq: resolvedProp.const }
          : { field: fieldName, eq: resolvedProp.const },
      );
    } else if (Array.isArray(resolvedProp.enum)) {
      rules.push(
        negate
          ? { field: fieldName, notIn: resolvedProp.enum }
          : { field: fieldName, in: resolvedProp.enum },
      );
    } else if (typeof resolvedProp.minimum === "number" && !negate) {
      // Declarative rules only expose strict `gt`/`lt`, so adjust integer bounds by 1.
      rules.push({ field: fieldName, gt: resolvedProp.minimum - 1 });
    } else if (typeof resolvedProp.maximum === "number" && !negate) {
      rules.push({ field: fieldName, lt: resolvedProp.maximum + 1 });
    }
  }

  if (rules.length === 0) return undefined;
  if (rules.length === 1) return rules[0];
  return negate ? { any: rules } : { all: rules };
}

/**
 * Infers the library field type from a resolved JSON Schema property's `enum`, `const`, `format`, and `type`.
 */
function inferFieldType(prop: StandardJsonSchema): string {
  if (Array.isArray(prop.enum) || prop.const !== undefined) {
    return "select";
  }
  const rawType = Array.isArray(prop.type)
    ? prop.type.find((typeOption) => typeOption !== "null") ?? "string"
    : prop.type;

  switch (prop.format) {
    case "email":
      return "email";
    case "uri":
    case "url":
      return "url";
    case "date":
      return "date";
    case "date-time":
      return "datetime";
    case "time":
      return "time";
    case "password":
      return "password";
    case "tel":
      return "tel";
  }

  switch (rawType) {
    case "number":
    case "integer":
      return "number";
    case "boolean":
      return "checkbox";
    case "array":
      return "array";
    case "object":
      return "object";
    default:
      return "text";
  }
}

/**
 * Converts a single JSON Schema property (including nested objects, arrays, and unions) into `SchemaField` entries.
 */
function convertProperty(
  name: string,
  rawProp: StandardJsonSchema,
  root: StandardJsonSchema,
  isRequired: boolean,
  traversal: Traversal,
): SchemaField[] {
  if (++traversal.count > 2000) throw new Error("Schema exceeds maximum field count");
  let prop = resolveSchema(rawProp, root);

  const unionBranches = prop.oneOf ?? prop.anyOf;
  if (Array.isArray(unionBranches) && unionBranches.length > 0) {
    const resolvedBranches = unionBranches.map((branch) =>
      resolveSchema(branch, root),
    );
    const enumValues = resolvedBranches
      .flatMap((branch) =>
        branch.const !== undefined ? [branch.const] : branch.enum ?? [],
      )
      .filter((enumVal) => enumVal !== undefined);
    if (enumValues.length > 0) {
      prop = { ...prop, enum: enumValues };
    } else if (resolvedBranches[0]) {
      prop = { ...resolvedBranches[0], ...prop };
    }
  }

  const inferredType = inferFieldType(prop);

  if (inferredType === "object" && prop.properties) {
    return convertObjectSchema(prop, root, name, traversal);
  }

  if (inferredType === "array" && prop.items) {
    const resolvedItems = resolveSchema(prop.items, root);
    if (resolvedItems.type === "object" && resolvedItems.properties) {
      return [
        {
          name,
          type: "array",
          label: prop.title,
          helperText: prop.description,
          minItems: prop.minItems,
          maxItems: prop.maxItems,
          fields: convertObjectSchema(resolvedItems, root, "", traversal),
        },
      ];
    }
    if (Array.isArray(resolvedItems.enum)) {
      return [
        {
          name,
          type: "select",
          isMulti: true,
          label: prop.title,
          helperText: prop.description,
          required: isRequired || undefined,
          defaultValue: prop.default,
          options: resolvedItems.enum.map((optionVal) => ({
            label: String(optionVal),
            value: optionVal as string | number,
          })),
        },
      ];
    }
    return [
      {
        name,
        type: "tags",
        label: prop.title,
        helperText: prop.description,
        required: isRequired || undefined,
        defaultValue: prop.default,
        maxTags: prop.maxItems,
      },
    ];
  }

  const field: SchemaField = {
    name,
    type: inferredType,
    ...(prop.title ? { label: prop.title } : {}),
    ...(prop.description ? { helperText: prop.description } : {}),
    ...(isRequired ? { required: true } : {}),
    ...(prop.readOnly ? { readOnly: true } : {}),
    ...(prop.default !== undefined ? { defaultValue: prop.default } : {}),
    ...(prop.minLength !== undefined ? { minLength: prop.minLength } : {}),
    ...(prop.maxLength !== undefined ? { maxLength: prop.maxLength } : {}),
    ...(prop.minimum !== undefined ? { min: prop.minimum } : {}),
    ...(prop.maximum !== undefined ? { max: prop.maximum } : {}),
    ...(prop.pattern ? { pattern: prop.pattern } : {}),
    ...(inferredType === "email" ? { email: true } : {}),
    ...(inferredType === "url" ? { url: true } : {}),
  };

  if (Array.isArray(prop.enum)) {
    field.options = prop.enum.map((optionVal) => ({
      label: String(optionVal),
      value: optionVal as string | number,
    }));
  } else if (prop.const !== undefined) {
    field.options = [
      { label: String(prop.const), value: prop.const as string | number },
    ];
    field.defaultValue = prop.const;
  }

  return [field];
}

/**
 * Converts an object JSON Schema and its `if`/`then`/`else` branches into a flat list of dot-pathed `SchemaField`s.
 */
interface Traversal {
  active: Set<object>;
  count: number;
}

function convertObjectSchema(
  schema: StandardJsonSchema,
  root: StandardJsonSchema,
  prefix: string,
  traversal: Traversal = { active: new Set(), count: 0 },
): SchemaField[] {
  const resolved = resolveSchema(schema, root);
  const identity = resolved.properties ?? schema;
  if (traversal.active.has(identity)) throw new Error("Circular object schema");
  if (traversal.active.size >= 32) throw new Error("Schema too deeply nested");
  traversal.active.add(identity);
  const requiredKeys = new Set(resolved.required ?? []);
  const result: SchemaField[] = [];
  const fieldsByName = new Map<string, SchemaField>();

  if (resolved.properties) {
    for (const [key, propSchema] of Object.entries(resolved.properties)) {
      const fullName = prefix ? `${prefix}.${key}` : key;
      const convertedFields = convertProperty(
        fullName,
        propSchema,
        root,
        requiredKeys.has(key),
        traversal,
      );
      for (const convertedField of convertedFields) {
        result.push(convertedField);
        fieldsByName.set(convertedField.name, convertedField);
      }
    }
  }

  if (resolved.if) {
    const ifRule = buildConditionRule(resolved.if, root, prefix, false);
    const elseRule = buildConditionRule(resolved.if, root, prefix, true);

    const applyBranch = (
      branch: StandardJsonSchema | undefined,
      rule: DeclarativeRule | undefined,
    ) => {
      if (!branch || !rule) return;
      const resolvedBranch = resolveSchema(branch, root);
      const branchRequired = new Set(resolvedBranch.required ?? []);
      if (resolvedBranch.properties) {
        for (const [key, propSchema] of Object.entries(
          resolvedBranch.properties,
        )) {
          const fullName = prefix ? `${prefix}.${key}` : key;
          const existingField = fieldsByName.get(fullName);
          if (existingField) {
            existingField.visibleWhen = rule;
            if (branchRequired.has(key)) existingField.requiredWhen = rule;
          } else {
            const convertedFields = convertProperty(
              fullName,
              propSchema,
              root,
              false,
              traversal,
            );
            for (const convertedField of convertedFields) {
              convertedField.visibleWhen = rule;
              if (branchRequired.has(key)) convertedField.requiredWhen = rule;
              result.push(convertedField);
              fieldsByName.set(convertedField.name, convertedField);
            }
          }
        }
      }
      for (const reqKey of branchRequired) {
        const fullName = prefix ? `${prefix}.${reqKey}` : reqKey;
        const existingField = fieldsByName.get(fullName);
        if (existingField) {
          existingField.requiredWhen = rule;
        }
      }
    };

    applyBranch(resolved.then, ifRule);
    applyBranch(resolved.else, elseRule);
  }

  traversal.active.delete(identity);
  return result;
}
// Export
/**
 * Converts a standard JSON Schema document (Draft 7+) into this library's `SchemaField[]` format.
 */
export function fromJsonSchema(schema: StandardJsonSchema): SchemaField[] {
  return convertObjectSchema(schema, schema, "");
}
