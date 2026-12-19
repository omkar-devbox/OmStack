// Internal imports
import {
  type FieldValidationRules,
  type IndianId,
} from "../validation/validators";
import { getByPath } from "../utils/helpers";
import { type ComputedRule, type DeclarativeRule } from "../types";

// Types
export interface FieldConfig {
  validation?: FieldValidationRules & {
    custom?: string | FieldValidationRules["validate"];
  };
  dependsOn?: string;
  optionsByParent?: Record<
    string,
    Array<string | number | Record<string, unknown>>
  >;
  clearOnParentChange?: boolean;
  disableUntilParent?: boolean;
}

// Helpers
/**
 * Merges a field's `rules` and `validation` definitions into a single validation rule set.
 * Maps string/function `custom` validators and Indian ID field types onto their canonical rule fields.
 */
export function fieldRules(
  field: FieldConfig & { type?: string; rules?: FieldValidationRules },
) {
  const { custom, ...validation } = field.validation ?? {};
  const rules = { ...field.rules, ...validation };

  if (typeof custom === "string") {
    rules.validatorId = custom;
  }
  if (typeof custom === "function") {
    rules.validate = custom;
  }
  // Indian ID field types automatically enable format validation even without explicit rules.
  const fieldType = field.type ?? "";
  if (["pan", "gstin", "aadhaar"].includes(fieldType)) {
    rules.indianId = fieldType as IndianId;
  }

  return rules;
}

/**
 * Returns the option list corresponding to the current parent value for a dependent field.
 * Returns `undefined` when the field does not define `optionsByParent`, or `[]` when the parent key is missing.
 */
export function dependentOptions(field: FieldConfig, parent: unknown) {
  const optionsMap = field.optionsByParent;
  if (!optionsMap) return undefined;

  const parentKey = String(parent ?? "");
  // Guard with hasOwnProperty so prototype keys (e.g. "toString") are never treated as valid options.
  return Object.prototype.hasOwnProperty.call(optionsMap, parentKey)
    ? optionsMap[parentKey]
    : [];
}

/**
 * Determines whether a dependent field should stay disabled while waiting for a parent value.
 */
export function waiting(field: FieldConfig, parent: unknown) {
  if (!field.dependsOn) return false;

  const shouldDisableUntilParent =
    field.disableUntilParent ?? Boolean(field.optionsByParent);
  const isParentEmpty = parent == null || parent === "";

  return shouldDisableUntilParent && isParentEmpty;
}

/**
 * Evaluates a declarative visibility/requirement/disabled rule against the current form values.
 * An undefined rule defaults to `true`.
 */
export function evaluateRule(
  rule: DeclarativeRule | undefined,
  values: Record<string, unknown>,
): boolean {
  if (!rule) return true;

  if ("all" in rule) {
    return rule.all.every((subRule) => evaluateRule(subRule, values));
  }
  if ("any" in rule) {
    return rule.any.some((subRule) => evaluateRule(subRule, values));
  }

  const actualValue = getByPath(values, rule.field);
  if (rule.eq !== undefined) return actualValue === rule.eq;
  if (rule.neq !== undefined) return actualValue !== rule.neq;
  if (rule.in !== undefined) return rule.in.includes(actualValue);
  if (rule.notIn !== undefined) return !rule.notIn.includes(actualValue);
  if (rule.gt !== undefined) {
    return typeof actualValue === "number" && actualValue > rule.gt;
  }
  if (rule.lt !== undefined) {
    return typeof actualValue === "number" && actualValue < rule.lt;
  }
  if (rule.truthy !== undefined) {
    return rule.truthy ? Boolean(actualValue) : !actualValue;
  }
  return Boolean(actualValue);
}

/**
 * Collects all field paths referenced by a declarative rule (recursively across `all` / `any` branches).
 */
export function extractRuleDependencies(rule?: DeclarativeRule): string[] {
  if (!rule) return [];
  if ("all" in rule) return rule.all.flatMap(extractRuleDependencies);
  if ("any" in rule) return rule.any.flatMap(extractRuleDependencies);
  return [rule.field];
}

/**
 * Computes a derived field value from the configured operation and source field values.
 * Non-numeric operands default to `0`, and division by zero leaves the running value unchanged.
 */
export function evaluateComputed(
  computed: ComputedRule,
  values: Record<string, unknown>,
): unknown {
  const operandValues = computed.fields.map((fieldPath) =>
    getByPath(values, fieldPath),
  );

  switch (computed.op) {
    case "add":
      return operandValues.reduce<number>(
        (total, operand) => total + (Number(operand) || 0),
        0,
      );
    case "subtract": {
      const initialValue = Number(operandValues[0]) || 0;
      return operandValues
        .slice(1)
        .reduce<number>(
          (total, operand) => total - (Number(operand) || 0),
          initialValue,
        );
    }
    case "multiply":
      return operandValues.reduce<number>(
        (total, operand) => total * (Number(operand) || 0),
        1,
      );
    case "divide": {
      const initialValue = Number(operandValues[0]) || 0;
      return operandValues.slice(1).reduce<number>((total, operand) => {
        const divisor = Number(operand);
        // Skip division when divisor is 0 or NaN to avoid returning Infinity/NaN.
        return divisor ? total / divisor : total;
      }, initialValue);
    }
    case "concat":
      return operandValues
        .filter((operand) => operand !== undefined && operand !== null && operand !== "")
        .join(computed.separator ?? " ");
  }
}
