// @vitest-environment node
import { createServer } from "vite";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

describe("Vite SSR & Built Package Entry Verification", () => {
  it("loads and renders DynamicForm and hooks through Vite ssrLoadModule", async () => {
    const server = await createServer({
      configLoader: "runner",
      server: { middlewareMode: true },
      appType: "custom",
      optimizeDeps: { noDiscovery: true },
    });

    try {
      const mod = await server.ssrLoadModule("/src/index.ts");
      const React = await import("react");
      const html = renderToString(
        React.createElement(mod.DynamicForm, {
          initialValues: { company: "Sutra" },
          schema: [
            { name: "company", type: "text", label: "Company", required: true },
            { name: "plan", type: "select", label: "Plan", options: ["Free", "Pro"] },
          ],
          onSubmit: () => {},
        }),
      );

      expect(html).toContain('value="Sutra"');
      expect(html).toContain("Submit");
    } finally {
      await server.close();
    }
  }, 20000);

  it("imports built dist/ ESM entries in pure Node SSR without browser globals", async () => {
    const distIndexPath = "../../dist/index.js";
    const distValidationPath = "../../dist/validation.js";
    const distIndex = (await import(
      /* @vite-ignore */ distIndexPath
    )) as typeof import("../../src/index");
    const distValidation = (await import(
      /* @vite-ignore */ distValidationPath
    )) as typeof import("../../src/validation/validators");
    const React = await import("react");

    const html = renderToString(
      React.createElement(distIndex.DynamicForm, {
        initialValues: { email: "ssr@sutra.dev" },
        schema: [{ name: "email", type: "email", label: "Email" }],
        onSubmit: () => {},
      }),
    );

    expect(html).toContain('value="ssr@sutra.dev"');
    expect(
      distValidation.validateFieldSync(
        "",
        { required: "Required" },
        { name: "email", values: {} },
      ),
    ).toBe("Required");
  });
});
