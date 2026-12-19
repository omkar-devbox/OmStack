import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FileInput, MultiFileInput, ImageCrop } from "../../src/fields/FileInput";
import { CameraCapture, BarcodeScanner, VoiceInput } from "../../src/fields/MediaInput";
import { SpreadsheetImport } from "../../src/fields/SpreadsheetImport";

it("keeps native media inputs, capture hints and manual alternatives available", () => {
  const view = render(<>
    <FileInput label="Document" accept=".pdf" />
    <MultiFileInput label="Attachments" disabled />
    <ImageCrop label="Crop" />
    <CameraCapture label="Photo" />
    <SpreadsheetImport label="Sheet" />
    <BarcodeScanner label="Code" />
    <VoiceInput label="Speech" />
  </>);
  expect(view.container.querySelectorAll(".sf-upload input[type=file]")).toHaveLength(5);
  expect(screen.getByLabelText("Document")).toHaveAttribute("accept", ".pdf");
  expect(screen.getByLabelText("Attachments")).toBeDisabled();
  expect(screen.getByLabelText("Crop")).toHaveAttribute("accept", "image/png,image/jpeg,image/webp");
  expect(screen.getByLabelText("Photo")).toHaveAttribute("capture", "environment");
  expect(screen.getByLabelText("Sheet")).toHaveAttribute("accept", ".csv,.xlsx");
  expect(screen.getByLabelText("Code")).toBeEnabled();
  expect(screen.getByRole("button", { name: "Dictate" })).toHaveAttribute("aria-pressed", "false");
});

it("retains the other files after a drop and removal", () => {
  const change = vi.fn();
  render(<MultiFileInput label="Files" dropzone onChange={change} />);
  const files = [new File(["a"], "one.csv"), new File(["bb"], "two.csv")];
  fireEvent.drop(screen.getByText("Drop files or"), { dataTransfer: { files } });
  fireEvent.click(screen.getByRole("button", { name: "Remove one.csv" }));
  expect(change).toHaveBeenLastCalledWith([files[1]]);
  expect(screen.getByText("2 B")).toBeInTheDocument();
});

it("shows a keyboard-accessible spreadsheet preview and clears it", () => {
  render(<SpreadsheetImport defaultValue={[["Product", "Units"], ["Tea", "5"]]} />);
  expect(screen.getByRole("region", {name:"Spreadsheet preview"})).toHaveAttribute("tabindex","0");
  expect(screen.getByText("Tea")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clear table" }));
  expect(screen.queryByRole("table")).toBeNull();
});

it("limits aggregate file count and size without emitting rejected values", () => {
  const change = vi.fn();
  render(<MultiFileInput label="Files" maxFiles={2} maxTotalSizeBytes={3} onChange={change} />);
  const choose = (...files: File[]) => fireEvent.change(screen.getByLabelText("Files"), {target:{files}});
  const file = new File(["ab"], "sample.txt");
  choose(file);
  choose(file);
  expect(screen.getByRole("alert")).toHaveTextContent("Combined size");
  choose(file, file);
  expect(screen.getByRole("alert")).toHaveTextContent("Maximum file count");
  expect(change).toHaveBeenCalledTimes(1);
});

it("stops a camera stream that arrives after unmount", async () => {
  const stop = vi.fn();
  let grant!: (stream: unknown) => void;
  const original = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: () => new Promise(resolve => { grant = resolve; }) },
  });
  try {
    const view = render(<CameraCapture label="Photo" />);
    fireEvent.click(screen.getByText("Start camera"));
    view.unmount();
    grant({ getTracks: () => [{ stop }] });
    await Promise.resolve();
    expect(stop).toHaveBeenCalledTimes(1);
  } finally {
    if (original) Object.defineProperty(navigator, "mediaDevices", original);
    else Reflect.deleteProperty(navigator, "mediaDevices");
  }
});
