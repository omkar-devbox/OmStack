import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DynamicForm,
  getDefaultCssState,
  getDefaultCssText,
  hasActiveCustomCss,
  isDefaultCssLoaded,
  loadDefaultCss,
  registerCustomCss,
  resetDefaultCssManager,
  setCustomCssActive,
  subscribeDefaultCss,
  unloadDefaultCss,
  unregisterCustomCss,
  useDefaultCss,
} from "../../src/index";

function getDefaultStyleNodes(): HTMLStyleElement[] {
  return Array.from(
    document.head.querySelectorAll<HTMLStyleElement>(
      'style[data-om-default-css="true"]',
    ),
  );
}

function getCustomStyleNodes(): HTMLStyleElement[] {
  return Array.from(
    document.head.querySelectorAll<HTMLStyleElement>(
      "style[data-om-custom-css]",
    ),
  );
}

describe("Default CSS Dynamic Loading and Unloading", () => {
  beforeEach(() => {
    resetDefaultCssManager();
  });

  it("loads default CSS once on initial render without duplicates", () => {
    render(
      <DynamicForm
        schema={[{ name: "email", type: "email", label: "Email" }]}
        onSubmit={() => {}}
      />,
    );

    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(isDefaultCssLoaded()).toBe(true);
    expect(hasActiveCustomCss()).toBe(false);
    expect(getDefaultCssState()).toMatchObject({
      status: "loaded",
      isDefaultLoaded: true,
      customCssCount: 0,
      hasCustomCss: false,
    });

    // Repeated calls must reuse the existing tag instead of appending duplicates.
    expect(loadDefaultCss()).toBe(true);
    expect(loadDefaultCss()).toBe(true);
    expect(getDefaultStyleNodes()).toHaveLength(1);
  });

  it("completely unloads default CSS when custom CSS string is applied and blocks reload", () => {
    const customStyle = ".sf-field { border: 2px solid rebeccapurple; }";
    render(
      <DynamicForm
        customCss={customStyle}
        customCssId="brand-theme"
        schema={[{ name: "name", type: "text", label: "Name" }]}
        onSubmit={() => {}}
      />,
    );

    expect(getDefaultStyleNodes()).toHaveLength(0);
    expect(isDefaultCssLoaded()).toBe(false);
    expect(hasActiveCustomCss()).toBe(true);
    expect(getCustomStyleNodes()).toHaveLength(1);
    expect(getCustomStyleNodes()[0].textContent).toBe(customStyle);

    // Default CSS must NOT reload while custom CSS is active.
    expect(loadDefaultCss()).toBe(false);
    expect(getDefaultStyleNodes()).toHaveLength(0);
  });

  it("unloads default CSS when custom CSS boolean flag is enabled and reloads when disabled", () => {
    loadDefaultCss();
    expect(getDefaultStyleNodes()).toHaveLength(1);

    setCustomCssActive(true);
    expect(getDefaultStyleNodes()).toHaveLength(0);
    expect(getCustomStyleNodes()).toHaveLength(0);
    expect(hasActiveCustomCss()).toBe(true);
    expect(loadDefaultCss()).toBe(false);

    setCustomCssActive(false);
    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(hasActiveCustomCss()).toBe(false);
    expect(getDefaultCssState().status).toBe("loaded");
  });

  it("reloads default CSS when custom CSS is removed or cleared", () => {
    function ToggleCssForm() {
      const [customCss, setCustomCss] = useState<string | undefined>(
        ".sf-input { color: crimson; }",
      );
      return (
        <div>
          <button type="button" onClick={() => setCustomCss(undefined)}>
            Remove CSS
          </button>
          <button type="button" onClick={() => setCustomCss("   ")}>
            Clear CSS
          </button>
          <DynamicForm
            customCss={customCss}
            schema={[{ name: "title", type: "text", label: "Title" }]}
            onSubmit={() => {}}
          />
        </div>
      );
    }

    render(<ToggleCssForm />);
    expect(getDefaultStyleNodes()).toHaveLength(0);
    expect(getCustomStyleNodes()).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Remove CSS" }));
    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(getCustomStyleNodes()).toHaveLength(0);
    expect(getDefaultCssState().status).toBe("loaded");

    // Whitespace-only custom CSS counts as disabled.
    fireEvent.click(screen.getByRole("button", { name: "Clear CSS" }));
    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(getCustomStyleNodes()).toHaveLength(0);
  });

  it("updates custom CSS in place without recreating the element or reloading default CSS", () => {
    const initialCss = ".sf-field { gap: 4px; }";
    const updatedCss = ".sf-field { gap: 16px; }";
    const listener = vi.fn();
    const unsubscribe = subscribeDefaultCss(listener);

    try {
      registerCustomCss("live-editor", initialCss);
      const initialNode = getCustomStyleNodes()[0];
      expect(initialNode.textContent).toBe(initialCss);
      expect(getDefaultStyleNodes()).toHaveLength(0);
      const callsAfterRegister = listener.mock.calls.length;

      registerCustomCss("live-editor", updatedCss);
      const updatedNode = getCustomStyleNodes()[0];

      // Same DOM node mutated in place prevents flicker and avoids redundant notifications.
      expect(updatedNode).toBe(initialNode);
      expect(updatedNode.textContent).toBe(updatedCss);
      expect(getDefaultStyleNodes()).toHaveLength(0);
      expect(listener.mock.calls.length).toBe(callsAfterRegister);
    } finally {
      unsubscribe();
    }
  });

  it("coordinates multiple components so default CSS reloads only after the last custom CSS is removed", () => {
    function MultiFormDemo() {
      const [firstCustom, setFirstCustom] = useState(true);
      const [secondCustom, setSecondCustom] = useState(false);

      return (
        <div>
          <button
            type="button"
            onClick={() => setFirstCustom((previous) => !previous)}
          >
            Toggle First
          </button>
          <button
            type="button"
            onClick={() => setSecondCustom((previous) => !previous)}
          >
            Toggle Second
          </button>
          <DynamicForm
            customCssId="form-a"
            customCss={firstCustom ? ".a { color: red; }" : false}
            schema={[{ name: "a", type: "text", label: "A" }]}
            onSubmit={() => {}}
          />
          <DynamicForm
            customCssId="form-b"
            customCss={secondCustom ? ".b { color: blue; }" : false}
            schema={[{ name: "b", type: "text", label: "B" }]}
            onSubmit={() => {}}
          />
        </div>
      );
    }

    render(<MultiFormDemo />);
    expect(getDefaultStyleNodes()).toHaveLength(0);
    expect(getDefaultCssState().customCssCount).toBe(1);

    // Enable second custom CSS while first is active.
    fireEvent.click(screen.getByRole("button", { name: "Toggle Second" }));
    expect(getDefaultStyleNodes()).toHaveLength(0);
    expect(getDefaultCssState().customCssCount).toBe(2);

    // Disable first; second is still active so default CSS must stay unloaded.
    fireEvent.click(screen.getByRole("button", { name: "Toggle First" }));
    expect(getDefaultStyleNodes()).toHaveLength(0);
    expect(getDefaultCssState().customCssCount).toBe(1);

    // Disable second; now no custom CSS remains so default CSS reloads once.
    fireEvent.click(screen.getByRole("button", { name: "Toggle Second" }));
    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(getDefaultCssState().customCssCount).toBe(0);
    expect(getDefaultCssState().status).toBe("loaded");
  });

  it("swaps stylesheets in flicker-free order (new sheet inserted before old sheet removed)", () => {
    loadDefaultCss();
    const events: string[] = [];

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of Array.from(mutation.addedNodes)) {
          if (node instanceof HTMLStyleElement) {
            if (node.hasAttribute("data-om-custom-css")) events.push("add-custom");
            if (node.hasAttribute("data-om-default-css")) events.push("add-default");
          }
        }
        for (const node of Array.from(mutation.removedNodes)) {
          if (node instanceof HTMLStyleElement) {
            if (node.hasAttribute("data-om-custom-css")) events.push("remove-custom");
            if (node.hasAttribute("data-om-default-css")) events.push("remove-default");
          }
        }
      }
    });

    observer.observe(document.head, { childList: true });
    let mutations: MutationRecord[] = [];
    try {
      registerCustomCss("swap-test", ".sf-field { margin: 0; }");
      unregisterCustomCss("swap-test");
      mutations = observer.takeRecords();
    } finally {
      observer.disconnect();
    }

    for (const mutation of mutations) {
      for (const node of Array.from(mutation.addedNodes)) {
        if (node instanceof HTMLStyleElement) {
          if (node.hasAttribute("data-om-custom-css")) events.push("add-custom");
          if (node.hasAttribute("data-om-default-css")) events.push("add-default");
        }
      }
      for (const node of Array.from(mutation.removedNodes)) {
        if (node instanceof HTMLStyleElement) {
          if (node.hasAttribute("data-om-custom-css")) events.push("remove-custom");
          if (node.hasAttribute("data-om-default-css")) events.push("remove-default");
        }
      }
    }

    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(getCustomStyleNodes()).toHaveLength(0);
    expect(events).toEqual([
      "add-custom",
      "remove-default",
      "add-default",
      "remove-custom",
    ]);
  });

  it("adopts SSR-rendered default CSS and removes any duplicate tags during hydration", () => {
    const ssrStyle = document.createElement("style");
    ssrStyle.setAttribute("data-om-default-css", "true");
    ssrStyle.textContent = getDefaultCssText();
    document.head.appendChild(ssrStyle);

    const duplicateStyle = document.createElement("style");
    duplicateStyle.setAttribute("data-om-default-css", "true");
    duplicateStyle.textContent = "/* duplicate */";
    document.head.appendChild(duplicateStyle);

    function HookConsumer() {
      const state = useDefaultCss();
      return <span data-testid="css-status">{state.status}</span>;
    }

    render(<HookConsumer />);

    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(getDefaultStyleNodes()[0]).toBe(ssrStyle);
    expect(screen.getByTestId("css-status").textContent).toBe("loaded");

    act(() => {
      unloadDefaultCss();
    });
    expect(getDefaultStyleNodes()).toHaveLength(0);
  });

  it("reloads default CSS when the last component using custom CSS unmounts", () => {
    const { unmount } = render(
      <DynamicForm
        customCss=".sf-field { padding: 4px; }"
        schema={[{ name: "x", type: "text", label: "X" }]}
        onSubmit={() => {}}
      />,
    );

    expect(getDefaultStyleNodes()).toHaveLength(0);
    unmount();
    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(getCustomStyleNodes()).toHaveLength(0);
  });
});
