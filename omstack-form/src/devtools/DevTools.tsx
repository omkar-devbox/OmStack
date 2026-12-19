"use client";

// External imports
import React, { useEffect, useState } from "react";

// Internal imports
import { useControlTheme } from "../styles/themeManager";
import { type FormStore } from "../core/formStore";

// Types
export interface FormDevToolsProps {
  store: FormStore<any>;
  defaultOpen?: boolean;
  sensitiveFields?: string[];
  showSensitiveValues?: boolean;
  position?: "bottom-right" | "bottom-left";
}

type DevToolsTab = "state" | "fields" | "validation" | "history";

// Constants
const TABS: Array<{ id: DevToolsTab; label: string }> = [
  { id: "state", label: "State" },
  { id: "fields", label: "Fields" },
  { id: "validation", label: "Validation" },
  { id: "history", label: "History" },
];

/** Returns the count badge suffix for a DevTools tab, or an empty string if none applies. */
function getTabBadge(
  tabId: DevToolsTab,
  errorCount: number,
  historyCount: number,
): string {
  if (tabId === "validation" && errorCount > 0) {
    return ` (${errorCount})`;
  }
  if (tabId === "history" && historyCount > 0) {
    return ` (${historyCount})`;
  }
  return "";
}

// Component
/**
 * Floating developer tools panel for inspecting a `FormStore`'s live state,
 * registered fields, validation errors, and submission history.
 *
 * Subscribes to both value and metadata updates on `store` and re-renders
 * automatically when either changes.
 */
