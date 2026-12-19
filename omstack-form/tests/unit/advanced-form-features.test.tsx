import React from "react";
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import {
  createFormStore,
  FormProvider,
  useField,
  useFieldArray,
  useForm,
  type FieldPath,
  type FieldPathValue,
} from "../../src/core/formHooks";
import {
  standardSchemaResolver,
  valibotResolver,
  yupResolver,
  zodResolver,
} from "../../src/validation/resolvers";

interface TypedOrder {
  customer: { name: string; age: number };
  items: Array<{ sku: string; qty: number }>;
  tags: string[];
}

describe("P0–P2 Advanced Form Features", () => {
  it("P0.1: enforces type-safe FieldPath and FieldPathValue inference", () => {
    expectTypeOf<FieldPathValue<TypedOrder, "customer.name">>().toEqualTypeOf<string>();
    expectTypeOf<FieldPathValue<TypedOrder, "customer.age">>().toEqualTypeOf<number>();
    expectTypeOf<FieldPathValue<TypedOrder, `items.${number}.sku`>>().toEqualTypeOf<string>();
    expectTypeOf<"customer.name">().toMatchTypeOf<FieldPath<TypedOrder>>();

    const store = createFormStore<TypedOrder>({
      initialValues: {
        customer: { name: "Ada", age: 30 },
        items: [{ sku: "A1", qty: 2 }],
        tags: ["vip"],
      },
    });

    const name = store.getValue("customer.name");
    expectTypeOf(name).toEqualTypeOf<string>();
    expect(name).toBe("Ada");

    store.setValue("customer.age", 31);
    expect(store.getValue("customer.age")).toBe(31);
  });

  it("P0.2: supports Standard Schema, Zod, Yup, and Valibot resolvers", async () => {
    const stdSchema = {
      "~standard": {
        version: 1 as const,
        vendor: "test",
        validate: (val: unknown) => {
          const v = val as { email?: string };
          if (!v.email) {
            return { issues: [{ message: "Email required", path: ["email"] }] };
          }
          return { value: v };
        },
      },
    };

    const s1 = createFormStore({
      initialValues: { email: "" },
      resolver: standardSchemaResolver(stdSchema),
    });
    expect(await s1.validateForm()).toBe(false);
    expect(s1.getError("email")).toBe("Email required");
    s1.setValue("email", "a@b.com");
    expect(await s1.validateForm()).toBe(true);

    const zRes = zodResolver({
      safeParseAsync: async (d: unknown) => {
        const v = d as { age?: number };
        return (v.age ?? 0) >= 18
          ? { success: true as const, data: v }
          : {
              success: false as const,
              error: { issues: [{ message: "Must be 18+", path: ["age"] }] },
            };
      },
    });
    expect(await zRes({ age: 12 })).toEqual({
      errors: { age: ["Must be 18+"] },
    });

    const yRes = yupResolver({
      validate: async () => {
        throw { inner: [{ path: "user.name", message: "Name required" }] };
      },
    });
    expect(await yRes({})).toEqual({
      errors: { "user.name": ["Name required"] },
    });

    const vRes = valibotResolver({
      safeParseAsync: async () => ({
        success: false as const,
        issues: [{ message: "Bad code", path: [{ key: "code" }] }],
      }),
    });
    expect(await vRes({})).toEqual({
      errors: { code: ["Bad code"] },
    });
  });

  it("P0.3: runs sync and async form-level validate(values)", async () => {
    const store = createFormStore({
      initialValues: { start: 10, end: 5 },
      validate: async (vals) => {
        if (vals.end < vals.start) {
          return {
            _form: "Invalid range",
            end: "End must be >= start",
          };
        }
        return undefined;
      },
    });

    expect(await store.validateForm()).toBe(false);
    expect(store.getFormError()).toBe("Invalid range");
    expect(store.getError("end")).toBe("End must be >= start");

    store.setValue("end", 12);
    expect(await store.validateForm()).toBe(true);
    expect(store.getFormError()).toBeUndefined();
    expect(store.getError("end")).toBeUndefined();
  });

  it("P0.4: useFieldArray supports all mutators, stable IDs, and validation in StrictMode", async () => {
    const capturedIds: string[][] = [];

    function ArrayConsumer() {
      const { fields, append, prepend, insert, remove, swap, move, replace, update, error } =
        useFieldArray<{ items: Array<{ label: string }> }, "items">({
          name: "items",
          rules: {
            validate: (v) =>
              Array.isArray(v) && v.length < 1 ? "At least 1 item" : undefined,
          },
        });
      capturedIds.push(fields.map((f) => f.id));

      return (
        <div>
          <span data-testid="items">{fields.map((f) => f.label).join(",")}</span>
          {error && <span role="alert">{error}</span>}
          <button type="button" onClick={() => append({ label: "C" })}>append</button>
          <button type="button" onClick={() => prepend({ label: "A" })}>prepend</button>
          <button type="button" onClick={() => insert(1, { label: "B" })}>insert</button>
          <button type="button" onClick={() => swap(0, 1)}>swap</button>
          <button type="button" onClick={() => move(0, 2)}>move</button>
          <button type="button" onClick={() => update(0, { label: "Z" })}>update</button>
          <button type="button" onClick={() => remove(0)}>remove0</button>
          <button type="button" onClick={() => replace([])}>clear</button>
        </div>
      );
    }

    let storeRef!: ReturnType<typeof useForm<{ items: Array<{ label: string }> }>>;
    function App() {
      const store = useForm<{ items: Array<{ label: string }> }>({
        initialValues: { items: [{ label: "X" }] },
      });
      storeRef = store;
      return (
        <FormProvider store={store}>
          <ArrayConsumer />
        </FormProvider>
      );
    }

    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );

    const initialId = capturedIds[capturedIds.length - 1][0];
    fireEvent.click(screen.getByText("append")); // X,C
    fireEvent.click(screen.getByText("prepend")); // A,X,C
    fireEvent.click(screen.getByText("insert")); // A,B,X,C
    expect(screen.getByTestId("items").textContent).toBe("A,B,X,C");

    // X moved from index 0 -> 2, its stable ID must follow it
    const afterInsertIds = capturedIds[capturedIds.length - 1];
    expect(afterInsertIds[2]).toBe(initialId);

    fireEvent.click(screen.getByText("swap")); // B,A,X,C
    fireEvent.click(screen.getByText("move")); // A,X,B,C
    fireEvent.click(screen.getByText("update")); // Z,X,B,C
    fireEvent.click(screen.getByText("remove0")); // X,B,C
    expect(screen.getByTestId("items").textContent).toBe("X,B,C");

    fireEvent.click(screen.getByText("clear"));
    expect(screen.getByTestId("items").textContent).toBe("");
    await act(async () => {
      await storeRef.validateForm();
    });
    expect(screen.getByRole("alert").textContent).toBe("At least 1 item");
  });

  it("P1.5: loads async defaultValues with loading state and race-condition guard", async () => {
    let resolveDefaults!: (v: { name: string }) => void;
    const store = createFormStore<{ name: string }>({
      defaultValues: () =>
        new Promise((r) => {
          resolveDefaults = r;
        }),
    });

    expect(store.getMetaSnapshot().isLoading).toBe(true);
    resolveDefaults({ name: "Loaded" });

    await waitFor(() => {
      expect(store.getMetaSnapshot().isLoading).toBe(false);
    });
    expect(store.getValue("name")).toBe("Loaded");

    // Race condition: reset before async resolves ignores stale load
    let resolveStale!: (v: { name: string }) => void;
    const store2 = createFormStore<{ name: string }>({
      defaultValues: () =>
        new Promise((r) => {
          resolveStale = r;
        }),
    });
    store2.reset({ name: "Manual" });
    expect(store2.getMetaSnapshot().isLoading).toBe(false);
    resolveStale({ name: "Stale" });
    await Promise.resolve();
    expect(store2.getValue("name")).toBe("Manual");
  });

  it("P1.6: supports enableReinitialize and reactive values", () => {
    function ReinitForm({
      init,
      extValues,
    }: {
      init: { title: string };
      extValues?: { title: string };
    }) {
      const store = useForm({
        initialValues: init,
        enableReinitialize: true,
        values: extValues,
      });
      const { value } = useField<string>("title", { store });
      return <span data-testid="title">{value}</span>;
    }

    const { rerender } = render(<ReinitForm init={{ title: "V1" }} />);
    expect(screen.getByTestId("title").textContent).toBe("V1");

    rerender(<ReinitForm init={{ title: "V2" }} />);
    expect(screen.getByTestId("title").textContent).toBe("V2");

    rerender(<ReinitForm init={{ title: "V2" }} extValues={{ title: "Ext" }} />);
    expect(screen.getByTestId("title").textContent).toBe("Ext");
  });

  it("P1.7: collects multiple validation errors with criteriaMode: 'all'", async () => {
    const store = createFormStore({
      initialValues: { code: "a" },
      criteriaMode: "all",
      rules: {
        code: {
          minLength: { value: 4, message: "Too short" },
          pattern: { value: /^[0-9]+$/, message: "Digits only" },
        },
      },
    });

    await store.validateForm();
    expect(store.getError("code")).toBe("Too short");
    expect(store.getFieldErrors("code")).toEqual(["Too short", "Digits only"]);
    expect(store.getFieldSnapshot("code").errors).toEqual([
      "Too short",
      "Digits only",
    ]);
  });

  it("P2.9: supports submission cancellation via AbortSignal and retrySubmit", async () => {
    const signals: AbortSignal[] = [];
    const onSubmit = vi.fn(
      (_vals: { name: string }, ctx: { signal: AbortSignal }) => {
        signals.push(ctx.signal);
        return new Promise<void>((resolve) => {
          ctx.signal.addEventListener("abort", () => resolve());
          setTimeout(resolve, 200);
        });
      },
    );

    const store = createFormStore({ initialValues: { name: "Test" } });
    const p1 = store.handleSubmit(onSubmit);
    await waitFor(() => expect(signals.length).toBe(1));
    expect(store.getMetaSnapshot().isSubmitting).toBe(true);

    store.cancelSubmit();
    expect(signals[0].aborted).toBe(true);
    expect(store.getMetaSnapshot().isSubmitting).toBe(false);
    expect(store.getMetaSnapshot().isCancelled).toBe(true);
    expect(await p1).toBe(false);

    const p2 = store.retrySubmit();
    await waitFor(() => expect(signals.length).toBe(2));
    expect(await p2).toBe(true);
    expect(store.getSubmissionHistory().map((h) => h.status)).toEqual([
      "cancelled",
      "success",
    ]);
  });
});
