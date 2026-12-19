import React from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  DynamicForm,
  useField,
  useFieldArray,
  useForm,
  useFormMeta,
} from "../../src/index";

async function hydrateAndCheck(element: React.ReactElement, strict = false) {
  const serverHtml = renderToString(
    strict ? <React.StrictMode>{element}</React.StrictMode> : element,
  );
  const container = document.createElement("div");
  container.innerHTML = serverHtml;
  document.body.appendChild(container);

  const recoverableErrors: unknown[] = [];
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

  let root!: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    root = hydrateRoot(
      container,
      strict ? <React.StrictMode>{element}</React.StrictMode> : element,
      {
        onRecoverableError: (err) => {
          recoverableErrors.push(err);
        },
      },
    );
  });

  const hydrationErrors = errorSpy.mock.calls.filter((args) =>
    String(args[0]).toLowerCase().includes("hydrat"),
  );
  errorSpy.mockRestore();

  return {
    container,
    recoverableErrors,
    hydrationErrors,
    cleanup: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("SSR Hydration & StrictMode Compatibility", () => {
  it("hydrates useForm, nested fields, field defaultValue, and useFieldArray without mismatch warnings", async () => {
    function ProfileForm() {
      const store = useForm({
        initialValues: {
          user: { name: "Ada" },
          tags: [{ label: "ts" }, { label: "react" }],
        },
      });
      const name = useField<string>("user.name", { store });
      const role = useField<string>("role", { store, defaultValue: "editor" });
      const { fields } = useFieldArray({ name: "tags", store });

      return (
        <form>
          <input aria-label="Name" value={name.value ?? ""} onChange={(e) => name.onChange(e.target.value)} />
          <input aria-label="Role" value={role.value ?? ""} onChange={(e) => role.onChange(e.target.value)} />
          <ul>
            {fields.map((f) => (
              <li key={f.id} data-item-id={f.id}>
                {(f as { label: string }).label}
              </li>
            ))}
          </ul>
        </form>
      );
    }

    const res = await hydrateAndCheck(<ProfileForm />);
    expect(res.recoverableErrors).toEqual([]);
    expect(res.hydrationErrors).toEqual([]);
    expect(res.container.querySelector('[data-item-id="sf-item-1"]')?.textContent).toBe("ts");
    expect((res.container.querySelector('input[aria-label="Role"]') as HTMLInputElement).value).toBe("editor");
    res.cleanup();
  });

  it("hydrates DynamicForm in React.StrictMode without mismatch warnings", async () => {
    const schema = [
      { name: "email", type: "email", label: "Email", required: true },
      { name: "bio", type: "textarea", label: "Bio", defaultValue: "Hello" },
      { name: "newsletter", type: "switch", label: "Newsletter" },
    ];

    const res = await hydrateAndCheck(
      <DynamicForm
        initialValues={{ email: "ada@example.com", newsletter: true }}
        schema={schema}
        onSubmit={() => {}}
      />,
      true,
    );

    expect(res.recoverableErrors).toEqual([]);
    expect(res.hydrationErrors).toEqual([]);
    expect(
      (res.container.querySelector('input[name="email"]') as HTMLInputElement).value,
    ).toBe("ada@example.com");
    res.cleanup();
  });

  it("loads async defaultValues after hydration without hydration mismatch", async () => {
    let resolveDefaults!: (v: { username: string }) => void;
    const loader = vi.fn(
      () =>
        new Promise<{ username: string }>((r) => {
          resolveDefaults = r;
        }),
    );

    function AsyncDefaultForm() {
      const store = useForm<{ username: string }>({
        defaultValues: loader,
      });
      const meta = useFormMeta(store);
      const username = useField<string>("username", { store });
      return (
        <div>
          <span data-testid="loading">{String(meta.isLoading)}</span>
          <input
            aria-label="Username"
            value={username.value ?? ""}
            onChange={(e) => username.onChange(e.target.value)}
          />
        </div>
      );
    }

    const res = await hydrateAndCheck(<AsyncDefaultForm />);
    expect(res.recoverableErrors).toEqual([]);
    expect(res.hydrationErrors).toEqual([]);
    expect(res.container.querySelector('[data-testid="loading"]')?.textContent).toBe("true");

    await act(async () => {
      resolveDefaults({ username: "hydrated-user" });
    });

    await waitFor(() => {
      expect(res.container.querySelector('[data-testid="loading"]')?.textContent).toBe("false");
      expect(
        (res.container.querySelector('input[aria-label="Username"]') as HTMLInputElement).value,
      ).toBe("hydrated-user");
    });

    res.cleanup();
  });
});
