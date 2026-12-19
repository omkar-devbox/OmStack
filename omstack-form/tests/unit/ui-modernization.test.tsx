import "@testing-library/jest-dom/vitest";
import { renderToString } from "react-dom/server";
import { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DynamicForm,
  Select,
  DatePicker,
  CountryPhone,
  OmstackThemeProvider,
  computePopupPosition,
  themeConfigToCssVars,
  resetDefaultCssManager,
  isDefaultCssLoaded,
  getDefaultCssText,
} from "../../src/index";

function getDefaultStyleNodes(): HTMLStyleElement[] {
  return Array.from(
    document.head.querySelectorAll<HTMLStyleElement>(
      'style[data-om-default-css="true"]',
    ),
  );
}

function mockMatchMedia(initialDark: boolean) {
  let isDark = initialDark;
  const listeners = new Set<() => void>();

  const mql = {
    get matches() {
      return isDark;
    },
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: (_type: string, cb: () => void) => listeners.add(cb),
    removeEventListener: (_type: string, cb: () => void) => listeners.delete(cb),
    addListener: (cb: () => void) => listeners.add(cb),
    removeListener: (cb: () => void) => listeners.delete(cb),
    dispatchEvent: () => true,
  };

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockReturnValue(mql),
  });

  return {
    setDark(next: boolean) {
      isDark = next;
      act(() => {
        for (const listener of listeners) listener();
      });
    },
  };
}

