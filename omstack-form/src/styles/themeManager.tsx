"use client";

// External imports
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";

// Internal imports
import { TOKEN_VAR_MAP } from "../utils/helpers";
import { DefaultCssContext, useDefaultCss } from "./defaultCssManager";
import { type FormThemeTokens, type ThemeMode } from "../types";

// Types
export type ResolvedTheme = "light" | "dark";

/**
 * Friendly theme configuration accepted by `themeConfig` props.
 * Supports concise token aliases (`primary`, `background`, `surface`, `text`,
 * `border`, `error`, etc.) alongside all existing `FormThemeTokens` keys.
 */
export interface ThemeConfig extends FormThemeTokens {
  primary?: string;
  primaryHover?: string;
  background?: string;
  surface?: string;
  muted?: string;
  border?: string;
  borderHover?: string;
  focusRing?: string;
  error?: string;
  success?: string;
  successBg?: string;
  warning?: string;
  warningBg?: string;
  radius?: string;
  shadow?: string;
}

export interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  themeConfig?: ThemeConfig;
}

export interface ThemeProviderProps {
  theme?: ThemeMode;
  themeConfig?: ThemeConfig;
  children: React.ReactNode;
}

// Constants
export const LIGHT_THEME_TOKENS: Readonly<Record<string, string>> = Object.freeze({
  "--sf-primary": "#2563eb",
  "--sf-on-primary": "#ffffff",
  "--sf-primary-hover": "#1d4ed8",
  "--sf-bg": "#ffffff",
  "--sf-surface": "#f8fafc",
  "--sf-text": "#0f172a",
  "--sf-muted": "#52647a",
  "--sf-border": "#cbd5e1",
  "--sf-border-hover": "#94a3b8",
  "--sf-focus-ring": "rgba(37, 99, 235, 0.22)",
  "--sf-error": "#dc2626",
  "--sf-error-bg": "#fef2f2",
  "--sf-success": "#15803d",
  "--sf-success-bg": "#f0fdf4",
  "--sf-warning": "#b45309",
  "--sf-warning-bg": "#fffbeb",
  "--sf-disabled-bg": "#f1f5f9",
  "--sf-disabled-text": "#94a3b8",
  "--sf-radius": "6px",
  "--sf-shadow-popup":
    "0 12px 28px -6px rgba(15, 23, 42, 0.14), 0 4px 12px -2px rgba(15, 23, 42, 0.08)",
});

export const DARK_THEME_TOKENS: Readonly<Record<string, string>> = Object.freeze({
  "--sf-primary": "#60a5fa",
  "--sf-on-primary": "#0f172a",
  "--sf-primary-hover": "#3b82f6",
  "--sf-bg": "#0f172a",
  "--sf-surface": "#1e293b",
  "--sf-text": "#f1f5f9",
  "--sf-muted": "#94a3b8",
  "--sf-border": "#334155",
  "--sf-border-hover": "#475569",
  "--sf-focus-ring": "rgba(96, 165, 250, 0.28)",
  "--sf-error": "#f87171",
  "--sf-error-bg": "rgba(239, 68, 68, 0.14)",
  "--sf-success": "#4ade80",
  "--sf-success-bg": "rgba(34, 197, 94, 0.14)",
  "--sf-warning": "#fbbf24",
  "--sf-warning-bg": "rgba(245, 158, 11, 0.14)",
  "--sf-disabled-bg": "#1e293b",
  "--sf-disabled-text": "#94a3b8",
  "--sf-radius": "6px",
  "--sf-shadow-popup":
    "0 16px 32px -6px rgba(0, 0, 0, 0.5), 0 4px 12px -2px rgba(0, 0, 0, 0.35)",
});

const THEME_CONFIG_VAR_MAP: Record<keyof ThemeConfig, string> = {
  ...TOKEN_VAR_MAP,
  // Friendly ThemeConfig aliases
  primary: "--sf-primary",
  primaryHover: "--sf-primary-hover",
  background: "--sf-bg",
  surface: "--sf-surface",
  muted: "--sf-muted",
  border: "--sf-border",
  borderHover: "--sf-border-hover",
  focusRing: "--sf-focus-ring",
  error: "--sf-error",
  success: "--sf-success",
  successBg: "--sf-success-bg",
  warning: "--sf-warning",
  warningBg: "--sf-warning-bg",
  radius: "--sf-radius",
  shadow: "--sf-shadow-popup",
};

const MEDIA_QUERY = "(prefers-color-scheme: dark)";

// Context
export const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  themeConfig: undefined,
});

