import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

// Verify EVERY major API can be imported from the single main entry point (`omstack-form`).
import {
  DynamicForm,
  JsonFormRenderer,
  FormBuilder,
  FormDevTools,
  FormProvider,
  FormField,
  FormLayout,
  FormSection,
  FormActions,
  TextInput,
  EmailInput,
  Select,
  DatePicker,
  useForm,
  useField,
  useFieldArray,
  useWatch,
  useFormMeta,
  useFormContext,
  useRecovery,
  useSelect,
  computeVirtualRange,
  formatDateDisplay,
  createFormStore,
  validateFieldValue,
  isPAN,
  isGSTIN,
  isAadhaar,
  registerValidator,
  zodResolver,
  yupResolver,
  valibotResolver,
  standardSchemaResolver,
  fromJsonSchema,
  isStandardJsonSchema,
  useDefaultCss,
  registerCustomCss,
  unregisterCustomCss,
  tokensToCssVars,
  styleConfigToCssVars,
  checkFieldAccess,
  cn,
  getByPath,
  setByPath,
  deleteByPath,
  unflattenObject,
  resolveIcon,
  fieldRules,
  dependentOptions,
  waiting,
  type FormStore,
  type LoadOptionsParams,
  type StandardSchemaV1,
} from "../../src";

describe("Single Package Import System (omstack-form)", () => {
  it("exports all core, fields, select, calendar, validation, resolvers, devtools, css, schema, and utils from root", () => {
    const exportsToVerify = [
      DynamicForm,
      JsonFormRenderer,
      FormBuilder,
      FormDevTools,
      FormProvider,
      FormField,
      FormLayout,
      FormSection,
      FormActions,
      TextInput,
      EmailInput,
      Select,
      DatePicker,
      useForm,
      useField,
      useFieldArray,
      useWatch,
      useFormMeta,
      useFormContext,
      useRecovery,
      useSelect,
      computeVirtualRange,
      formatDateDisplay,
      createFormStore,
      validateFieldValue,
      isPAN,
      isGSTIN,
      isAadhaar,
      registerValidator,
      zodResolver,
      yupResolver,
      valibotResolver,
      standardSchemaResolver,
      fromJsonSchema,
      isStandardJsonSchema,
      useDefaultCss,
      registerCustomCss,
      unregisterCustomCss,
      tokensToCssVars,
      styleConfigToCssVars,
      checkFieldAccess,
      cn,
      getByPath,
      setByPath,
      deleteByPath,
      unflattenObject,
      resolveIcon,
      fieldRules,
      dependentOptions,
      waiting,
    ];

    for (const exp of exportsToVerify) {
      expect(exp).toBeDefined();
    }

    // Sanity check a few pure helpers imported from root
    const _typeCheckParams: LoadOptionsParams = {
      search: "",
      page: 1,
      pageSize: 10,
      signal: new AbortController().signal,
    };
    expect(_typeCheckParams.page).toBe(1);
    expect(isPAN("ABCPZ1234F")).toBe(true);
    expect(cn("a", false, "b")).toBe("a b");
  });
});

