import { useEffect, useState } from "react";

export interface RouteState {
  projectId: string | null;
  pageId: string | null;
}

function parseHash(hash: string): RouteState {
  const cleaned = hash.replace(/^#\/?/, "").trim();
  if (!cleaned) {
    return { projectId: null, pageId: null };
  }
  const [projectId, pageId] = cleaned.split("/").filter(Boolean);
  return {
    projectId: projectId ? decodeURIComponent(projectId) : null,
    pageId: pageId ? decodeURIComponent(pageId) : null,
  };
}

export function buildHash(projectId: string | null, pageId?: string | null): string {
  if (!projectId) return "#/";
  if (!pageId) return `#/${encodeURIComponent(projectId)}`;
  return `#/${encodeURIComponent(projectId)}/${encodeURIComponent(pageId)}`;
}

export function navigateTo(projectId: string | null, pageId?: string | null): void {
  const next = buildHash(projectId, pageId);
  if (window.location.hash !== next) {
    window.location.hash = next;
  }
}

export function useHashRoute(): RouteState {
  const [route, setRoute] = useState<RouteState>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return route;
}
