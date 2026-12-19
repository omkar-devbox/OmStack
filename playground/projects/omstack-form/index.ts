import { lazy } from "react";
import type { ProjectManifest } from "@/app/types";

const omstackFormManifest: ProjectManifest = {
  id: "omstack-form",
  name: "OmStack Form",
  defaultPage: "overview",
  pages: [
    {
      id: "overview",
      label: "Overview",
      component: lazy(() => import("./pages/OverviewPage")),
    },
    {
      id: "styling",
      label: "Styling & Themes",
      component: lazy(() => import("./pages/StylingPage")),
    },
    {
      id: "fields",
      label: "All Fields",
      component: lazy(() => import("./pages/FieldsPage")),
    },
    {
      id: "security",
      label: "Security & KYC",
      component: lazy(() => import("./pages/SecurityFieldsPage")),
    },
    {
      id: "select-calendar",
      label: "Select & Calendar",
      component: lazy(() => import("./pages/SelectCalendarPage")),
    },
    {
      id: "dynamic-form",
      label: "Dynamic Form",
      component: lazy(() => import("./pages/DynamicFormPage")),
    },
    {
      id: "builder-devtools",
      label: "Builder & DevTools",
      component: lazy(() => import("./pages/BuilderDevToolsPage")),
    },
    {
      id: "docs",
      label: "Documentation",
      component: lazy(() => import("./pages/DocsPage")),
    },
  ],
};

export default omstackFormManifest;
