"use client";

// External imports
import { useState } from "react";

// Internal imports
import { Frame, useExtra, type ExtraProps } from "./FieldWrapper";

import { fileIssue, MediaPicker } from "./FileInput";

// Helpers
/**
 * Parses RFC-4180 style CSV text into a 2D array of cell strings.
 * Strips an optional UTF-8 BOM and enforces row/column limits to guard against oversized inputs.
 *
 * @throws {Error} When the table exceeds limits or contains an unclosed quote.
 */
export function parseCSV(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  function finishRow() {
    if (rows.length >= 10000 || row.length > 512) throw Error("Table too large");
    rows.push(row);
    row = [];
  }

  // Strip optional UTF-8 BOM exported by spreadsheet apps.
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index++) {
    const char = source[index];
    if (char === '"') {
      if (inQuotes && source[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && (char === "," || char === "\n" || char === "\r")) {
      row.push(field);
      field = "";
      if (char !== ",") {
        finishRow();
        if (char === "\r" && source[index + 1] === "\n") index++;
      }
      if (row.length >= 512) {
        throw Error("Table too large");
      }
    } else {
      field += char;
    }
  }

  if (inQuotes) throw Error("Unclosed CSV quote");
  if (field || row.length) {
    row.push(field);
    finishRow();
  }
  return rows;
}

/**
 * Parses the first worksheet of an `.xlsx` workbook buffer into a 2D array of cell strings
 * without external dependencies using `DecompressionStream` and `DOMParser`.
 *
 * Enforces entry count, decompressed size (8 MB), row (10,000), column (512), and DOCTYPE checks.
 */
export async function parseXLSX(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder();
  const readUint16 = (offset: number) => view.getUint16(offset, true);
  const readUint32 = (offset: number) => view.getUint32(offset, true);

  // Locate the ZIP End of Central Directory record signature (0x06054b50).
  let eocdOffset = bytes.length - 22;
  while (eocdOffset >= 0 && readUint32(eocdOffset) !== 0x06054b50) eocdOffset--;
  if (eocdOffset < 0 || readUint16(eocdOffset + 10) > 4096) {
    throw Error("Invalid or oversized workbook");
  }

  const entries = new Map<string, number>();
  let entryOffset = readUint32(eocdOffset + 16);
  const entryCount = readUint16(eocdOffset + 10);
  for (let i = 0; i < entryCount; i++) {
    // Verify ZIP Central Directory File Header signature (0x02014b50).
    if (readUint32(entryOffset) !== 0x02014b50) {
      throw Error("Invalid ZIP directory");
    }
    const nameLength = readUint16(entryOffset + 28);
    const extraLength = readUint16(entryOffset + 30);
    const commentLength = readUint16(entryOffset + 32);
    const name = decoder.decode(
      bytes.subarray(entryOffset + 46, entryOffset + 46 + nameLength),
    );
    entries.set(name, entryOffset);
    entryOffset += 46 + nameLength + extraLength + commentLength;
  }

  async function readXmlEntry(name: string) {
    const centralDirOffset = entries.get(name);
    if (centralDirOffset === undefined) throw Error("Missing worksheet");

    const localHeaderOffset = readUint32(centralDirOffset + 42);
    const dataStart =
      localHeaderOffset +
      30 +
      readUint16(localHeaderOffset + 26) +
      readUint16(localHeaderOffset + 28);
    const compressionMethod = readUint16(centralDirOffset + 10);
    // Support only ZIP compression methods 0 (stored) and 8 (deflate-raw).
    if (compressionMethod !== 0 && compressionMethod !== 8) {
      throw Error("Unsupported Excel compression");
    }

    const compressedSize = readUint32(centralDirOffset + 20);
    const entryBytes = bytes.subarray(dataStart, dataStart + compressedSize);
    const stream = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        controller.enqueue(entryBytes);
        controller.close();
      },
    });
    const reader = (
      compressionMethod === 8
        ? stream.pipeThrough(new DecompressionStream("deflate-raw"))
        : stream
    ).getReader();

    let totalBytes = 0;
    let source = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.length;
      if (totalBytes > 8_000_000) {
        await reader.cancel();
        throw Error("Sheet exceeds 8 MB");
      }
      source += decoder.decode(value, { stream: true });
    }
    source += decoder.decode();

    // Reject DOCTYPE declarations to avoid DTD/entity expansion payloads.
    if (/<!DOCTYPE/i.test(source)) throw Error("Invalid XML");
    const doc = new DOMParser().parseFromString(source, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Invalid Excel XML");
    return doc;
  }

  const sharedStrings = entries.has("xl/sharedStrings.xml")
    ? Array.from(
        (await readXmlEntry("xl/sharedStrings.xml")).querySelectorAll("si"),
        (item) => item.textContent ?? "",
      )
    : [];
  const firstSheetName = [...entries.keys()]
    .filter((entryName) => /^xl\/worksheets\/sheet\d+\.xml$/.test(entryName))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))[0];
  const rowElements = (await readXmlEntry(firstSheetName)).querySelectorAll(
    "sheetData row",
  );
  if (rowElements.length > 10000) throw Error("Too many rows");

  return Array.from(rowElements, (rowElement) => {
    const row: string[] = [];
    for (const cell of rowElement.querySelectorAll("c")) {
      let colIndex = 0;
      const columnLetters = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0] ?? "";
      for (const letter of columnLetters) {
        colIndex = colIndex * 26 + letter.charCodeAt(0) - 64;
      }
      if (colIndex > 512 || row.length >= 512) throw Error("Too many columns");

      const rawValue = cell.querySelector("v")?.textContent ?? "";
      const cellType = cell.getAttribute("t");
      let cellValue = rawValue;
      if (cellType === "s") {
        cellValue = sharedStrings[Number(rawValue)] ?? "";
      } else if (cellType === "inlineStr") {
        cellValue = cell.querySelector("is")?.textContent ?? "";
      }
      row[colIndex ? colIndex - 1 : row.length] = cellValue;
    }
    return Array.from(row, (cellValue) => cellValue ?? "");
  });
}

