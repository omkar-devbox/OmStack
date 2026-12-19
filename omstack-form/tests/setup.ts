import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Newer Node versions can shadow jsdom's per-origin Storage with an inactive global.
const { jsdom } = globalThis as typeof globalThis & {
  jsdom?: { window: Window };
};
if (jsdom?.window?.localStorage) {
  vi.stubGlobal("localStorage", jsdom.window.localStorage);
}
