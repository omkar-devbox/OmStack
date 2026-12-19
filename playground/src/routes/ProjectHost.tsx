import { Suspense, useEffect, useState } from "react";
import { buildHash } from "@/app/router";
import type { ProjectManifest, ProjectRegistryEntry } from "@/app/types";
import { EmptyState } from "@/components/EmptyState";
import { LoadingFallback } from "@/components/LoadingFallback";

interface ProjectHostProps {
  entry: ProjectRegistryEntry;
  pageId: string | null;
  onManifestLoaded: (manifest: ProjectManifest | null) => void;
}

export function ProjectHost({ entry, pageId, onManifestLoaded }: ProjectHostProps) {
  const [manifest, setManifest] = useState<ProjectManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setManifest(null);
    setError(null);
    onManifestLoaded(null);

    entry
      .load()
      .then((mod) => {
        if (cancelled) return;
        setManifest(mod.default);
        onManifestLoaded(mod.default);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Failed to load project.";
        setError(message);
      });

    return () => {
      cancelled = true;
    };
  }, [entry, onManifestLoaded]);

  if (error) {
    return (
      <EmptyState
        title={`Unable to load ${entry.name}`}
        description={error}
        action={
          <a href={buildHash(null)} className="pg-btn">
            Back to overview
          </a>
        }
      />
    );
  }

  if (!manifest || manifest.id !== entry.id) {
    return <LoadingFallback label={`Loading ${entry.name}...`} />;
  }

  const targetPageId = pageId ?? manifest.defaultPage;
  const activePage =
    manifest.pages.find((page) => page.id === targetPageId) ??
    (targetPageId.startsWith("docs-")
      ? manifest.pages.find((page) => page.id === "docs")
      : undefined) ??
    manifest.pages[0];

  if (!activePage) {
    return (
      <EmptyState
        title="No pages registered"
        description={`Project "${manifest.name}" does not export any pages yet.`}
      />
    );
  }

  const PageComponent = activePage.component;

  return (
    <Suspense fallback={<LoadingFallback label={`Loading ${activePage.label}...`} />}>
      <PageComponent />
    </Suspense>
  );
}