// Component
/**
 * File importer field that parses `.csv` and `.xlsx` spreadsheets client-side (up to 5 MB)
 * and displays a preview of the first 5 rows and 10 columns.
 */
function SpreadsheetImport(props: ExtraProps<string[][]>) {
  // Hooks
  const { id, value, change, locked } = useExtra(props, []);

  // State
  const [issue, setIssue] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  // Event handlers
  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    // Reset input value so selecting the same file again triggers onChange.
    event.target.value = "";
    setIsBusy(true);
    setIssue("");
    try {
      const violation = fileIssue(file, ".csv,.xlsx", 5_000_000);
      if (violation === "size") throw Error("Maximum file size is 5 MB");
      if (violation === "type") throw Error("Choose CSV or XLSX");
      const parsedRows = /\.csv$/i.test(file.name)
        ? parseCSV(await file.text())
        : await parseXLSX(await file.arrayBuffer());
      change(parsedRows);
    } catch (err) {
      setIssue(err instanceof Error ? err.message : "Import failed");
    } finally {
      setIsBusy(false);
    }
  }

  // Render
  return (
    <Frame field={props} id={id} issue={issue}>
      <MediaPicker
        id={id}
        action="Choose spreadsheet"
        detail="CSV or XLSX · Max 5 MB"
        aria-invalid={Boolean(issue || props.error)}
        aria-busy={isBusy}
        disabled={locked || isBusy}
        accept=".csv,.xlsx"
        onChange={handleFileChange}
      />
      <small role="status">{isBusy ? "Reading…" : value.length + " rows"}</small>
      {value.length > 0 && (
        <>
          <div className="sf-sheet-preview" role="region" aria-label="Spreadsheet preview" tabIndex={0}>
            <table>
              <tbody>
                {value.slice(0, 5).map((row, i) => (
                  <tr key={i}>
                    {row.slice(0, 10).map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" disabled={locked} onClick={() => change([])}>
            Clear table
          </button>
        </>
      )}
    </Frame>
  );
}

// Export
export { SpreadsheetImport };
