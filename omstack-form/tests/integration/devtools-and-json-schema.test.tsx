import { describe, expect, it, vi } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { createFormStore } from "../../src/core/formHooks";
import { FormDevTools } from "../../src/devtools/DevTools";
import {
  DynamicForm,
  fromJsonSchema,
  type StandardJsonSchema,
} from "../../src/form/DynamicForm";

describe("P2.8 DevTools & P3.10 Standard JSON Schema", () => {
  it("renders FormDevTools and inspects state, fields, validation, and history", async () => {
    const store = createFormStore({
      initialValues: { email: "" },
      rules: { email: { required: "Email is required" } },
    });

    render(<FormDevTools store={store} defaultOpen />);
    expect(screen.getByText("Om Form DevTools")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Validation/i }));
    fireEvent.click(screen.getByText("Validate Form"));

    await waitFor(() => {
      expect(screen.getByText("Email is required")).toBeInTheDocument();
    });

    await act(async () => {
      await store.handleSubmit(async () => {});
    });
    fireEvent.click(screen.getByRole("tab", { name: /History/i }));
    expect(screen.getByText("error")).toBeInTheDocument();
  });

  it("converts Draft-07 / 2020-12 JSON Schema with $ref, allOf, oneOf, if/then/else", async () => {
    const jsonSchema: StandardJsonSchema = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      $defs: {
        address: {
          type: "object",
          properties: {
            city: { type: "string", title: "City" },
          },
          required: ["city"],
        },
      },
      allOf: [
        {
          properties: {
            accountType: {
              title: "Account Type",
              oneOf: [{ const: "personal" }, { const: "business" }],
            },
          },
          required: ["accountType"],
        },
      ],
      properties: {
        location: { $ref: "#/$defs/address" },
      },
      if: {
        properties: { accountType: { const: "business" } },
      },
      then: {
        properties: {
          companyName: { type: "string", title: "Company Name" },
        },
        required: ["companyName"],
      },
    };

    const fields = fromJsonSchema(jsonSchema);
    const onSubmit = vi.fn();

    render(<DynamicForm schema={fields} onSubmit={onSubmit} />);

    // companyName is hidden until accountType === "business"
    expect(screen.queryByLabelText(/Company Name/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/City/i), {
      target: { value: "Pune" },
    });
    const combo = await screen.findByRole("combobox");
    fireEvent.click(combo);
    fireEvent.click(screen.getByRole("option", { name: "business" }));

    await waitFor(() => {
      expect(screen.getByLabelText(/Company Name/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Company Name/i), {
      target: { value: "Sutra Labs" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        accountType: "business",
        location: { city: "Pune" },
        companyName: "Sutra Labs",
      });
    });
  });
});

it("redacts sensitive values in both DevTools views", () => {
  const store = createFormStore({ initialValues: { password: "Private123", user: "Public" } });
  store.registerField("password");
  render(<FormDevTools store={store} defaultOpen />);
  expect(screen.getByText(/Public/)).toBeInTheDocument();
  expect(screen.queryByText(/Private123/)).toBeNull();
  fireEvent.click(screen.getByRole("tab", {name:"Fields"}));
  expect(screen.queryByText(/Private123/)).toBeNull();
});

it("rejects a reference cycle passing through an object property", () => {
  expect(() => fromJsonSchema({
    type:"object",
    properties:{ tree:{ $ref:"#/$defs/node" } },
    $defs:{ node:{type:"object", properties:{ child:{ $ref:"#/$defs/node" } }} },
  })).toThrow(/Circular/);
});
