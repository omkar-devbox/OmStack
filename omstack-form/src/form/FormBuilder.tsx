"use client";

// External imports
import { useMemo, useState } from "react";

// Internal imports
import { type ThemeMode, type SchemaField, type DynamicFormProps } from "../types";
import { builderDefaults, builderTypes, fieldCategories, normalizeSchema } from "./formMapper";
import { useResolvedTheme, type ThemeConfig } from "../styles/themeManager";
import { DynamicForm } from "./DynamicForm";

// Types
export interface FormBuilderProps {
  theme?: ThemeMode;
  themeConfig?: ThemeConfig;
  initialFields?: SchemaField[];
  customFields?: DynamicFormProps["customFields"];
  onChange?: (fields: SchemaField[]) => void;
}

// Constants
const titles: Record<string, string> = {
  tel: "Phone", url: "URL", textarea: "Text area", readonly: "Read only",
  otp: "OTP", pin: "PIN", pan: "PAN", gstin: "GSTIN", "country-phone": "Country phone",
  file: "File upload", "multi-file": "Multiple files", import: "Spreadsheet import",
};

function fieldTitle(type: string) {
  return titles[type] ?? type.charAt(0).toUpperCase() + type.slice(1).replace(/-/g, " ");
}

// Component
/**
 * Visual schema builder allowing users to add, reorder, remove, and edit form fields with a live preview.
 */