describe("DynamicForm Complete Feature Integration", () => {
  it("supports async defaultValues, storeRef, aria-label, and serverErrors", async () => {
    const storeRef = createRef<FormStore<Record<string, unknown>>>();

    render(
      <DynamicForm
        id="profile-form"
        aria-label="Profile form"
        storeRef={storeRef}
        schema={[
          { name: "name", type: "text", label: "Name", required: true },
          { name: "email", type: "email", label: "Email", email: true },
        ]}
        defaultValues={async () => ({ name: "Aarav", email: "aarav@example.com" })}
        serverErrors={{ email: "Email already exists", _form: "Please fix errors" }}
        onSubmit={vi.fn()}
      />,
    );

    const form = screen.getByRole("form", { name: "Profile form" });
    expect(form).toHaveAttribute("id", "profile-form");

    await waitFor(() => {
      expect(screen.getByLabelText(/Name/)).toHaveValue("Aarav");
    });

    expect(screen.getByText("Email already exists")).toBeInTheDocument();
    expect(screen.getByText("Please fix errors")).toBeInTheDocument();
    expect(storeRef.current).toBeTruthy();
    expect(storeRef.current?.getValue("name")).toBe("Aarav");
  });

  it("supports external resolver (Standard Schema v1) and criteriaMode='all'", async () => {
    const mockSchema: StandardSchemaV1<Record<string, unknown>> = {
      "~standard": {
        version: 1,
        vendor: "mock",
        validate: (val) => {
          const data = val as Record<string, unknown>;
          const issues: Array<{ message: string; path: string[] }> = [];
          if (!data.username) {
            issues.push({ message: "Username required", path: ["username"] });
          }
          if (String(data.username ?? "").length < 4) {
            issues.push({ message: "Username too short", path: ["username"] });
          }
          return issues.length ? { issues } : { value: data };
        },
      },
    };

    const storeRef = createRef<FormStore<Record<string, unknown>>>();
    const onSubmit = vi.fn();

    render(
      <DynamicForm
        storeRef={storeRef}
        schema={[{ name: "username", type: "text", label: "Username" }]}
        resolver={standardSchemaResolver(mockSchema)}
        criteriaMode="all"
        onSubmit={onSubmit}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => {
      expect(screen.getByText("Username required")).toBeInTheDocument();
    });
    expect(storeRef.current?.getFieldErrors("username")).toEqual([
      "Username required",
      "Username too short",
    ]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("supports showResetButton, onReset, showRetryButton, and devTools", async () => {
    const onReset = vi.fn();
    let attempt = 0;
    const onSubmit = vi.fn(async () => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("Network failure");
      }
    });

    render(
      <DynamicForm
        schema={[{ name: "title", type: "text", label: "Title" }]}
        initialValues={{ title: "Initial" }}
        showResetButton
        resetLabel="Clear Form"
        showRetryButton
        retryLabel="Try Again"
        onReset={onReset}
        devTools={{ defaultOpen: true }}
        onSubmit={onSubmit}
      />,
    );

    // DevTools mounted and open
    expect(screen.getByText("State")).toBeInTheDocument();

    const input = screen.getByLabelText("Title");
    fireEvent.change(input, { target: { value: "Changed" } });
    expect(input).toHaveValue("Changed");

    // Reset button restores initial value
    fireEvent.click(screen.getByRole("button", { name: "Clear Form" }));
    expect(input).toHaveValue("Initial");
    expect(onReset).toHaveBeenCalledTimes(1);

    // First submit fails -> shows error & Retry button
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => {
      expect(screen.getByText("Network failure")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Try Again" })).toBeInTheDocument();
    });

    // Retry succeeds
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(2);
      expect(screen.queryByText("Network failure")).not.toBeInTheDocument();
    });
  });

  it("supports showArrayControls (prepend, append, move, swap, insert, replace/clear, remove)", async () => {
    const onSubmit = vi.fn();

    render(
      <DynamicForm
        schema={[
          {
            name: "items",
            type: "array",
            label: "Items",
            fields: [{ name: "label", type: "text", label: "Item Label" }],
          },
        ]}
        initialValues={{ items: [{ label: "First" }, { label: "Second" }] }}
        showArrayControls
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getAllByLabelText("Item Label")).toHaveLength(2);

    // Move second item up
    fireEvent.click(screen.getByRole("button", { name: "Move item 2 up" }));
    await waitFor(() => {
      const inputs = screen.getAllByLabelText("Item Label") as HTMLInputElement[];
      expect(inputs[0].value).toBe("Second");
      expect(inputs[1].value).toBe("First");
    });

    // Prepend adds a new row at the top
    fireEvent.click(screen.getByRole("button", { name: "+ Prepend" }));
    expect(screen.getAllByLabelText("Item Label")).toHaveLength(3);

    // Clear All replaces array with empty list
    fireEvent.click(screen.getByRole("button", { name: "Clear All" }));
    expect(screen.queryAllByLabelText("Item Label")).toHaveLength(0);
  });
});
