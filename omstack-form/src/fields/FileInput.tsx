"use client";

// External imports
import React, { useId, useState, useEffect, useRef } from "react";

// Internal imports
import {
  FormFieldWrapper,
  Frame,
  useExtra,
  type ExtraProps,
} from "./FieldWrapper";
import { type CommonFieldProps } from "../types";
import { ClearIcon, FileTextIcon, UploadIcon } from "../utils/icons";

export function fileSize(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KiB";
  return (bytes / 1048576).toFixed(1) + " MiB";
}

type PickerProps = React.ComponentProps<"input"> & {
  inputRef?: React.Ref<HTMLInputElement>;
  action: string;
  detail?: string;
  onFilesDropped?: (files: FileList) => void;
};

export function MediaPicker({
  action, detail, onFilesDropped, inputRef, ...input
}: PickerProps) {
  return (
    <label
      htmlFor={input.id}
      className={onFilesDropped ? "sf-upload sf-dropzone" : "sf-upload"}
      onDragOver={event => {
        if (onFilesDropped) event.preventDefault();
      }}
      onDrop={event => {
        if (!onFilesDropped) return;
        event.preventDefault();
        if (!input.disabled) onFilesDropped(event.dataTransfer.files);
      }}
    >
      <input {...input} ref={inputRef} type="file" />
      <span className="sf-upload-icon" aria-hidden="true"><UploadIcon /></span>
      <span>
        {onFilesDropped && <span>Drop files or </span>}
        <strong>{action}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </label>
  );
}


// Types
export interface FileInputProps extends CommonFieldProps {
  dropzone?: boolean;
  multiple?: boolean;
  accept?: string;
  maxSizeBytes?: number;
  maxFiles?: number;
  maxTotalSizeBytes?: number;
  value?: File[];
  onChange?: (files: File[]) => void;
}

// Helpers
/** Exports an HTML canvas as a JPEG `File` named `photo.jpg` (quality 0.92). */
export function jpeg(canvas: HTMLCanvasElement) {
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], "photo.jpg", { type: "image/jpeg" }))
          : reject(new Error("Image export failed")),
      "image/jpeg",
      0.92,
    ),
  );
}

/** Returns true when a file matches a comma-separated HTML `accept` filter (extension, wildcard MIME, or exact MIME). */
function matchesAcceptFilter(file: File, accept: string): boolean {
  const lowerFileName = file.name.toLowerCase();
  const rules = accept.toLowerCase().split(",");
  return rules.some((rawRule) => {
    const rule = rawRule.trim();
    if (rule.startsWith(".")) return lowerFileName.endsWith(rule);
    if (rule.endsWith("/*")) return file.type.startsWith(rule.slice(0, -1));
    return file.type === rule;
  });
}

/** Shared constraints for picker, drop, and spreadsheet processing. */
export function fileIssue(file: File, accept?: string, maxSizeBytes?: number) {
  if (accept && !matchesAcceptFilter(file, accept)) return "type";
  if (maxSizeBytes !== undefined && file.size > maxSizeBytes) return "size";
  return undefined;
}

// Hooks
/**
 * Creates a temporary object URL for previewing a `File` and revokes it automatically
 * when the file changes or the component unmounts to avoid memory leaks.
 */