const FormDevTools: React.FC<FormDevToolsProps> = ({
  store,
  defaultOpen = false,
  sensitiveFields = [],
  showSensitiveValues = false,
  position = "bottom-right",
}) => {
  const theme = useControlTheme();
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<DevToolsTab>("state");
  // Incrementing this counter triggers a re-render because snapshots are read directly from the external store.
  const [, setTick] = useState(0);

  const meta = store.getMetaSnapshot();
  const values = store.getValues();
  const sensitive = (name: string) => !showSensitiveValues &&
    (sensitiveFields.some(path => name === path || name.startsWith(path + ".") || name.startsWith(path + "[")) ||
      /password|secret|token|aadhaar|gstin|(?:^|[. _-])(pan|pin|otp)$/i.test(name));
  function displayValue(value: unknown, name = "") {
    const seen = new WeakSet<object>();
    return JSON.stringify(value, (key, item) => {
      if (sensitive(key || name) || (key && sensitiveFields.some(path =>
        !showSensitiveValues && path.endsWith("." + key)))) return "••••";
      if (typeof item === "bigint") return String(item);
      if (item && typeof item === "object") {
        if (seen.has(item)) return "[Repeated]";
        seen.add(item);
      }
      return item;
    }, name ? undefined : 2);
  }
  const errors = store.getErrors();
  const registeredFields = store.getRegisteredFields();
  const history = store.getSubmissionHistory();
  const errorCount = Object.keys(errors).length;
  const anchorSide = position === "bottom-left" ? "left" : "right";

  useEffect(() => {
    const forceUpdate = () => setTick((tick) => tick + 1);
    const unsubscribeValues = store.subscribeValues(forceUpdate);
    const unsubscribeMeta = store.subscribeMeta(forceUpdate);
    return () => {
      unsubscribeValues();
      unsubscribeMeta();
    };
  }, [store]);

  if (!isOpen) {
    return (
      <button
        {...theme}
        className="sf-dev-launch"
        type="button"
        aria-label="Open Om Form DevTools"
        onClick={() => setIsOpen(true)}
        style={{
          ...theme.style,
          position: "fixed",
          bottom: 16,
          [anchorSide]: 16,
          zIndex: 9999,
          padding: "8px 12px",
          borderRadius: "var(--sf-radius, 6px)",
          border: "1px solid var(--sf-border, #334155)",
          background: "var(--sf-bg, #0f172a)",
          color: "var(--sf-text, #f8fafc)",
          fontSize: "var(--sf-font-size-sm, 13px)",
          fontFamily: "var(--sf-font-family, system-ui)",
          cursor: "pointer",
        }}
      >
        Om DevTools ({errorCount} err)
      </button>
    );
  }

  return (
    <aside
      {...theme}
      className="sf-dev-panel"
      aria-label="Om Form DevTools"
      style={{
        ...theme.style,
        position: "fixed",
        bottom: 16,
        [anchorSide]: 16,
        width: 420,
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "65vh",
        display: "flex",
        flexDirection: "column",
        zIndex: 9999,
        borderRadius: 8,
        border: "1px solid var(--sf-border, #334155)",
        background: "var(--sf-bg, #0f172a)",
        color: "var(--sf-text, #e2e8f0)",
        fontSize: "var(--sf-font-size-sm, 13px)",
        fontFamily: "var(--sf-font-family, system-ui)",
        boxShadow: "var(--sf-shadow-popup)",
      }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "8px 12px",
          borderBottom: "1px solid var(--sf-border, #1e293b)",
        }}
      >
        <strong>Om Form DevTools</strong>
        <button
          type="button"
          aria-label="Close Om Form DevTools"
          onClick={() => setIsOpen(false)}
          style={{
            background: "transparent",
            border: "none",
            color: "var(--sf-muted, #94a3b8)",
            cursor: "pointer",
            fontSize: 14,
          }}
        >
          ×
        </button>
      </header>

      <nav
        role="tablist"
        style={{
          display: "flex",
          gap: 4,
          flexWrap: "wrap",
          padding: "6px 8px",
          borderBottom: "1px solid var(--sf-border, #1e293b)",
        }}
      >
        {TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          const badge = getTabBadge(tab.id, errorCount, history.length);
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: "4px 8px",
                borderRadius: 4,
                border: "none",
                background: isSelected ? "var(--sf-primary-subtle, #334155)" : "transparent",
                color: isSelected ? "var(--sf-text, #f8fafc)" : "var(--sf-muted, #94a3b8)",
                cursor: "pointer",
                fontSize: "var(--sf-font-size-sm, 13px)",
              }}
            >
              {tab.label}
              {badge}
            </button>
          );
        })}
      </nav>

      <div style={{ padding: 12, overflow: "auto", flex: 1 }}>
        {activeTab === "state" && (
          <div>
            <div style={{ marginBottom: 8 }}>
              <strong>Meta:</strong>{" "}
              {`valid=${String(meta.isValid)} dirty=${String(meta.isDirty)} submitting=${String(meta.isSubmitting)} submitted=${String(meta.isSubmitted)} loading=${String(meta.isLoading)} cancelled=${String(meta.isCancelled)} submits=${meta.submitCount}`}
            </div>
            <strong>Values:</strong>
            <pre style={{ margin: "4px 0 0", whiteSpace: "pre-wrap" }}>
              {displayValue(values)}
            </pre>
          </div>
        )}

        {activeTab === "fields" && (
          <div>
            {registeredFields.length === 0 ? (
              <p style={{ margin: 0, color: "var(--sf-muted, #94a3b8)" }}>
                No registered fields.
              </p>
            ) : (
              registeredFields.map((name) => {
                const fieldSnapshot = store.getFieldSnapshot(name);
                return (
                  <div
                    key={name}
                    style={{
                      padding: "6px 0",
                      borderBottom: "1px solid var(--sf-border, #1e293b)",
                    }}
                  >
                    <div>
                      <strong>{name}</strong>{" "}
                      <span style={{ color: "var(--sf-muted, #94a3b8)" }}>
                        {`dirty=${String(fieldSnapshot.dirty)} touched=${String(fieldSnapshot.touched)}`}
                      </span>
                    </div>
                    <div>Value: {displayValue(fieldSnapshot.value, name)}</div>
                    {fieldSnapshot.error && (
                      <div style={{ color: "var(--sf-error, #f87171)" }}>
                        Error: {fieldSnapshot.error}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === "validation" && (
          <div>
            <div style={{ marginBottom: 8, display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                onClick={() => {
                  void store.validateForm();
                }}
              >
                Validate Form
              </button>
              <button type="button" onClick={() => store.clearErrors()}>
                Clear Errors
              </button>
            </div>
            {errorCount === 0 ? (
              <p style={{ margin: 0, color: "var(--sf-success, #4ade80)" }}>No validation errors.</p>
            ) : (
              Object.entries(errors).map(([name, firstError]) => {
                const allMessages = store.getFieldErrors(name);
                const errorText =
                  allMessages.length > 1
                    ? allMessages.join("; ")
                    : firstError;
                return (
                  <div key={name} style={{ marginBottom: 6 }}>
                    <strong>{name}:</strong>{" "}
                    <span style={{ color: "var(--sf-error, #f87171)" }}>{errorText}</span>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === "history" && (
          <div>
            {history.length === 0 ? (
              <p style={{ margin: 0, color: "var(--sf-muted, #94a3b8)" }}>No submissions yet.</p>
            ) : (
              history.map((item) => (
                <div
                  key={`${item.id}-${item.timestamp}`}
                  style={{
                    padding: "6px 0",
                    borderBottom: "1px solid var(--sf-border, #1e293b)",
                  }}
                >
                  <div>
                    #{item.id} — <strong>{item.status}</strong> (
                    {new Date(item.timestamp).toLocaleTimeString()})
                  </div>
                  {item.errors && (
                    <div style={{ color: "var(--sf-error, #f87171)" }}>
                      {JSON.stringify(item.errors)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
};

// Export
export { FormDevTools };
