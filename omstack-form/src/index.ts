"use client";

/**
 * Single public entry point for the `omstack-form` library.
 * Re-exports all components, hooks, store APIs, field widgets, validation helpers,
 * resolvers, DevTools, CSS manager utilities, and TypeScript types.
 */

// Core store & React hooks
export * from "./core/formHooks";

// Form engine, schema mapper, rules, builder, JSON Schema converter
export * from "./form/DynamicForm";
export { useRecovery, type DraftConfig } from "./form/formRecovery";
export { fieldRules, dependentOptions, waiting } from "./form/formRules";

// Unified FormField dispatcher, layout primitives & all field components
export * from "./form/FormField";

// Select & virtualization engine
export * from "./fields/select/Select";
export { useSelect, computeVirtualRange } from "./fields/select/selectEngine";

// Calendar / DatePicker & date engine
export * from "./fields/calendar/DatePicker";
export {
  formatDateDisplay,
  formatTimeDisplay,
  getDaysInMonth,
  getFirstDayOfMonth,
  getLocaleMonthNames,
  getLocaleWeekdayNames,
  isDateDisabled,
  parseStrictDate,
  toIsoDate,
  toIsoDateTime,
  toMidnight,
  type CalendarMode,
  type DateDisplayFormat,
  type DateRangeValue,
  type TimeRangeValue,
} from "./fields/calendar/dateEngine";

// Validation & external schema resolvers
export * from "./validation/validators";
export * from "./validation/resolvers";

// DevTools
export { FormDevTools, type FormDevToolsProps } from "./devtools/DevTools";

// Managed CSS & theming lifecycle
export {
  loadDefaultCss,
  unloadDefaultCss,
  registerCustomCss,
  unregisterCustomCss,
  setCustomCssActive,
  hasActiveCustomCss,
  isDefaultCssLoaded,
  getDefaultCssState,
  getDefaultCssText,
  subscribeDefaultCss,
  resetDefaultCssManager,
  useDefaultCss,
  type DefaultCssStatus,
  type DefaultCssState,
  type UseDefaultCssOptions,
} from "./styles/defaultCssManager";

export {
  OmstackThemeProvider,
  ThemeContext,
  useTheme,
  useResolvedTheme,
  useSystemTheme,
  themeConfigToCssVars,
  mergeThemeConfigs,
  LIGHT_THEME_TOKENS,
  DARK_THEME_TOKENS,
  type ResolvedTheme,
  type ThemeConfig,
  type ThemeContextValue,
  type ThemeProviderProps,
} from "./styles/themeManager";

// Reusable popup positioning utilities
export {
  computePopupPosition,
  getScrollableAncestors,
  getClippingBoundary,
  usePopupPosition,
  type PopupPlacement,
  type ResolvedPopupPlacement,
  type PopupPositionInput,
  type PopupPositionResult,
  type UsePopupPositionOptions,
} from "./utils/popupPosition";

// Utilities & icons
export {
  cn,
  getByPath,
  setByPath,
  deleteByPath,
  unflattenObject,
  tokensToCssVars,
  styleConfigToCssVars,
  checkFieldAccess,
  type RoleAction,
  type PermissionRequirement,
  type FieldSecurityConfig,
  type UserSecurityContext,
  type FieldAccessResult,
} from "./utils/helpers";
export { resolveIcon } from "./utils/icons";
