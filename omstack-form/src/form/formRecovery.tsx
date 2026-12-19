"use client";

// External imports
import { useEffect, useRef, useState } from "react";

// Internal imports
import { type FormStore } from "../core/formHooks";
import { type SchemaField } from "../types";
import { isPrivateField } from "./formMapper";
import { deleteByPath, getByPath, setByPath } from "../utils/helpers";

// Types
type Snapshot = Record<string, unknown>;

export interface DraftConfig {
  key: string;
  fields: string[];
  delayMs?: number;
}

// Hooks
/**
 * Provides optional draft auto-save/restore (via `localStorage`) and undo/redo history for a form store.
 * Sensitive, PII, read-only, computed, and role-restricted fields are excluded from draft persistence.
 *
 * @param store Active form store instance to observe and restore snapshots into.
 * @param fields Normalized schema fields used to filter which values are safe to persist.
 * @param draft Optional draft persistence configuration (`key`, allow-listed `fields`, and debounce `delayMs`).
 * @param history Enables in-memory undo/redo snapshot tracking (capped at 50 entries).
 * @returns Recovery UI controls, a post-submit cleanup callback, and a ref flagging active restores.
 */
export function useRecovery(
  store: FormStore,
  fields: SchemaField[],
  draft?: DraftConfig,
  history = false,
  options?: { limit?: number; excludePrivate?: boolean },
) {
  // Hooks
  // Suppresses recording undo snapshots and clearing dependent fields while a restore/reset is in flight.
  const restoringRef = useRef(false);
  const undoStackRef = useRef<Snapshot[]>([]);
  const redoStackRef = useRef<Snapshot[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // State
  const [notice, setNotice] = useState("");
  const [pendingDraft, setPendingDraft] = useState<Snapshot>();
  // Dummy counter incremented to re-render undo/redo button disabled states when mutable refs change.
  const [, setVersion] = useState(0);

  // Derived values
  const storageKey = draft?.key ? "om:draft:" + draft.key : "";
  const fieldNames = fields
    .filter(
      (field) =>
        draft?.fields.includes(field.name) &&
        !isPrivateField(field) &&
        !field.readOnly &&
        !field.computed,
    )
    .map((field) => field.name);
  // Stable string key so effects only re-run when the allow-listed field names actually change.
  const fingerprint = JSON.stringify(fieldNames);
  const limit = Number.isFinite(options?.limit) ? Math.max(0, Math.floor(options!.limit!)) : 50;
  const excluded = options?.excludePrivate ? fields.filter(isPrivateField).map(f => f.name) : [];
  const privacyKey = JSON.stringify(excluded);
  const snapshot = (values: Snapshot) =>
    excluded.reduce((state, name) => deleteByPath(state, name), values);

  useEffect(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    setPendingDraft(undefined);
  }, [store, storageKey, privacyKey, fingerprint]);

  // Event handlers
  function handleClearDraft() {
    clearTimeout(timerRef.current);
    setPendingDraft(undefined);
    try {
      if (storageKey && typeof localStorage !== "undefined") {
        localStorage.removeItem(storageKey);
      }
      setNotice("");
    } catch {
      setNotice("Draft storage unavailable");
    }
  }

  function handleMoveHistory(sourceStack: Snapshot[], targetStack: Snapshot[]) {
    const nextSnapshot = sourceStack.pop();
    if (!nextSnapshot) return;
    const current = store.getValues();
    targetStack.push(snapshot(current));
    restoringRef.current = true;
    try {
      store.restoreValues(excluded.reduce((state, name) =>
        setByPath(state, name, getByPath(current, name)), nextSnapshot));
    } finally {
      restoringRef.current = false;
    }
    setVersion((version) => version + 1);
  }

  function handleSubmitted() {
    handleClearDraft();
    undoStackRef.current = [];
    redoStackRef.current = [];
    setVersion((version) => version + 1);
  }

  const controls =
    history || storageKey ? (
      <div className="sf-recovery">
        {history && (
          <>
            <button
              type="button"
              disabled={!undoStackRef.current.length}
              onClick={() =>
                handleMoveHistory(undoStackRef.current, redoStackRef.current)
              }
            >
              Undo
            </button>
            <button
              type="button"
              disabled={!redoStackRef.current.length}
              onClick={() =>
                handleMoveHistory(redoStackRef.current, undoStackRef.current)
              }
            >
              Redo
            </button>
          </>
        )}
        {pendingDraft && (
          <button
            type="button"
            onClick={() => {
              restoringRef.current = true;
              try {
                store.setValues(pendingDraft);
              } finally {
                restoringRef.current = false;
              }
              setPendingDraft(undefined);
            }}
          >
            Restore draft
          </button>
        )}
        {storageKey && (
          <button type="button" onClick={handleClearDraft}>
            Discard draft
          </button>
        )}
        <span role="status">{notice}</span>
      </div>
    ) : null;

  // Effects
  useEffect(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    setPendingDraft(undefined);
    if (!storageKey || typeof localStorage === "undefined") return;
    try {
      const savedRaw = localStorage.getItem(storageKey);
      if (savedRaw) {
        const parsedDraft = JSON.parse(savedRaw);
        const safeDraftEntries = fieldNames
          .filter(
            (fieldName) =>
              Object.prototype.hasOwnProperty.call(parsedDraft, fieldName) &&
              ["string", "number", "boolean"].includes(
                typeof parsedDraft[fieldName],
              ),
          )
          .map((fieldName) => [fieldName, parsedDraft[fieldName]]);
        const validDraft = Object.fromEntries(safeDraftEntries);
        if (Object.keys(validDraft).length) setPendingDraft(validDraft);
      }
    } catch {
      setNotice("Could not read draft");
    }
  }, [store, storageKey, fingerprint, privacyKey]);

  useEffect(() => {
    if (!history && !storageKey) return;
    let previousValues = store.getValues();
    const unsubscribe = store.subscribeValues(() => {
      const currentValues = store.getValues();
      if (previousValues === currentValues) return;
      if (history && !restoringRef.current) {
        undoStackRef.current.push(snapshot(previousValues));
        if (undoStackRef.current.length > limit) undoStackRef.current.shift();
        redoStackRef.current = [];
        setVersion((version) => version + 1);
      }
      previousValues = currentValues;
      // Avoid overwriting an unaccepted restored draft before the user restores or discards it.
      if (!storageKey || pendingDraft) return;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const primitiveEntries = fieldNames
          .map((fieldName) => [fieldName, getByPath(currentValues, fieldName)])
          .filter(([, fieldVal]) =>
            ["string", "number", "boolean"].includes(typeof fieldVal),
          );
        const selectedDraft = Object.fromEntries(primitiveEntries);
        try {
          if (typeof localStorage !== "undefined") {
            localStorage.setItem(storageKey, JSON.stringify(selectedDraft));
            setNotice("Draft saved");
          }
        } catch {
          setNotice("Could not save draft");
        }
      }, draft?.delayMs ?? 400);
    });
    return () => {
      unsubscribe();
      clearTimeout(timerRef.current);
    };
  }, [store, history, storageKey, fingerprint, privacyKey, limit, draft?.delayMs, pendingDraft]);

  // Return
  return { controls, submitted: handleSubmitted, restoring: restoringRef };
}