export function useUrl(file?: File | null) {
  // State
  const [url, setUrl] = useState("");

  // Effects
  useEffect(() => {
    if (!file) {
      setUrl("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  // Return
  return url;
}

// Component
/**
 * File upload field supporting single/multiple selection, optional drag-and-drop,
 * `accept` type validation, and `maxSizeBytes` enforcement.
 */
const FileInput: React.FC<FileInputProps> = ({
  multiple = false,
  dropzone = false,
  accept,
  maxSizeBytes,
  maxFiles,
  maxTotalSizeBytes,
  value,
  onChange,
  id: externalId,
  name,
  label,
  hint,
  helperText,
  error,
  required,
  disabled: blocked = false,
  readOnly,
  ...wrapperRest
}) => {
  // Hooks
  const generatedId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  // State
  const [internal, setInternal] = useState<File[]>([]);
  const [sizeError, setSizeError] = useState<string | undefined>();

  // Derived values
  const disabled = blocked || readOnly;
  const id = externalId || `${name || "file"}-${generatedId}`;
  const isControlled = value !== undefined;
  const files = isControlled ? value : internal;

  // Event handlers
  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || disabled) return;
    const selectedFiles = Array.from(fileList);

    if (
      accept &&
      selectedFiles.some(file => fileIssue(file, accept) === "type")
    ) {
      setSizeError("File type not accepted");
      return;
    }
    if (maxSizeBytes !== undefined) {
      const oversized = selectedFiles.find(file => fileIssue(file, undefined, maxSizeBytes) === "size");
      if (oversized) {
        setSizeError(`File "${oversized.name}" exceeds max size`);
        return;
      }
    }

    const nextFiles = multiple
      ? [...files, ...selectedFiles]
      : selectedFiles.slice(0, 1);
    if (maxFiles !== undefined && nextFiles.length > maxFiles) {
      setSizeError("Maximum file count is " + maxFiles);
      return;
    }
    if (maxTotalSizeBytes !== undefined &&
        nextFiles.reduce((sum, file) => sum + file.size, 0) > maxTotalSizeBytes) {
      setSizeError("Combined size exceeds " + fileSize(maxTotalSizeBytes));
      return;
    }
    setSizeError(undefined);
    if (!isControlled) setInternal(nextFiles);
    onChange?.(nextFiles);
  };

  // Render
  return (
    <FormFieldWrapper
      id={id}
      label={label}
      hint={hint}
      error={error ?? sizeError}
      helperText={helperText}
      required={required}
      disabled={disabled}
      {...wrapperRest}
    >
      <div className="sf-files">
        <MediaPicker
          id={id}
          name={name}
          inputRef={inputRef}
          multiple={multiple}
          accept={accept}
          disabled={disabled}
          aria-invalid={Boolean(error || sizeError)}
          action={multiple ? "Choose files" : "Choose file"}
          detail={[accept, maxSizeBytes !== undefined && "Max " + fileSize(maxSizeBytes)]
            .filter(Boolean).join(" · ")}
          onFilesDropped={dropzone ? handleFiles : undefined}
          onChange={event => handleFiles(event.target.files)}
        />
        {files.length > 0 && (
          <div className="sf-file-list" aria-live="polite">
            {files.map((f, idx) => (
              <span key={`${f.name}-${idx}`} className="sf-file-row">
                <FileTextIcon />
                <span>{f.name}</span>
                <small>{fileSize(f.size)}</small>
                {!disabled && (
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    className="sf-icon-btn"
                    onClick={() => {
                      const next = files.filter((_, i) => i !== idx);
                      if (inputRef.current) inputRef.current.value = "";
                      setSizeError(undefined);
                      if (!isControlled) setInternal(next);
                      onChange?.(next);
                    }}
                  >
                    <ClearIcon size={15} />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </FormFieldWrapper>
  );
};

/** Multi-file specialization of `FileInput`. */
const MultiFileInput: React.FC<Omit<FileInputProps, "multiple">> = (
  props,
) => <FileInput {...props} multiple />;

/**
 * Image picker with percentage-based crop controls that exports the cropped region
 * to a JPEG `File` (capped at 4096px on the longest edge).
 */
function ImageCrop(props: ExtraProps<File | null>) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, null);
  const imageRef = useRef<HTMLImageElement>(null);

  // State
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [issue, setIssue] = useState("");
  const [crop, setCrop] = useState({ left: 0, top: 0, width: 100, height: 100 });

  // Derived values
  const url = useUrl(selectedFile || value);

  // Event handlers
  function handleFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0];
    if (nextFile) {
      setSelectedFile(nextFile);
      setCrop({ left: 0, top: 0, width: 100, height: 100 });
      setIssue("");
    }
    event.target.value = "";
  }

  async function handleApplyCrop() {
    const source = imageRef.current;
    if (!source?.naturalWidth) return;
    const canvas = document.createElement("canvas");
    const widthUnit = source.naturalWidth / 100;
    const heightUnit = source.naturalHeight / 100;
    // Downscale exports so neither canvas dimension exceeds 4096px.
    const scale = Math.min(
      1,
      4096 / Math.max(widthUnit * crop.width, heightUnit * crop.height),
    );
    canvas.width = Math.max(1, widthUnit * crop.width * scale);
    canvas.height = Math.max(1, heightUnit * crop.height * scale);
    try {
      canvas
        .getContext("2d")!
        .drawImage(
          source,
          crop.left * widthUnit,
          crop.top * heightUnit,
          crop.width * widthUnit,
          crop.height * heightUnit,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      change(await jpeg(canvas));
      setSelectedFile(null);
      setIssue("");
    } catch {
      setIssue("Unable to crop image");
    }
  }

  function handleClearImage() {
    setSelectedFile(null);
    change(null);
  }

  // Render
  return (
    <Frame field={props} id={id} issue={issue}>
      <MediaPicker
        id={id}
        action="Choose image"
        detail="PNG, JPEG or WebP"
        aria-invalid={Boolean(issue || props.error)}
        accept="image/png,image/jpeg,image/webp"
        disabled={locked}
        onChange={handleFileSelect}
      />
      {url && (
        <div className="sf-crop-preview">
          <img
            alt="Crop preview"
            ref={imageRef}
            src={url}
            style={{ display: "block", maxWidth: "100%" }}
            onError={() => setIssue("Cannot open image")}
          />
          {selectedFile && (
            <div
              style={{
                position: "absolute",
                left: crop.left + "%",
                top: crop.top + "%",
                width: crop.width + "%",
                height: crop.height + "%",
                boxShadow: "0 0 0 9999px #0008",
                outline: "2px solid white",
              }}
            />
          )}
        </div>
      )}
      {selectedFile && (
        <>
          {(["width", "height", "left", "top"] as const).map((key) => {
            const min = key === "width" || key === "height" ? 1 : 0;
            let max = 100;
            if (key === "left") max = 100 - crop.width;
            else if (key === "top") max = 100 - crop.height;

            return (
              <label className="sf-crop-range" key={key}>
                {key}{" "}
                <input
                  type="range"
                  min={min}
                  max={max}
                  disabled={locked}
                  value={crop[key]}
                  style={{ "--sf-progress": max > min ? (crop[key] - min) * 100 / (max - min) + "%" : "0%" } as React.CSSProperties}
                  onChange={(e) => {
                    const next = { ...crop, [key]: Number(e.target.value) };
                    setCrop({
                      ...next,
                      left: Math.min(next.left, 100 - next.width),
                      top: Math.min(next.top, 100 - next.height),
                    });
                  }}
                />
                <span>{crop[key]}%</span>
              </label>
            );
          })}
          <button className="sf-media-action" type="button" disabled={locked} onClick={handleApplyCrop}>
            Apply crop
          </button>
        </>
      )}
      {(selectedFile || value) && (
        <button type="button" disabled={locked} onClick={handleClearImage}>
          Clear image
        </button>
      )}
    </Frame>
  );
}

// Export
export { FileInput, MultiFileInput, ImageCrop };
