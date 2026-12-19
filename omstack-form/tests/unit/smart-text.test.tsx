import { createRef } from "react";
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { TextInput, type TextActions } from "../../src/form/FormField";
import { DynamicForm, JsonFormRenderer } from "../../src/form/DynamicForm";
import { processText, characters } from "../../src/utils/helpers";
import unified from "../../schemas/omstack-form.schema.json";
const schema = unified.$defs.textInput;
import { mapTextOptions } from "../../src/utils/helpers";

it("keeps display formatting out of form data and resets an uncontrolled field", () => {
  render(<form><TextInput name="code" defaultValue="A" formatter={v => "[" + v + "]"} /></form>);
  const input = screen.getByRole("textbox");
  const form = input.closest("form")!;
  expect(input).toHaveValue("[A]");
  fireEvent.focus(input);
  expect(input).toHaveValue("A");
  change(input, "B");
  fireEvent.blur(input);
  expect(input).toHaveValue("[B]");
  expect(new FormData(form).getAll("code")).toEqual(["B"]);
  fireEvent.reset(form);
  expect(input).toHaveValue("[A]");
});

it("cancels stale remote suggestions and accepts the latest completion", async () => {
  const load = vi.fn(async (term: string, _signal: AbortSignal) => [term + "ne"]);
  render(<TextInput loadSuggestions={load} inlineAutocomplete debounceMs={1} />);
  const input = screen.getByRole("combobox");
  fireEvent.focus(input);
  change(input, "Pa");
  await screen.findByText("Pane");
  const signal = load.mock.calls[load.mock.calls.length - 1][1];
  change(input, "Pu");
  expect(signal.aborted).toBe(true);
  await screen.findByText("Pune");
  fireEvent.keyDown(input, {key:"ArrowRight"});
  expect(input).toHaveValue("Pune");
});

it("copies only on request and sanitizes pasted clipboard content", async () => {
  const writeText = vi.fn(async (_text: string) => {});
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {configurable:true, value:{
    writeText, readText: async () => "  a\nb  ",
  }});
  try {
    render(<TextInput copyable pasteable trimOnPaste singleLinePaste textCase="upper" />);
    fireEvent.click(screen.getByLabelText("Paste"));
    await screen.findByDisplayValue("A B");
    fireEvent.click(screen.getByLabelText("Copy"));
    await screen.findByText("Copied");
    expect(writeText).toHaveBeenCalledWith("A B");
  } finally {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});

const change = (input: HTMLElement, value: string) =>
  fireEvent.change(input, { target: { value } });

it("filters Unicode and converts digits without losing marks", () => {
  expect(processText("ओंकार1!", { allowCharacters: "letters" })).toBe("ओंकार");
  expect(
    processText("a१२३", { digits: "latin", allowCharacters: "digits" }),
  ).toBe("123");
  expect(processText("123", { digits: "devanagari" })).toBe("१२३");
  expect(characters("👩‍💻")).toHaveLength(1);
});

it("maps documented JSON keys and ignores arbitrary attributes", () => {
  const mapped = mapTextOptions({ ...schema.properties, onClick: "bad" });
  for (const key of Object.keys(schema.properties)) {
    if (
      ![
        "name",
        "type",
        "label",
        "placeholder",
        "helperText",
        "hint",
        "defaultValue",
        "required",
        "readOnly",
        "disabled",
      ].includes(key)
    )
      expect(mapped).toHaveProperty(key);
  }
  expect(mapped).not.toHaveProperty("onClick");
});

const fields = JSON.stringify([
  {
    name: "customer",
    type: "text",
    label: "Customer",
    textCase: "title",
    trimOnBlur: true,
    removeExtraSpaces: true,
    maxLength: 30,
    counter: "remaining",
  },
]);

it("maps a flat JSON field through JsonFormRenderer", () => {
  const cb = vi.fn();
  render(<JsonFormRenderer schema={fields} onChange={cb} />);
  const input = screen.getByRole("textbox");
  change(input, "omkar   test");
  expect(cb).toHaveBeenCalledWith("customer", "Omkar Test");
  expect(input).toHaveAttribute("maxlength", "30");
});

it("submits the normalized value through DynamicForm", async () => {
  const submit = vi.fn();
  render(<DynamicForm schema={fields} onSubmit={submit} />);
  const input = screen.getByRole("textbox");
  fireEvent.focus(input);
  change(input, " omkar   test ");
  fireEvent.blur(input);
  expect(input).toHaveValue("Omkar Test");
  fireEvent.submit(input.closest("form")!);
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({ customer: "Omkar Test" }),
  );
});

it("preserves composition, cleans paste and supports keyboard focus", () => {
  render(
    <form>
      <TextInput
        textCase="upper"
        singleLinePaste
        trimOnPaste
        focusNextOnEnter
        clearOnEscape
      />
      <input />
    </form>,
  );
  const [input, next] = screen.getAllByRole("textbox");
  act(() => input.focus());
  fireEvent.compositionStart(input);
  change(input, "abc");
  expect(input).toHaveValue("abc");
  fireEvent.compositionEnd(input);
  expect(input).toHaveValue("ABC");
  fireEvent.keyDown(input, { key: "Escape" });
  fireEvent.paste(input, { clipboardData: { getData: () => " a\nb " } });
  expect(input).toHaveValue("A B");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(next).toHaveFocus();
});

it("accepts a suggestion and remembers it locally", () => {
  render(
    <TextInput
      suggestions={["Pune", "Mumbai"]}
      historySize={2}
      inlineAutocomplete
    />,
  );
  const input = screen.getByRole("combobox");
  act(() => input.focus());
  change(input, "Pu");
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input).toHaveValue("Pune");
});

it("masks and restores without changing submitted value", () => {
  render(
    <form>
      <TextInput name="id" showLast={2} defaultValue="1234" hideOnBlur />
    </form>,
  );
  expect(screen.getByText("••34")).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText("Show sensitive value"));
  const input = screen.getByRole("textbox");
  fireEvent.focus(input);
  fireEvent.blur(input);
  expect(input).toHaveAttribute("type", "password");
  expect(new FormData(input.closest("form")!).get("id")).toBe("1234");
});

it("debounces changes and exposes actions", async () => {
  const cb = vi.fn();
  const ref = createRef<TextActions>();
  render(
    <TextInput
      actionRef={ref}
      onDebouncedChange={cb}
      debounceMs={10}
      checkAvailability={async () => "Taken"}
    />,
  );
  const input = screen.getByRole("textbox");
  change(input, "a");
  change(input, "ab");
  expect(await screen.findByRole("alert")).toHaveTextContent("Taken");
  expect(cb).toHaveBeenCalledTimes(1);
  expect(cb).toHaveBeenCalledWith("ab");
  expect(ref.current?.clear).toBeTypeOf("function");
});
