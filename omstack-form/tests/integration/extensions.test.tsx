import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DynamicForm, JsonFormRenderer, FormBuilder } from "../../src/form/DynamicForm";
import {
  isPAN,
  isGSTIN,
  isAadhaar,
  registerValidator,
} from "../../src/validation/validators";
import {
  parseCSV,
  parseXLSX,
  FileInput,
  RichTextEditor,
  CountryPhone,
  StrengthPassword,
  BarcodeScanner,
} from "../../src/form/FormField";
it("applies inline and named validation to JSON forms", async () => {
  registerValidator("customerName", async (v) =>
    v === "Bad" ? "Name unavailable" : undefined,
  );
  const submit = vi.fn();
  render(
    <DynamicForm
      schema={JSON.stringify([
        {
          name: "customer",
          type: "text",
          validation: {
            required: "Enter customer",
            minLength: 3,
            custom: "customerName",
          },
        },
      ])}
      onSubmit={submit}
    />,
  );
  const el = screen.getByRole("textbox");
  fireEvent.submit(el.closest("form")!);
  await screen.findByText("Enter customer");
  fireEvent.change(el, { target: { value: "Bad" } });
  await screen.findByText("Name unavailable");
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(el, { target: { value: "Good" } });
  await waitFor(() =>
    expect(screen.queryByText("Name unavailable")).toBeNull(),
  );
  fireEvent.submit(el.closest("form")!);
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({ customer: "Good" }),
  );
});
it("filters dependent choices and clears stale selections", async () => {
  const change = vi.fn();
  render(
    <DynamicForm
      schema={[
        { name: "state", type: "text" },
        {
          name: "city",
          type: "radio",
          dependsOn: "state",
          optionsByParent: { MH: ["Pune"], GA: ["Panaji"] },
        },
      ]}
      onChange={change}
      onSubmit={() => {}}
    />,
  );
  const el = screen.getByRole("textbox");
  fireEvent.change(el, { target: { value: "MH" } });
  fireEvent.click(screen.getByText("Pune"));
  fireEvent.change(el, { target: { value: "GA" } });
  expect(screen.getByText("Panaji")).toBeInTheDocument();
  expect(change).toHaveBeenLastCalledWith({ state: "GA", city: "" });
});
it("supports custom validation and dependencies in JsonFormRenderer", async () => {
  render(
    <JsonFormRenderer
      schema={[
        {
          name: "state",
          type: "text",
          validation: {
            custom: (v) => (v === "MH" ? "Not available" : undefined),
          },
        },
        {
          name: "city",
          type: "radio",
          dependsOn: "state",
          optionsByParent: { MH: ["Pune"] },
        },
      ]}
    />,
  );
  const el = screen.getByRole("textbox");
  fireEvent.change(el, { target: { value: "MH" } });
  fireEvent.blur(el);
  await screen.findByText("Not available");
  expect(screen.getByText("Pune")).toBeInTheDocument();
});
it("undoes, redoes and restores only allowlisted draft values", async () => {
  const form = (
    <DynamicForm
      history
      draft={{ key: "test", fields: ["note", "pass"], delayMs: 5 }}
      schema={[
        { name: "note" },
        { name: "pass", type: "password", label: "Secret" },
      ]}
      onSubmit={() => {}}
    />
  );
  const first = render(form);
  const el = screen.getByRole("textbox");
  fireEvent.change(el, { target: { value: "hello" } });
  fireEvent.click(screen.getByText("Undo"));
  expect(el).toHaveValue("");
  fireEvent.click(screen.getByText("Redo"));
  expect(el).toHaveValue("hello");
  fireEvent.change(screen.getByLabelText("Secret"), {
    target: { value: "secret" },
  });
  await screen.findByText("Draft saved");
  expect(localStorage.getItem("om:draft:test")).toBe('{"note":"hello"}');
  first.unmount();
  render(form);
  fireEvent.click(screen.getByText("Restore draft"));
  expect(screen.getByRole("textbox")).toHaveValue("hello");
  fireEvent.click(screen.getByText("Discard draft"));
});
it("checks Indian identifiers and CSV quoting", () => {
  expect(isPAN("ABCDE1234F")).toBe(false);
  expect(isPAN("ABCPD1234F")).toBe(true);
  expect(isGSTIN("27AAPFU0939F1ZV")).toBe(true);
  expect(isGSTIN("27AAPFU0939F1ZA")).toBe(false);
  expect(isAadhaar("234567890124")).toBe(true);
  expect(isAadhaar("234567890123")).toBe(false);
  expect(parseCSV('a,"b,c"\r\n001,"d\nx"')).toEqual([
    ["a", "b,c"],
    ["001", "d\nx"],
  ]);
});
it("reads a stored worksheet with sparse columns", async () => {
  const enc = new TextEncoder(),
    name = enc.encode("xl/worksheets/sheet1.xml"),
    xml = enc.encode(
      '<worksheet><sheetData><row><c r="A1"><v>1</v></c><c r="C1" t="inlineStr"><is><t>hello</t></is></c></row></sheetData></worksheet>',
    );
  const offset = 30 + name.length + xml.length,
    end = offset + 46 + name.length;
  const bytes = new Uint8Array(end + 22),
    d = new DataView(bytes.buffer);
  d.setUint32(0, 0x04034b50, true);
  d.setUint16(26, name.length, true);
  bytes.set(name, 30);
  bytes.set(xml, 30 + name.length);
  d.setUint32(offset, 0x02014b50, true);
  d.setUint32(offset + 20, xml.length, true);
  d.setUint16(offset + 28, name.length, true);
  bytes.set(name, offset + 46);
  d.setUint32(end, 0x06054b50, true);
  d.setUint16(end + 10, 1, true);
  d.setUint32(end + 16, offset, true);
  expect(await parseXLSX(bytes.buffer)).toEqual([["1", "", "hello"]]);
});
it("edits field order and exports JSON", () => {
  render(<FormBuilder />);
  fireEvent.click(screen.getByRole("button", { name: "Text" }));
  fireEvent.click(screen.getByRole("button", { name: "Email" }));
  fireEvent.click(screen.getAllByText("↑")[1]);
  expect(
    JSON.parse(
      (screen.getByLabelText("Form JSON") as HTMLTextAreaElement).value,
    )[0].type,
  ).toBe("email");
});
it("supports file drops, formatting, country codes, strength and manual scan fallback", () => {
  const phone = vi.fn();
  render(
    <>
      <FileInput dropzone accept=".csv" />
      <RichTextEditor label="Note" />
      <CountryPhone label="Phone" onChange={phone} />
      <StrengthPassword label="Secret" />
      <BarcodeScanner />
    </>,
  );
  fireEvent.drop(screen.getByText("Drop files or"), {
    dataTransfer: { files: [new File(["x"], "data.csv")] },
  });
  expect(screen.getByText("data.csv")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Note"), {
    target: { value: "**test**" },
  });
  expect(screen.getByText("test").tagName).toBe("STRONG");
  fireEvent.change(screen.getByLabelText("Phone"), {
    target: { value: "123" },
  });
  expect(phone).toHaveBeenCalledWith("+91123");
  fireEvent.change(screen.getByLabelText("Secret"), {
    target: { value: "abc" },
  });
  expect(screen.getByText("Weak")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Scan barcode or QR"));
  expect(screen.getByText(/Scanner unavailable/)).toBeInTheDocument();
});

it("enforces CSV limits on terminal rows and columns", () => {
  expect(() => parseCSV("row\n".repeat(10000) + "extra")).toThrow("Table too large");
  expect(() => parseCSV("x,".repeat(512) + "x\n")).toThrow("Table too large");
  expect(parseCSV("x,".repeat(511) + "x")[0]).toHaveLength(512);
});
