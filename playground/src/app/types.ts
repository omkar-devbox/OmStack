import type { ComponentType, LazyExoticComponent } from "react";

export type ProjectStatus = "active" | "coming-soon" | "template";

/** Lightweight metadata stored in the central registry (loaded eagerly at startup). */
export interface ProjectRegistryEntry {
  id: string;
  name: string;
  description: string;
  version: string;
  status: ProjectStatus;
  badge?: string;
  /** Lazy dynamic import so no project code loads until the user selects it. */
  load: () => Promise<{ default: ProjectManifest }>;
}

/** A single lazy-loaded page inside a project. */
export interface ProjectPage {
  id: string;
  label: string;
  description?: string;
  component: LazyExoticComponent<ComponentType>;
}

/** Exported by each `projects/<id>/index.ts`. */
export interface ProjectManifest {
  id: string;
  name: string;
  defaultPage: string;
  pages: ProjectPage[];
}
