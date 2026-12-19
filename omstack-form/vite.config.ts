// @ts-nocheck
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import unifiedSchema from "./schemas/omstack-form.schema.json";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

function copyStylesPlugin() {
  return {
    name: "copy-om-styles",
    apply: (_config, env) => env.command === "build" && _config.build?.write !== false,
    closeBundle() {
      const outDir = resolve(projectRoot, "dist/styles");
      mkdirSync(outDir, { recursive: true });
      writeFileSync(
        resolve(outDir, "../text-input.schema.json"),
        JSON.stringify(unifiedSchema.$defs.textInput, null, 2),
      );
      copyFileSync(
        resolve(projectRoot, "src/styles/omstack-form.css"),
        resolve(outDir, "structure.css"),
      );
      copyFileSync(
        resolve(projectRoot, "src/styles/theme.css"),
        resolve(outDir, "theme.css"),
      );
      writeFileSync(
        resolve(outDir, "omstack-form.css"),
        '@import "./structure.css";\n@import "./theme.css";\n',
      );
    },
  };
}

const CLIENT_ENTRIES = new Set([
  "index.js",
  "core.js",
  "fields.js",
  "select.js",
  "calendar.js",
  "devtools.js",
  "schema.js",
]);

function preserveUseClientPlugin() {
  return {
    name: "preserve-use-client",
    generateBundle(_options, bundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (chunk.type === "chunk" && CLIENT_ENTRIES.has(fileName)) {
          if (!chunk.code.startsWith('"use client"')) {
            chunk.code = `"use client";\n${chunk.code}`;
          }
        }
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), copyStylesPlugin(), preserveUseClientPlugin()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: {
        index: resolve(projectRoot, "src/index.ts"),
        core: resolve(projectRoot, "src/core/formHooks.tsx"),
        fields: resolve(projectRoot, "src/form/FormField.tsx"),
        select: resolve(projectRoot, "src/fields/select/Select.tsx"),
        calendar: resolve(projectRoot, "src/fields/calendar/DatePicker.tsx"),
        validation: resolve(projectRoot, "src/validation/validators.ts"),
        resolvers: resolve(projectRoot, "src/validation/resolvers.ts"),
        devtools: resolve(projectRoot, "src/devtools/DevTools.tsx"),
        schema: resolve(projectRoot, "src/form/DynamicForm.tsx"),
      },
      formats: ["es"],
    },
    rollupOptions: {
      external: ["react", "react-dom", "react/jsx-runtime"],
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
      },
    },
  },
});
