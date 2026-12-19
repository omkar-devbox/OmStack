import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  DynamicForm,
  normalizeSchema,
  diffSchemas,
  patchSchema,
  type SchemaField,
} from "../../src/form/DynamicForm";

describe("Dynamic JSON Form Engine", () => {
  it("renders minimal schema with auto-labels, nested paths, and submits structured JSON", async () => {
    const onSubmit = vi.fn();
    const schema: SchemaField[] = [
      { name: "customer.name", type: "text", required: true },
      { name: "order.material_id", type: "select", source: "materials" },
      { name: "order.quantity", type: "number", default: 1 },
    ];

    const sources = {
      materials: {
        options: [{ material_id: 101, material_name: "Steel Rod" }],
        labelKey: "material_name",
        valueKey: "material_id",
      },
    };

    render(<DynamicForm schema={schema} sources={sources} onSubmit={onSubmit} />);

    // Auto-generated labels
    const nameInput = screen.getByLabelText(/Name/);
    fireEvent.change(nameInput, { target: { value: "ABC Industries" } });

    const qtyInput = screen.getByLabelText("Quantity");
    fireEvent.change(qtyInput, { target: { value: "50" } });

    // Lazy-loaded Select
    await waitFor(() => expect(screen.getByRole("combobox")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByText("Steel Rod"));

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        customer: { name: "ABC Industries" },
        order: { material_id: 101, quantity: 50 },
      }),
    );
  });

  it("evaluates conditional visibility, computed fields, and detects cycles", async () => {
    const cyclic: SchemaField[] = [
      { name: "a", visibleWhen: { field: "b", eq: 1 } },
      { name: "b", visibleWhen: { field: "a", eq: 1 } },
    ];
    expect(() => normalizeSchema(cyclic)).toThrow(/Cyclic field dependency/);

    const onSubmit = vi.fn();
    const schema: SchemaField[] = [
      { name: "qty", type: "number", default: 2 },
      { name: "price", type: "number", default: 10 },
      { name: "total", type: "number", readOnly: true, computed: { op: "multiply", fields: ["qty", "price"] } },
      { name: "discount_code", type: "text", visibleWhen: { field: "total", gt: 50 } },
    ];

    render(<DynamicForm schema={schema} onSubmit={onSubmit} />);
    expect(screen.queryByLabelText("Discount Code")).toBeNull();

    fireEvent.change(screen.getByLabelText("Qty"), { target: { value: "6" } });
    await waitFor(() => expect(screen.getByLabelText("Discount Code")).toBeInTheDocument());
    expect((screen.getByLabelText("Total") as HTMLInputElement).value).toBe("60");
  });

  it("supports repeatable array groups, changed-only submit, and server error mapping", async () => {
    const onSubmit = vi.fn().mockRejectedValueOnce({
      fieldErrors: { customer_name: "Already registered" },
    });

    const schema: SchemaField[] = [
      { name: "customer_name", type: "text", required: true },
      {
        name: "items",
        type: "array",
        fields: [{ name: "sku", type: "text" }],
      },
    ];

    render(
      <DynamicForm
        schema={schema}
        initialValues={{ customer_name: "old Name", items: [] }}
        submitChangedOnly
        onSubmit={onSubmit}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Customer Name/), {
      target: { value: "New Name" },
    });
    fireEvent.click(screen.getByText("+ Add Items"));
    fireEvent.change(screen.getByLabelText("Sku"), { target: { value: "SKU-1" } });

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() =>
      expect(screen.getByText("Already registered")).toBeInTheDocument(),
    );
    // Preserves entered value on failure
    expect((screen.getByLabelText(/Customer Name/) as HTMLInputElement).value).toBe("New Name");
  });

  it("supports schema diff and patch", () => {
    const v1: SchemaField[] = [{ name: "a", type: "text" }];
    const v2: SchemaField[] = [
      { name: "a", type: "email" },
      { name: "b", type: "number" },
    ];
    const ops = diffSchemas(v1, v2);
    expect(patchSchema(v1, ops)).toEqual(v2);
  });
});

it("round-trips insertions and reordering using compatible patches", () => {
  const before = [{ name: "a" }, { name: "b" }];
  const after = [{ name: "b" }, { name: "c" }, { name: "a" }];
  expect(patchSchema(before, diffSchemas(before, after))).toEqual(after);
});

it("records a rejected submit as an error and retries it", async () => {
  const { createFormStore } = await import("../../src/core/formHooks");
  const store = createFormStore();
  const submit = vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(undefined);
  render(<DynamicForm schema={[]} store={store} onSubmit={submit} showRetryButton />);
  fireEvent.click(screen.getByRole("button", { name: "Submit" }));
  await screen.findByText("Offline");
  expect(store.getSubmissionHistory().map(item => item.status)).toEqual(["error"]);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => expect(store.getSubmissionHistory().map(item => item.status)).toEqual(["error", "success"]));
});

it("keeps calculated disabled state when field props conflict", () => {
  render(<DynamicForm schema={[{name:"secret", disabled:true, props:{disabled:false}}]} onSubmit={vi.fn()} />);
  expect(screen.getByLabelText("Secret")).toBeDisabled();
});

it("keeps private edits out of configurable undo history", () => {
  render(<DynamicForm schema={[{name:"note"}, {name:"secret", type:"password"}]}
    history historyOptions={{excludePrivate:true}} onSubmit={vi.fn()} />);
  const secret = screen.getByLabelText("Secret");
  fireEvent.change(secret, {target:{value:"one"}});
  fireEvent.change(secret, {target:{value:"two"}});
  fireEvent.click(screen.getByText("Undo"));
  expect(secret).toHaveValue("two");
});