describe("UI Modernization — Default CSS & Theme System", () => {
  beforeEach(() => {
    resetDefaultCssManager();
  });

  it("loads modern default CSS automatically with light and dark theme tokens", () => {
    render(
      <DynamicForm
        aria-label="Default form"
        schema={[{ name: "email", type: "email", label: "Email" }]}
        onSubmit={() => {}}
      />,
    );

    expect(getDefaultStyleNodes()).toHaveLength(1);
    expect(isDefaultCssLoaded()).toBe(true);

    const css = getDefaultCssText();
    expect(css).toContain('[data-sf-theme="light"]');
    expect(css).toContain('[data-sf-theme="dark"]');
    expect(css).toContain('[data-sf-theme="system"]');
    expect(css).toContain("--sf-success:");
    expect(css).toContain("--sf-shadow-popup:");
    expect(css).toContain(".sf-menu--top");

    const form = screen.getByRole("form", { name: "Default form" });
    expect(form).toHaveAttribute("data-sf-theme", "light");
    expect(form).toHaveClass("sf-form");
  });

  it("supports explicit light and dark themes across independent form instances", () => {
    render(
      <div>
        <DynamicForm
          aria-label="Light form"
          theme="light"
          schema={[{ name: "a", type: "text", label: "Field A" }]}
          onSubmit={() => {}}
        />
        <DynamicForm
          aria-label="Dark form"
          theme="dark"
          schema={[{ name: "b", type: "text", label: "Field B" }]}
          onSubmit={() => {}}
        />
      </div>,
    );

    expect(screen.getByRole("form", { name: "Light form" })).toHaveAttribute(
      "data-sf-theme",
      "light",
    );
    expect(screen.getByRole("form", { name: "Dark form" })).toHaveAttribute(
      "data-sf-theme",
      "dark",
    );
  });

  it("responds to system theme preference changes without reload", () => {
    const media = mockMatchMedia(false);

    render(
      <DynamicForm
        aria-label="System form"
        theme="system"
        schema={[{ name: "name", type: "text", label: "Name" }]}
        onSubmit={() => {}}
      />,
    );

    const form = screen.getByRole("form", { name: "System form" });
    expect(form).toHaveAttribute("data-sf-theme", "light");

    media.setDark(true);
    expect(form).toHaveAttribute("data-sf-theme", "dark");

    media.setDark(false);
    expect(form).toHaveAttribute("data-sf-theme", "light");
  });

  it("applies custom themeConfig overrides as scoped CSS variables", () => {
    const vars = themeConfigToCssVars({
      primary: "#60A5FA",
      background: "#111827",
      surface: "#1F2937",
      text: "#F9FAFB",
      border: "#374151",
      error: "#EF4444",
    });

    expect(vars).toEqual({
      "--sf-primary": "#60A5FA",
      "--sf-bg": "#111827",
      "--sf-surface": "#1F2937",
      "--sf-text": "#F9FAFB",
      "--sf-border": "#374151",
      "--sf-error": "#EF4444",
    });

    render(
      <DynamicForm
        aria-label="Custom theme form"
        theme="dark"
        themeConfig={{ primary: "#60A5FA", background: "#111827" }}
        schema={[{ name: "x", type: "text", label: "X" }]}
        onSubmit={() => {}}
      />,
    );

    const form = screen.getByRole("form", { name: "Custom theme form" });
    expect(form).toHaveAttribute("data-sf-theme", "dark");
    expect(form.style.getPropertyValue("--sf-primary")).toBe("#60A5FA");
    expect(form.style.getPropertyValue("--sf-bg")).toBe("#111827");
  });

  it("preserves user input values when switching theme at runtime", () => {
    function SwitchableForm() {
      const [theme, setTheme] = useState<"light" | "dark">("light");
      return (
        <div>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
          >
            Toggle Theme
          </button>
          <DynamicForm
            aria-label="Runtime form"
            theme={theme}
            schema={[{ name: "username", type: "text", label: "Username" }]}
            onSubmit={() => {}}
          />
        </div>
      );
    }

    render(<SwitchableForm />);
    const input = screen.getByLabelText("Username") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "omkar" } });
    expect(input.value).toBe("omkar");

    fireEvent.click(screen.getByRole("button", { name: "Toggle Theme" }));
    expect(screen.getByRole("form", { name: "Runtime form" })).toHaveAttribute(
      "data-sf-theme",
      "dark",
    );
    expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe(
      "omkar",
    );
  });

  it("renders dynamic field counts cleanly (1, 2, 5, 10, 20, 50)", () => {
    for (const count of [1, 2, 5, 10, 20, 50]) {
      const fields = Array.from({ length: count }, (_, i) => ({
        name: `field_${i}`,
        type: i % 3 === 0 ? "text" : i % 3 === 1 ? "email" : "number",
        label: `Field ${i + 1}`,
      }));

      const { unmount } = render(
        <DynamicForm
          aria-label={`Form ${count}`}
          schema={fields}
          onSubmit={() => {}}
        />,
      );

      expect(screen.getByLabelText("Field 1")).toBeInTheDocument();
      expect(screen.getByLabelText(`Field ${count}`)).toBeInTheDocument();
      unmount();
    }
  });

  it("respects customCss override without keeping default stylesheet", () => {
    render(
      <DynamicForm
        customCss=".sf-form { padding: 24px; }"
        customCssId="test-custom-css"
        schema={[{ name: "a", type: "text", label: "A" }]}
        onSubmit={() => {}}
      />,
    );

    expect(getDefaultStyleNodes()).toHaveLength(0);
    const custom = document.head.querySelector('style[data-om-custom-css="test-custom-css"]');
    expect(custom).not.toBeNull();
    expect(custom?.textContent).toBe(".sf-form { padding: 24px; }");
  });
});

