"use client";

// External imports
import { useRef } from "react";

// Internal imports
import { Frame, useExtra, type ExtraProps } from "./FieldWrapper";

// Constants
const TOOLBAR_ACTIONS = [
  { label: "Bold", start: "**", end: "**" },
  { label: "Italic", start: "_", end: "_" },
  { label: "Heading", start: "## ", end: "" },
  { label: "List", start: "- ", end: "" },
] as const;

// Helpers
/** Renders a single line of lightweight markdown-like text with headings, bullets, bold, and italic. */
function renderPreviewLine(line: string, lineIndex: number) {
  const Tag = line.startsWith("## ") ? "h3" : "div";
  const normalizedLine = line.replace(/^## /, "").replace(/^- /, "• ");
  const segments = normalizedLine.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);

  return (
    <Tag key={lineIndex}>
      {segments.map((segment, segmentIndex) => {
        // Splitting with a capturing group places plain text at even indices and matches at odd indices.
        if (segmentIndex % 2 === 0) return segment;
        if (segment.startsWith("**")) {
          return <strong key={segmentIndex}>{segment.slice(2, -2)}</strong>;
        }
        return <em key={segmentIndex}>{segment.slice(1, -1)}</em>;
      })}
    </Tag>
  );
}

// Component
/**
 * Lightweight rich-text editor backed by a textarea with formatting toolbar buttons
 * and a live preview pane supporting headings, bullet lists, bold, and italic syntax.
 */
function RichTextEditor(props: ExtraProps) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, "");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Event handlers
  function handleWrapSelection(start: string, end = start) {
    const textarea = textareaRef.current!;
    const selectionStart = textarea.selectionStart;
    const selectionEnd = textarea.selectionEnd;
    const nextValue =
      value.slice(0, selectionStart) +
      start +
      value.slice(selectionStart, selectionEnd) +
      end +
      value.slice(selectionEnd);

    change(nextValue);
    // Restore focus and selection after React commits the updated textarea value.
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(
        selectionStart + start.length,
        selectionEnd + start.length,
      );
    });
  }

  // Render
  return (
    <Frame field={props} id={id}>
      <div className="sf-format-actions" role="group" aria-label="Formatting">
        {TOOLBAR_ACTIONS.map(({ label, start, end }) => (
          <button
            type="button"
            key={label}
            disabled={locked}
            onClick={() => handleWrapSelection(start, end)}
          >
            {label}
          </button>
        ))}
      </div>
      <textarea
        ref={textareaRef}
        id={id}
        name={props.name}
        disabled={props.disabled}
        readOnly={props.readOnly}
        rows={5}
        className="sf-textarea"
        value={value}
        placeholder={props.placeholder}
        onChange={(e) => change(e.target.value)}
      />
      <div aria-label="Preview" hidden={!value} className="sf-preview">
        {value.split("\n").map(renderPreviewLine)}
      </div>
    </Frame>
  );
}

// Export
export { RichTextEditor };
