import { lazy } from "react";
import type { ProjectManifest } from "@/app/types";

const omstackTableManifest: ProjectManifest = {
  id: "omstack-table",
  name: "OmStack Table",
  defaultPage: "overview",
  pages: [
    {
      id: "overview",
      label: "Overview",
      component: lazy(() => import("./pages/OverviewPage")),
    },
  ],
};

export default omstackTableManifest;