describe("UI Modernization — Reusable Popup Positioning", () => {
  it("opens below when sufficient space exists below", () => {
    const pos = computePopupPosition({
      anchorRect: { top: 100, bottom: 140, left: 50, right: 250, width: 200, height: 40 },
      boundaryRect: { top: 0, bottom: 800, left: 0, right: 1200 },
      preferredHeight: 260,
    });

    expect(pos.placement).toBe("bottom");
    expect(pos.maxHeight).toBe(260);
  });

  it("flips above when space below is insufficient and above has more space", () => {
    const pos = computePopupPosition({
      anchorRect: { top: 620, bottom: 660, left: 50, right: 250, width: 200, height: 40 },
      boundaryRect: { top: 0, bottom: 720, left: 0, right: 1200 },
      preferredHeight: 260,
    });

    expect(pos.placement).toBe("top");
    expect(pos.maxHeight).toBe(260);
  });

  it("picks the direction with more space when both directions are constrained", () => {
    const pos = computePopupPosition({
      anchorRect: { top: 200, bottom: 240, left: 50, right: 250, width: 200, height: 40 },
      boundaryRect: { top: 0, bottom: 320, left: 0, right: 1200 },
      preferredHeight: 300,
    });

    expect(pos.placement).toBe("top");
    expect(pos.maxHeight).toBeLessThanOrEqual(200);
    expect(pos.maxHeight).toBeGreaterThan(0);
  });

  it("clamps horizontal position to prevent right-edge clipping on small viewports", () => {
    const pos = computePopupPosition({
      anchorRect: { top: 100, bottom: 140, left: 260, right: 360, width: 100, height: 40 },
      boundaryRect: { top: 0, bottom: 600, left: 0, right: 375 },
      preferredWidth: 288,
      preferredHeight: 260,
      viewportPadding: 8,
    });

    expect(pos.left).toBeLessThanOrEqual(375 - 8 - 288);
    expect(pos.offsetX).toBeLessThan(0);
  });

  it("propagates instance theme & themeConfig to portal-rendered Select menus", () => {
    const portalTarget = document.createElement("div");
    document.body.appendChild(portalTarget);

    try {
      render(
        <OmstackThemeProvider theme="dark" themeConfig={{ primary: "#38BDF8" }}>
          <Select
            label="Country"
            options={[
              { label: "India", value: "in" },
              { label: "USA", value: "us" },
            ]}
            menuPortalTarget={portalTarget}
          />
        </OmstackThemeProvider>,
      );

      fireEvent.click(screen.getByRole("combobox"));
      const listbox = portalTarget.querySelector<HTMLElement>('[role="listbox"]');
      expect(listbox).not.toBeNull();
      expect(listbox).toHaveAttribute("data-sf-theme", "dark");
      expect(listbox?.style.getPropertyValue("--sf-primary")).toBe("#38BDF8");
    } finally {
      portalTarget.remove();
    }
  });

  it("supports DatePicker UP/DOWN placement attribute", () => {
    render(<DatePicker label="Birth Date" placement="top" />);
    const input = screen.getByLabelText("Birth Date");
    fireEvent.focus(input);
    const dialog = screen.getByRole("dialog", { name: "Date and time picker" });
    expect(dialog).toHaveAttribute("data-sf-placement", "top");
    expect(dialog).toHaveClass("sf-menu--top");
  });
});

