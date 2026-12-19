import type { ProjectRegistryEntry } from "@/app/types";

/**
 * Central OmStack Playground registry.
 *
 * IMPORTANT: Never statically import project files here.
 * Every entry uses a dynamic `import()` so only the selected project is loaded.
 */
export const PROJECT_REGISTRY: readonly ProjectRegistryEntry[] = [
  {
    id: "omstack-form",
    name: "OmStack Form",
    description: "Zero-dependency, schema-driven React form engine with dynamic fields, select, and calendar.",
    version: "0.1.0",
    status: "active",
    badge: "Live",
    load: () => import("../../projects/omstack-form/index"),
  },
  {
    id: "omstack-table",
    name: "OmStack Table",
    description: "High-performance React table library workspace (ready for library implementation).",
    version: "0.0.0",
    status: "coming-soon",
    badge: "Soon",
    load: () => import("../../projects/omstack-table/index"),
  },
  {
    id: "future-project",
    name: "Future Project",
    description: "Starter template demonstrating how to add a new OmStack library to the playground.",
    version: "template",
    status: "template",
    badge: "Template",
    load: () => import("../../projects/future-project/index"),
  },
];

export function getProjectEntry(id: string | null): ProjectRegistryEntry | undefined {
  if (!id) return undefined;
  return PROJECT_REGISTRY.find((entry) => entry.id === id);
}
