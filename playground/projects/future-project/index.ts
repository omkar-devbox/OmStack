import { lazy } from "react";
import type { ProjectManifest } from "@/app/types";

const futureProjectManifest: ProjectManifest = {
  id: "future-project",
  name: "Future Project",
  defaultPage: "overview",
  pages: [
    {
      id: "overview",
      label: "Template Guide",
      component: lazy(() => import("./pages/OverviewPage")),
    },
  ],
};

export default futureProjectManifest;
