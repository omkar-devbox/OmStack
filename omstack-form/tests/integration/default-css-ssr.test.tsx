// @vitest-environment node
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DynamicForm,
  getDefaultCssState,
  getDefaultCssText,
  loadDefaultCss,
  registerCustomCss,
  resetDefaultCssManager,
  unloadDefaultCss,
  unregisterCustomCss,
} from "../../src/index";

describe("Default CSS Manager SSR Compatibility (Node without DOM)", () => {
  it("exposes combined default CSS text and safe no-op manager APIs on the server", () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");

    const cssText = getDefaultCssText();
    expect(cssText).toContain(".sf-field");
    expect(cssText).toContain("--sf-primary");

    expect(loadDefaultCss()).toBe(false);
    unloadDefaultCss();
    expect(getDefaultCssState()).toEqual({
      status: "idle",
      isDefaultLoaded: false,
      customCssCount: 0,
      hasCustomCss: false,
      activeCustomCssIds: [],
    });

    registerCustomCss("ssr-form", ".sf-field { color: teal; }");
    unregisterCustomCss("ssr-form");
    resetDefaultCssManager();
  });

  it("renders DynamicForm with and without customCss cleanly during SSR", () => {
    const defaultHtml = renderToString(
      <DynamicForm
        schema={[{ name: "email", type: "email", label: "Email" }]}
        onSubmit={() => {}}
      />,
    );
    expect(defaultHtml).toContain("Email");

    const customHtml = renderToString(
      <DynamicForm
        customCss=".sf-field { border: 1px solid navy; }"
        schema={[{ name: "email", type: "email", label: "Email" }]}
        onSubmit={() => {}}
      />,
    );
    expect(customHtml).toContain("Email");
  });
});
