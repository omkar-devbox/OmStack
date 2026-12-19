import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { createFormStore, FormProvider, useField, useForm } from "../../src/core/formHooks";

describe("Native Form State Engine", () => {
  it("tracks nested values, dirty state, touched state, and resets", () => {
    const store = createFormStore({
      initialValues: { customer: { name: "ACME" }, qty: 1 },
    });

    expect(store.getValue("customer.name")).toBe("ACME");
    expect(store.isDirty()).toBe(false);

    store.setValue("customer.name", "Beta Corp", { shouldTouch: true });
    expect(store.isDirty("customer.name")).toBe(true);
    expect(store.isTouched("customer.name")).toBe(true);
    expect(store.getDirtyValues()).toEqual({ customer: { name: "Beta Corp" } });

    store.resetField("customer.name");
    expect(store.getValue("customer.name")).toBe("ACME");
    expect(store.isDirty("customer.name")).toBe(false);

    store.setValue("qty", 5);
    store.reset();
    expect(store.getValue("qty")).toBe(1);
    expect(store.isDirty()).toBe(false);
  });

  it("prevents duplicate submissions and maps server errors", async () => {
    const store = createFormStore({
      initialValues: { email: "a@b.com" },
    });

    let resolveSubmit!: () => void;
    const onSubmit = vi.fn(
      () => new Promise<void>((r) => { resolveSubmit = r; }),
    );

    const p1 = store.handleSubmit(onSubmit);
    const p2 = store.handleSubmit(onSubmit);
    expect(store.getMetaSnapshot().isSubmitting).toBe(true);

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    resolveSubmit();
    expect(await p1).toBe(true);
    expect(await p2).toBe(false);
    expect(onSubmit).toHaveBeenCalledTimes(1);

    store.setServerErrors({ email: "Already exists" });
    expect(store.getError("email")).toBe("Already exists");
  });

  it("only re-renders the subscribed field when its value changes", () => {
    const renderCounts = { a: 0, b: 0 };

    function FieldA() {
      renderCounts.a += 1;
      const { value, onChange } = useField<string>("a");
      return (
        <input
          aria-label="Field A"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    function FieldB() {
      renderCounts.b += 1;
      const { value, onChange } = useField<string>("b");
      return (
        <input
          aria-label="Field B"
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    }

    function TestForm() {
      const store = useForm({ initialValues: { a: "", b: "" } });
      return (
        <FormProvider store={store}>
          <FieldA />
          <FieldB />
        </FormProvider>
      );
    }

    render(<TestForm />);
    expect(renderCounts).toEqual({ a: 1, b: 1 });

    fireEvent.change(screen.getByLabelText("Field A"), { target: { value: "hello" } });
    expect(renderCounts.a).toBe(2);
    expect(renderCounts.b).toBe(1);
  });

  it("runs cross-field validation via dependsOn", async () => {
    const store = createFormStore({
      initialValues: { password: "abc", confirm: "xyz" },
      validationMode: "onChange",
      rules: {
        confirm: {
          dependsOn: ["password"],
          validate: (val, { values }) =>
            val !== values.password ? "Passwords must match" : undefined,
        },
      },
    });

    await store.validateForm();
    expect(store.getError("confirm")).toBe("Passwords must match");

    store.setValue("password", "xyz");
    await waitFor(() => {
      expect(store.getError("confirm")).toBeUndefined();
    });
  });
});

describe("Form lifecycle regressions", () => {
  it("retains siblings when keeping a nested dirty value", () => {
    const store = createFormStore({ initialValues: { user: { name: "A", email: "a" } } });
    store.setValue("user.name", "B");
    store.reset({ user: { name: "C", email: "c" } }, { keepDirty: true });
    expect(store.getValues()).toEqual({ user: { name: "B", email: "c" } });
  });

  it("drops removed validation rules while preserving configured rules", async () => {
    const store = createFormStore({ rules: { fixed: { required: true } } });
    const remove = store.registerField("temporary", { rules: { required: true } });
    expect(await store.validateForm()).toBe(false);
    remove();
    expect(store.getError("temporary")).toBeUndefined();
    expect(await store.validateForm()).toBe(false);
    store.setValue("fixed", "ok");
    expect(await store.validateForm()).toBe(true);
  });

  it("invalidates stale pending validation and errors on reset and restore", async () => {
    let complete!: (error: string) => void;
    const store = createFormStore();
    store.registerField("key", { rules: { validate: () =>
      new Promise<string>(resolve => { complete = resolve; }) } });
    const pending = store.validateField("key");
    store.reset();
    complete("expired");
    await pending;
    expect(store.getError("key")).toBeUndefined();
    store.setServerErrors({ key: ["first", "second"] });
    store.restoreValues({ key: "ok" });
    expect(store.getFieldErrors("key")).toEqual([]);
  });
});

it("keeps local and resolver messages regardless of completion order", async () => {
  const store = createFormStore({
    criteriaMode: "all",
    rules: { user: { validate: async () => "local" } },
    resolver: () => ({ errors: { user: "remote" } }),
  });
  expect(await store.validateForm()).toBe(false);
  expect(store.getFieldErrors("user")).toEqual(["local", "remote"]);
});
