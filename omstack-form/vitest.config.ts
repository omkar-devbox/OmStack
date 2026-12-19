import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    // Keep the library's ?raw stylesheet imports available to CSS assertions.
    css: { include: [/\.css/] },
    setupFiles: ["./tests/setup.ts"],
  },
});
