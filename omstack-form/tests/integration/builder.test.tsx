import { act, render, fireEvent, within } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { FormBuilder } from "../../src/form/FormBuilder";
import { FileInput } from "../../src/fields/FileInput";

it("adds every palette entry and preserves the multi-select schema", async () => {
  const change = vi.fn();
  const view = render(<FormBuilder onChange={change} />);
  const buttons = view.container.querySelectorAll(".sf-catalog button");
  expect(buttons.length).toBe(43);
  buttons.forEach(button => fireEvent.click(button));
  await act(async () => { await import('../../src/form/FormField'); });
  const fields = change.mock.calls[change.mock.calls.length - 1]?.[0];
  expect(fields).toHaveLength(43);
  expect(new Set(fields.map((field: { type: string }) => field.type)).size).toBe(42);
  expect(fields).toContainEqual(expect.objectContaining({type:"select", isMulti:true}));
  fireEvent.click(view.getByLabelText("Move field2 up"));
  fireEvent.click(view.getByLabelText("Remove field1"));
  expect(change.mock.calls[change.mock.calls.length - 1]?.[0]).toHaveLength(42);
}, 20000);

it("filters by alias and keeps themes independent", () => {
  const view = render(<><FormBuilder theme="dark" /><FormBuilder /></>);
  const [first, second] = view.container.querySelectorAll<HTMLElement>(".sf-builder");
  expect(first.dataset.sfTheme).toBe("dark");
  expect(second.dataset.sfTheme).toBe("light");
  const input = within(first).getByRole("searchbox");
  fireEvent.change(input, {target:{value:"tel"}});
  expect(within(first).getByRole("button",{name:"Phone"})).toBeTruthy();
  fireEvent.keyDown(input, {key:"Escape"});
  expect(first.querySelectorAll(".sf-catalog button")).toHaveLength(43);
});

it("rejects oversized files and shows removable file sizes", () => {
  const view = render(<FileInput label="Attachment" maxSizeBytes={4} />);
  const input = view.container.querySelector("input")!;
  const choose = (text:string) => fireEvent.change(input,{target:{files:[new File([text],"a.txt")]}});
  choose("12345");
  expect(view.getByText(/exceeds max size/)).toBeTruthy();
  choose("123");
  expect(view.getByText("3 B")).toBeTruthy();
  fireEvent.click(view.getByLabelText("Remove a.txt"));
  expect(view.queryByText("3 B")).toBeNull();
});

it("shows per-builder registered custom fields in the palette and preview", () => {
  const change = vi.fn();
  const view = render(<FormBuilder onChange={change} customFields={{
    location: () => <span>Location preview</span>,
  }} />);
  fireEvent.click(view.getByRole("button", {name:"Location"}));
  expect(change.mock.calls[0][0][0].type).toBe("location");
  expect(view.getByText("Location preview")).toBeInTheDocument();
});