describe("UI Modernization — Unified CountryPhone Input", () => {
  it("renders unified control with flag, dial code, phone input, and clear button", () => {
    const onChange = vi.fn();
    render(
      <CountryPhone
        label="Country Phone"
        name="phone"
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Country calling code" });
    expect(trigger).toHaveTextContent("+91");

    const input = screen.getByLabelText("Country Phone") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "98765 43210" } });
    expect(onChange).toHaveBeenLastCalledWith("+919876543210");

    const clearBtn = screen.getByRole("button", { name: "Clear phone number" });
    fireEvent.click(clearBtn);
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("supports custom countries with flagUrl images and switches country code", () => {
    const onChange = vi.fn();
    render(
      <CountryPhone
        label="Mobile"
        countries={[
          { dialCode: "+91", code: "IN", name: "India", flagUrl: "/flags/in.png" },
          { dialCode: "+1", code: "US", name: "United States", flagUrl: "/flags/us.png" },
        ]}
        defaultValue="+919876543210"
        onChange={onChange}
        searchable
      />,
    );

    const trigger = screen.getByRole("button", { name: "Country calling code" });
    const img = trigger.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("src")).toBe("/flags/in.png");

    fireEvent.click(trigger);
    expect(screen.getByRole("textbox", { name: "Search country" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("option", { name: /United States/i }));
    expect(onChange).toHaveBeenLastCalledWith("+19876543210");
  });
});

describe("Enterprise Design System — Multi-Resolution & Accessibility", () => {
  it("positions popups cleanly across HD, FHD, 2K, 4K, and 8K viewports without stretching", () => {
    const viewports = [
      { name: "HD", width: 1366, height: 768 },
      { name: "FHD", width: 1920, height: 1080 },
      { name: "2K", width: 2560, height: 1440 },
      { name: "4K", width: 3840, height: 2160 },
      { name: "8K", width: 7680, height: 4320 },
    ];

    for (const vp of viewports) {
      const pos = computePopupPosition({
        anchorRect: {
          top: 200,
          bottom: 240,
          left: vp.width - 300,
          right: vp.width - 40,
          width: 260,
          height: 40,
        },
        boundaryRect: { top: 0, bottom: vp.height, left: 0, right: vp.width },
        preferredHeight: 370,
        preferredWidth: 360,
      });

      expect(pos.placement).toBe("bottom");
      expect(pos.maxHeight).toBe(370);
      expect(pos.left + 360).toBeLessThanOrEqual(vp.width - 8);
    }
  });

  it("includes standardized token scale, touch targets, reduced motion, and forced-colors rules", () => {
    const css = getDefaultCssText();
    expect(css).toContain("--sf-space-1:");
    expect(css).toContain("--sf-font-size-md:");
    expect(css).toContain("--sf-radius-pill:");
    expect(css).toContain("@media (pointer: coarse)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (forced-colors: active)");
    expect(css).toContain(":focus-visible");
  });

  it("renders 4-row, 5-row, and 6-row months completely without unnecessary scrolling", () => {
    const months = [
      { label: "4-row (Feb 2026)", value: "2026-02-15", lastDay: "28" },
      { label: "5-row (Dec 2026)", value: "2026-12-19", lastDay: "31" },
      { label: "6-row (Aug 2026)", value: "2026-08-15", lastDay: "31" },
    ];

    for (const m of months) {
      const { unmount } = render(
        <DatePicker label={m.label} defaultValue={m.value} showTodayButton />,
      );

      fireEvent.focus(screen.getByLabelText(m.label));
      const dialog = screen.getByRole("dialog", { name: "Date and time picker" });

      // Full month visible with no constrained scrolling flag on normal viewports.
      expect(dialog).not.toHaveAttribute("data-sf-constrained");
      expect(screen.getByRole("button", { name: "Previous" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Next" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: m.lastDay })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Clear" })).toBeInTheDocument();
      unmount();
    }

    // Only marks constrained=true when viewport genuinely cannot fit the calendar.
    const tightPos = computePopupPosition({
      anchorRect: { top: 120, bottom: 160, left: 20, right: 320, width: 300, height: 40 },
      boundaryRect: { top: 0, bottom: 300, left: 0, right: 800 },
      preferredHeight: 328,
    });
    expect(tightPos.isConstrained).toBe(true);
    expect(tightPos.maxHeight).toBeLessThan(328);
  });
});

it("keeps defaults active beside optional scoped CSS", () => {
  // jsdom cannot parse CSS @scope. Check the issued SSR markup and default owner separately.
  const html = renderToString(<>
    <DynamicForm schema={[]} onSubmit={vi.fn()} scopedCss=".sf-form { color: teal; }" styleNonce="example" />
    <DynamicForm schema={[]} onSubmit={vi.fn()} />
  </>);
  expect(html.match(/<form[^>]*data-sf-scope=/g)).toHaveLength(1);
  expect(html).toContain("@scope");
  expect(html).toContain('nonce="example"');
  render(<DynamicForm schema={[]} onSubmit={vi.fn()} />);
  expect(isDefaultCssLoaded()).toBe(true);
});
