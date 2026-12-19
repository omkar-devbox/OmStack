import { useCallback, useState } from "react";
import { buildHash, useHashRoute } from "@/app/router";
import type { ProjectManifest } from "@/app/types";
import { EmptyState } from "@/components/EmptyState";
import { PlaygroundLayout } from "@/layouts/PlaygroundLayout";
import { PROJECT_REGISTRY, getProjectEntry } from "@/registry";
import { HomePage } from "@/routes/HomePage";
import { ProjectHost } from "@/routes/ProjectHost";

export function App() {
  const { projectId, pageId } = useHashRoute();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [activeManifest, setActiveManifest] = useState<ProjectManifest | null>(null);

  const activeEntry = getProjectEntry(projectId);

  const handleManifestLoaded = useCallback((manifest: ProjectManifest | null) => {
    setActiveManifest(manifest);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }, []);

  return (
    <PlaygroundLayout
      projects={PROJECT_REGISTRY}
      activeProjectId={projectId}
      activeManifest={projectId ? activeManifest : null}
      activePageId={pageId}
      theme={theme}
      onToggleTheme={toggleTheme}
    >
      {!projectId ? (
        <HomePage projects={PROJECT_REGISTRY} />
      ) : activeEntry ? (
        <ProjectHost
          entry={activeEntry}
          pageId={pageId}
          onManifestLoaded={handleManifestLoaded}
        />
      ) : (
        <EmptyState
          title="Project not found"
          description={`No registered OmStack project matches "${projectId}".`}
          action={
            <a href={buildHash(null)} className="pg-btn">
              Back to overview
            </a>
          }
        />
      )}
    </PlaygroundLayout>
  );
}