// Helpers
function getSystemPreference(): ResolvedTheme {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return "light";
  }
  return window.matchMedia(MEDIA_QUERY).matches ? "dark" : "light";
}

/**
 * Converts a `ThemeConfig` object into scoped `--sf-*` CSS custom properties.
 * Returns `undefined` when no overrides are present so callers avoid empty inline style objects.
 */
export function themeConfigToCssVars(
  themeConfig?: ThemeConfig,
): CSSProperties | undefined {
  if (!themeConfig) return undefined;
  const vars: Record<string, string> = {};
  let hasEntries = false;

  for (const key of Object.keys(themeConfig) as Array<keyof ThemeConfig>) {
    const value = themeConfig[key];
    const cssVar = THEME_CONFIG_VAR_MAP[key];
    if (value && cssVar) {
      vars[cssVar] = value;
      hasEntries = true;
    }
  }

  return hasEntries ? (vars as CSSProperties) : undefined;
}

/**
 * Merges a parent `ThemeConfig` with instance-level overrides.
 */
export function mergeThemeConfigs(
  parent?: ThemeConfig,
  override?: ThemeConfig,
): ThemeConfig | undefined {
  if (!parent && !override) return undefined;
  if (!parent) return override;
  if (!override) return parent;
  return { ...parent, ...override };
}

/**
 * Tracks the operating system's `prefers-color-scheme` preference.
 * Only subscribes to media query listeners when `enabled` is true.
 */
export function useSystemTheme(enabled = true): ResolvedTheme {
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    enabled ? getSystemPreference() : "light",
  );

  useEffect(() => {
    if (
      !enabled ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    const mediaQuery = window.matchMedia(MEDIA_QUERY);
    const updateTheme = () => {
      setSystemTheme(mediaQuery.matches ? "dark" : "light");
    };

    // Sync immediately in case preference changed between initial render and effect.
    updateTheme();

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", updateTheme);
      return () => mediaQuery.removeEventListener("change", updateTheme);
    }
    // Legacy Safari fallback
    mediaQuery.addListener(updateTheme);
    return () => mediaQuery.removeListener(updateTheme);
  }, [enabled]);

  return systemTheme;
}

/**
 * Resolves the active theme mode (`"light"`, `"dark"`, or `"system"`) and merged
 * `themeConfig` tokens for the current SDK instance.
 *
 * Explicit props override enclosing `ThemeProvider` context; when neither is set,
 * the SDK defaults to `"light"` mode.
 */
export function useResolvedTheme(
  themeProp?: ThemeMode,
  themeConfigProp?: ThemeConfig,
): {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  themeConfig?: ThemeConfig;
  themeVars?: CSSProperties;
} {
  const context = useContext(ThemeContext);
  const effectiveTheme: ThemeMode = themeProp ?? context.theme ?? "light";
  const systemTheme = useSystemTheme(effectiveTheme === "system");
  const resolvedTheme: ResolvedTheme =
    effectiveTheme === "system" ? systemTheme : effectiveTheme;

  const mergedConfig = useMemo(
    () => mergeThemeConfigs(context.themeConfig, themeConfigProp),
    [context.themeConfig, themeConfigProp],
  );

  const themeVars = useMemo(
    () => themeConfigToCssVars(mergedConfig),
    [mergedConfig],
  );

  return {
    theme: effectiveTheme,
    resolvedTheme,
    themeConfig: mergedConfig,
    themeVars,
  };
}

/**
 * React context hook returning the nearest enclosing `OmstackForm` / `ThemeProvider` theme state.
 */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

/**
 * Scoped theme provider allowing multiple independent `omstack-form` instances
 * to use different Light/Dark/System modes and custom token overrides.
 */
export const OmstackThemeProvider: React.FC<ThemeProviderProps> = ({
  theme,
  themeConfig,
  children,
}) => {
  const {
    theme: effectiveTheme,
    resolvedTheme,
    themeConfig: mergedConfig,
  } = useResolvedTheme(theme, themeConfig);

  const contextValue = useMemo<ThemeContextValue>(
    () => ({
      theme: effectiveTheme,
      resolvedTheme,
      themeConfig: mergedConfig,
    }),
    [effectiveTheme, resolvedTheme, mergedConfig],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

/** Standalone surfaces that do not render a FormFieldWrapper. */
export function useControlTheme(
  unstyled = false,
  theme?: ThemeMode,
  config?: ThemeConfig,
) {
  const enabled = useContext(DefaultCssContext);
  useDefaultCss({ autoLoadDefault: enabled && !unstyled });
  const { resolvedTheme, themeVars } = useResolvedTheme(theme, config);
  return { "data-sf-theme": resolvedTheme, style: themeVars };
}
