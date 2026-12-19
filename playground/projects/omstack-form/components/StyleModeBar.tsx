import { useState, type ReactNode } from "react";
import { useDefaultCss } from "@omstack/form";
import externalThemeCss from "../styles/custom-theme.css?raw";

export type StyleMode = "default" | "external" | "tokens";

interface StyleScopeProps {
  children: ReactNode;
}

const TOKEN_OVERRIDES: React.CSSProperties = {
  "--sf-primary": "#7c3aed",
  "--sf-primary-hover": "#6d28d9",
  "--sf-border": "#c4b5fd",
  "--sf-border-hover": "#8b5cf6",
  "--sf-focus-ring": "rgba(124, 58, 237, 0.22)",
  "--sf-radius": "10px",
  "--sf-input-height": "42px",
} as React.CSSProperties;

export function StyleScope({ children }: StyleScopeProps) {
  const [mode, setMode] = useState<StyleMode>("default");

  // Properly applies default library CSS or swaps in the external custom CSS file.
  const cssState = useDefaultCss({
    id: "omstack-form-playground",
    autoLoadDefault: true,
    customCss: mode === "external" ? externalThemeCss : false,
  });

  return (
    <div className="pg-stack">
      <div className="pg-callout pg-row" style={{ justifyContent: "space-between" }}>
        <div className="pg-row">
          <strong style={{ fontSize: 13 }}>Style Mode:</strong>
          <button
            type="button"
            className={`pg-btn ${mode === "default" ? "pg-btn--primary" : ""}`}
            onClick={() => setMode("default")}
          >
            Default CSS
          </button>
          <button
            type="button"
            className={`pg-btn ${mode === "external" ? "pg-btn--primary" : ""}`}
            onClick={() => setMode("external")}
          >
            External Custom CSS
          </button>
          <button
            type="button"
            className={`pg-btn ${mode === "tokens" ? "pg-btn--primary" : ""}`}
            onClick={() => setMode("tokens")}
          >
            Token Overrides (--sf-*)
          </button>
        </div>
        <span style={{ fontSize: 12, color: "var(--pg-muted)" }}>
          status: <strong>{cssState.status}</strong> | customCss:{" "}
          <strong>{cssState.hasCustomCss ? "active" : "off"}</strong>
        </span>
      </div>

      <div style={mode === "tokens" ? TOKEN_OVERRIDES : undefined}>{children}</div>
    </div>
  );
}