function FormBuilder({
  theme,
  themeConfig,
  initialFields = [],
  customFields,
  onChange,
}: FormBuilderProps) {
  const { resolvedTheme, themeVars } = useResolvedTheme(theme, themeConfig);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase().replace(/[- ]/g, "");
  const customTypes = Object.keys(customFields ?? {}).filter(type => !builderTypes.has(type));
  const catalog = customTypes.length ? { ...fieldCategories, Custom: customTypes } : fieldCategories;
  const supportsType = (type: string) => builderTypes.has(type) || customTypes.includes(type);
  const groups = Object.entries(catalog).map(([name, types]) => ({
    name,
    types: types.filter(type => [type, fieldTitle(type), name].some(value =>
      value.toLowerCase().replace(/[- ]/g, "").includes(term))),
  }));
  const count = groups.reduce((total, group) => total + group.types.length, 0);

  // State
  const [fields, setFields] = useState(initialFields);
  const [error, setError] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [jsonText, setJsonText] = useState("");

  // Derived values
  const currentField = fields[selectedIndex];
  const schemaJson = useMemo(() => JSON.stringify(fields, null, 2), [fields]);

  // Event handlers
  function handleSaveFields(nextFields: SchemaField[], nextSelectedIndex: number) {
    try {
      const hasBlankName = nextFields.some((field) => !field.name?.trim());
      const hasDuplicateNames =
        new Set(nextFields.map((field) => field.name)).size !== nextFields.length;
      if (hasBlankName || hasDuplicateNames) {
        throw Error("Use unique field names");
      }
      normalizeSchema(nextFields);
      setFields(nextFields);
      setSelectedIndex(Math.max(0, nextSelectedIndex));
      setJsonText("");
      setError("");
      onChange?.(nextFields);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid field");
    }
  }

  function handleAddField(type: string, insertIndex = fields.length) {
    const multi = type === "multi-select";
    if (multi) type = "select";
    if (!supportsType(type)) return;

    let suffix = 1;
    while (fields.some((field) => field.name === "field" + suffix)) {
      suffix++;
    }

    const nextFields = fields.slice();
    const newField: SchemaField = {
      name: "field" + suffix,
      label: type,
      type,
    };
    if (multi) newField.isMulti = true;
    Object.assign(newField, builderDefaults(type));
    nextFields.splice(insertIndex, 0, newField);
    handleSaveFields(nextFields, insertIndex);
  }

  function handleMoveField(fromIndex: number, toIndex: number) {
    if (!fields[fromIndex] || toIndex < 0 || toIndex > fields.length) return;
    const nextFields = fields.slice();
    const [movedField] = nextFields.splice(fromIndex, 1);
    nextFields.splice(toIndex, 0, movedField);
    handleSaveFields(nextFields, Math.min(toIndex, nextFields.length - 1));
  }

  function handleDropField(payload: string, targetIndex: number) {
    // Drag payloads from existing rows are prefixed with "move:<index>"; palette items carry the field type.
    if (payload.startsWith("move:")) {
      handleMoveField(Number(payload.slice(5)), targetIndex);
    } else {
      handleAddField(payload, targetIndex);
    }
  }

  function handleApplySettings() {
    try {
      const parsedField = JSON.parse(jsonText || JSON.stringify(currentField));
      if (!supportsType(parsedField.type) && parsedField.type !== currentField.type) {
        throw Error();
      }
      if (parsedField.type === "multi-select") {
        parsedField.type = "select";
        parsedField.isMulti = true;
      }
      const nextFields = fields.map((field, index) =>
        selectedIndex === index ? parsedField : field,
      );
      handleSaveFields(nextFields, selectedIndex);
    } catch {
      setError("Check field JSON and type");
    }
  }

  // Render
  return (
    <section className="sf-builder" data-sf-theme={resolvedTheme} style={themeVars}>
      <div className="sf-palette">
        <h3>Add a field</h3>
        <input type="search" aria-label="Search field types" placeholder="Search fields"
          value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === "Escape") setQuery(""); }} />
        <small role="status">{count ? count + (count === 1 ? " result" : " results") : "No matching fields"}</small>
        <div className="sf-catalog">
          {groups.map(({ name, types }) => types.length > 0 && (
            <div key={name} role="group" aria-label={name}>
              <h4>{name}</h4>
              {types.map(type => (
                <button type="button" key={type} draggable
                  onDragStart={event => event.dataTransfer.setData("text/plain", type)}
                  onClick={() => handleAddField(type)}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M8 2v12M2 8h12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                  {fieldTitle(type)}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="sf-editor"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          handleDropField(
            event.dataTransfer.getData("text/plain"),
            fields.length,
          );
        }}
      >
        <h3>Field order</h3>
        {!fields.length && <p>Drop fields here or select a type.</p>}
        {fields.map((field, index) => (
          <div
            className="sf-order-row" key={field.name}
            draggable
            onDragStart={(event) =>
              event.dataTransfer.setData("text/plain", "move:" + index)
            }
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              handleDropField(event.dataTransfer.getData("text/plain"), index);
            }}
          >
            <button
              type="button"
              aria-pressed={selectedIndex === index}
              onClick={() => {
                setSelectedIndex(index);
                setJsonText("");
              }}
            >
              {field.name}
            </button>
            <button
              type="button"
              aria-label={"Move " + field.name + " up"} disabled={!index}
              onClick={() => handleMoveField(index, index - 1)}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={"Move " + field.name + " down"} disabled={index === fields.length - 1}
              onClick={() => handleMoveField(index, index + 1)}
            >
              ↓
            </button>
            <button
              type="button"
              aria-label={"Remove " + field.name}
              onClick={() =>
                handleSaveFields(
                  fields.filter((_, otherIndex) => index !== otherIndex),
                  Math.min(selectedIndex, fields.length - 2),
                )
              }
            >
              Remove
            </button>
          </div>
        ))}
        {currentField && (
          <>
            <h4>Field settings</h4>
            <textarea
              aria-label="Field settings"
              rows={10}
              value={jsonText || JSON.stringify(currentField, null, 2)}
              onChange={(event) => setJsonText(event.target.value)}
            />
            <button type="button" onClick={handleApplySettings}>
              Apply settings
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <h4>Form JSON</h4>
        <textarea
          aria-label="Form JSON"
          readOnly
          rows={8}
          value={schemaJson}
        />
      </div>
      <div>
        <h3>Preview</h3>
        <DynamicForm
          key={schemaJson}
          theme={theme}
          themeConfig={themeConfig}
          customFields={customFields}
          schema={fields}
          onSubmit={() => {}}
          submitLabel="Validate preview"
        />
      </div>
    </section>
  );
}

// Export
export { FormBuilder };

