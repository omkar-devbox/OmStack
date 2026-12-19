import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  DynamicForm,
  JsonFormRenderer,
  mapFieldSchemaToFormFieldProps,
} from "../../src/form/DynamicForm";
import { advancedTypes } from "../../src/form/formMapper";
import { Textarea } from "../../src/form/FormField";
import * as library from "../../src";
import schema from "../../schemas/omstack-form.schema.json";

it("exposes the same components from the root and feature modules", () => {
  expect(library.DynamicForm).toBe(DynamicForm);
  expect(library.Textarea).toBe(Textarea);
  expect(library.Select).toBe(library.CustomSelect);
  expect(library.DatePicker).toBe(library.CustomDatePicker);
  expect(library.registerValidator).toBeTypeOf("function");
});

it("documents every advanced JSON field type exactly once", () => {
  const names = schema.items.oneOf.flatMap((item) => item.properties.type.enum);
  for (const name of advancedTypes) {
    expect(names.filter((type) => type === name)).toHaveLength(1);
  }
});

it("maps every advanced type without silently falling back to text", () => {
  for (const type of advancedTypes)
    expect(mapFieldSchemaToFormFieldProps({ type, name: "test" }).type).toBe(
      type,
    );
  expect(
    mapFieldSchemaToFormFieldProps({ type: "autocomplete" }),
  ).toMatchObject({ type: "select", isSearchable: true, allowCreate: true });
});

it("keeps textarea line breaks and shares transformation, counter and clear behavior", () => {
  render(
    <Textarea
      rows={5}
      label="Notes"
      textCase="upper"
      removeExtraSpaces
      counter="words"
      clearOnEscape
    />,
  );
  const input = screen.getByLabelText("Notes");
  expect(input.tagName).toBe("TEXTAREA");
  fireEvent.change(input, { target: { value: "a   b\nc" } });
  expect(input).toHaveValue("A B\nC");
  expect(screen.getByText("3 words")).toBeInTheDocument();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input).toHaveValue("");
});

it("maps phone, email, password, number and URL options in JSON", () => {
  render(
    <JsonFormRenderer
      schema={[
        {
          name: "phone",
          type: "phone",
          label: "Phone",
          digits: "latin",
          allowCharacters: "digits",
        },
        { name: "email", type: "email", label: "Email", textCase: "lower" },
        {
          name: "pass",
          type: "password",
          label: "Pass",
          showPasswordToggle: false,
        },
        {
          name: "price",
          type: "number",
          label: "Price",
          min: 1,
          max: 10,
          stepSize: 0.5,
        },
        { name: "url", type: "url", label: "URL", trimOnBlur: true },
      ]}
    />,
  );
  const phone = screen.getByLabelText("Phone");
  fireEvent.change(phone, { target: { value: "१२३a" } });
  expect(phone).toHaveValue("123");
  const email = screen.getByLabelText("Email");
  fireEvent.change(email, { target: { value: "ABC@EXAMPLE.COM" } });
  expect(email).toHaveValue("abc@example.com");
  expect(screen.queryByLabelText("Show password")).toBeNull();
  expect(screen.getByLabelText("Price")).toHaveAttribute("step", "0.5");
  expect(screen.getByLabelText("URL")).toHaveAttribute("type", "url");
});

it("submits typed values for advanced inputs, including PIN and tag filters", async () => {
  const submit = vi.fn();
  render(
    <DynamicForm
      onSubmit={submit}
      schema={[
        {
          type: "currency",
          name: "amount",
          label: "Amount",
          currency: "INR",
          locale: "en-IN",
          decimals: 2,
        },
        { type: "percentage", name: "discount", label: "Discount" },
        {
          type: "masked",
          name: "code",
          label: "Code",
          mask: "AA-99",
          textCase: "upper",
        },
        { type: "pin", name: "pin", length: 4, digits: "latin" },
        {
          type: "tags",
          name: "tags",
          label: "Tags",
          textCase: "upper",
          maxTags: 2,
        },
      ]}
    />,
  );
  const amount = await screen.findByLabelText("Amount");
  fireEvent.focus(amount);
  fireEvent.change(amount, { target: { value: "125.75" } });
  fireEvent.blur(amount);
  expect(amount).toHaveValue("₹125.75");
  const discount = screen.getByLabelText("Discount");
  fireEvent.focus(discount);
  fireEvent.change(discount, { target: { value: "120" } });
  fireEvent.blur(discount);
  const code = screen.getByLabelText("Code");
  fireEvent.change(code, { target: { value: "ab12" } });
  const pin = screen.getByLabelText("Digit 1");
  expect(pin).toHaveAttribute("type", "password");
  fireEvent.paste(pin, { clipboardData: { getData: () => "००१२" } });
  const tags = screen.getByLabelText("Tags");
  fireEvent.change(tags, { target: { value: "blue" } });
  fireEvent.keyDown(tags, { key: "Enter" });
  fireEvent.submit(amount.closest("form")!);
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({
      amount: 125.75,
      discount: 100,
      code: "AB-12",
      pin: "0012",
      tags: ["BLUE"],
    }),
  );
});

it("renders file, rating, color, search and decimal fields through the JSON renderer", async () => {
  const cb = vi.fn();
  const { container } = render(
    <JsonFormRenderer
      onChange={cb}
      schema={[
        { name: "docs", type: "multi-file", accept: ".pdf" },
        { name: "stars", type: "rating", max: 3 },
        { name: "color", type: "color" },
        { name: "find", type: "search", label: "Find", textCase: "lower" },
        {
          name: "quantity",
          type: "decimal",
          label: "Qty",
          decimals: 3,
          defaultValue: 2,
        },
      ]}
    />,
  );
  expect(await screen.findByLabelText("Qty")).toHaveValue("2.000");
  expect(container.querySelector("input[type=file]")).toHaveAttribute(
    "multiple",
  );
  expect(container.querySelector("input[type=color]")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Find"), { target: { value: "ABC" } });
  expect(cb).toHaveBeenCalledWith("find", "abc");
});
