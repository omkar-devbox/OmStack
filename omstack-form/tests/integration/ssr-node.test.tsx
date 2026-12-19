// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  DynamicForm,
  FormProvider,
  JsonFormRenderer,
  useField,
  useFieldArray,
  useForm,
  useFormMeta,
} from "../../src/index";
import { FormDevTools } from "../../src/devtools/DevTools";
import { zodResolver } from "../../src/validation/resolvers";
import { validateFieldSync } from "../../src/validation/validators";

describe("SSR Compatibility (Pure Node without browser globals)", () => {
  it("runs in a pure Node environment without window, document, or localStorage", () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect(typeof localStorage).toBe("undefined");
  });

  it("renders forms with initialValues, field defaultValue, and nested fields via renderToString", () => {
    function NestedForm() {
      const store = useForm({
        initialValues: {
          user: { profile: { email: "ada@sutra.dev" } },
        },
      });
      const email = useField<string>("user.profile.email", { store });
      const role = useField<string>("role", {
        store,
        defaultValue: "admin",
      });

      return (
        <form>
          <input name="user.profile.email" value={email.value ?? ""} readOnly />
          <input name="role" value={role.value ?? ""} readOnly />
        </form>
      );
    }

    const html = renderToString(<NestedForm />);
    expect(html).toContain('value="ada@sutra.dev"');
    expect(html).toContain('value="admin"');
  });

  it("renders DynamicForm with draft/history enabled without accessing localStorage on the server", () => {
    const html = renderToString(
      <DynamicForm
        initialValues={{ fullName: "Ada Lovelace", age: 30, accept: true }}
        draft={{ key: "ssr-test", fields: ["fullName"] }}
        history
        schema={[
          { name: "fullName", type: "text", label: "Full Name", required: true },
          { name: "age", type: "number", label: "Age" },
          { name: "accept", type: "checkbox", label: "Accept" },
          { name: "role", type: "select", label: "Role", options: ["Dev", "PM"] },
          { name: "dob", type: "date", label: "DOB" },
        ]}
        onSubmit={() => {}}
      />,
    );

    expect(html).toContain('value="Ada Lovelace"');
    expect(html).toContain('value="30"');
    expect(html).toContain("checked");
    expect(html).toContain("Submit");
  });

  it("renders JsonFormRenderer and FormDevTools safely on the server", () => {
    function DevToolsWrapper() {
      const store = useForm({ initialValues: { title: "SSR" } });
      return (
        <FormProvider store={store}>
          <JsonFormRenderer
            schema={[{ name: "title", type: "text", label: "Title" }]}
            values={{ title: "SSR" }}
          />
          <FormDevTools store={store} defaultOpen />
        </FormProvider>
      );
    }

    const html = renderToString(<DevToolsWrapper />);
    expect(html).toContain('value="SSR"');
    expect(html).toContain("Om Form DevTools");
  });

  it("isolates multiple independent forms on the server with deterministic array IDs and no state leakage", () => {
    function ArrayForm({ label, items }: { label: string; items: string[] }) {
      const store = useForm({
        initialValues: { items: items.map((v) => ({ name: v })) },
      });
      const { fields } = useFieldArray({ name: "items", store });
      return (
        <div data-form={label}>
          {fields.map((f) => (
            <span key={f.id} data-id={f.id}>
              {(f as { name: string }).name}
            </span>
          ))}
        </div>
      );
    }

    const htmlA = renderToString(<ArrayForm label="A" items={["Alpha", "Beta"]} />);
    const htmlB = renderToString(<ArrayForm label="B" items={["Gamma"]} />);

    expect(htmlA).toContain('data-id="sf-item-1"');
    expect(htmlA).toContain('data-id="sf-item-2"');
    expect(htmlA).toContain("Alpha");
    expect(htmlA).not.toContain("Gamma");

    // Second independent form starts its own per-store counter at sf-item-1
    expect(htmlB).toContain('data-id="sf-item-1"');
    expect(htmlB).toContain("Gamma");
    expect(htmlB).not.toContain("Alpha");
  });

  it("does not invoke async defaultValues loader on the server during useForm SSR", () => {
    const loader = vi.fn(async () => ({ username: "async-user" }));

    function AsyncForm() {
      const store = useForm<{ username: string }>({
        defaultValues: loader,
      });
      const meta = useFormMeta(store);
      const field = useField<string>("username", { store });
      return (
        <div>
          <span data-loading={String(meta.isLoading)} />
          <input name="username" value={field.value ?? ""} readOnly />
        </div>
      );
    }

    const html = renderToString(<AsyncForm />);
    expect(loader).not.toHaveBeenCalled();
    expect(html).toContain('data-loading="true"');
  });

  it("runs pure server-side validation and resolvers without React or DOM", () => {
    expect(
      validateFieldSync("", { required: "Required" }, { name: "x", values: {} }),
    ).toBe("Required");
    expect(typeof zodResolver).toBe("function");
  });
});
