import { useState, type ReactNode } from "react";
import { buildHash } from "@/app/router";
import type { ProjectManifest, ProjectRegistryEntry } from "@/app/types";

interface PlaygroundLayoutProps {
  projects: readonly ProjectRegistryEntry[];
  activeProjectId: string | null;
  activeManifest: ProjectManifest | null;
  activePageId: string | null;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  children: ReactNode;
}

export function PlaygroundLayout({
  projects,
  activeProjectId,
  activeManifest,
  activePageId,
  theme,
  onToggleTheme,
  children,
}: PlaygroundLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="pg-shell" data-theme={theme}>
      <div
        className={`pg-sidebar-backdrop ${sidebarOpen ? "is-open" : ""}`}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      <aside className={`pg-sidebar ${sidebarOpen ? "is-open" : ""}`} aria-label="Projects navigation">
        <div className="pg-brand">
          <a href={buildHash(null)} className="pg-brand-link" onClick={closeSidebar}>
            <span className="pg-brand-mark" aria-hidden="true">
              Ω
            </span>
            <div>
              <div className="pg-brand-title">OmStack</div>
              <div className="pg-brand-sub">Playground</div>
            </div>
          </a>
        </div>

        <nav className="pg-nav">
          <div className="pg-nav-group">
            <a
              href={buildHash(null)}
              className={`pg-nav-item ${!activeProjectId ? "is-active" : ""}`}
              onClick={closeSidebar}
            >
              <span>Overview</span>
            </a>
          </div>

          <div className="pg-nav-group">
            <div className="pg-nav-label">Libraries</div>
            {projects.map((project) => {
              const isSelected = project.id === activeProjectId;
              const resolvedPages = isSelected && activeManifest?.id === project.id ? activeManifest.pages : null;
              const resolvedActivePage = activePageId ?? activeManifest?.defaultPage ?? null;

              return (
                <div key={project.id} className="pg-project-nav">
                  <a
                    href={buildHash(project.id)}
                    className={`pg-nav-item ${isSelected ? "is-active" : ""}`}
                    onClick={closeSidebar}
                  >
                    <span className="pg-nav-item-text">{project.name}</span>
                    {project.badge ? (
                      <span className={`pg-pill pg-pill--${project.status}`}>{project.badge}</span>
                    ) : null}
                  </a>

                  {resolvedPages ? (
                    <div className="pg-subnav">
                      {resolvedPages.map((page) => {
                        const isPageActive =
                          page.id === resolvedActivePage ||
                          (page.id === "docs" && Boolean(resolvedActivePage?.startsWith("docs-")));
                        return (
                          <a
                            key={page.id}
                            href={buildHash(project.id, page.id)}
                            className={`pg-subnav-item ${isPageActive ? "is-active" : ""}`}
                            onClick={closeSidebar}
                          >
                            {page.label}
                          </a>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </nav>

        <div className="pg-sidebar-footer">
          <button
            type="button"
            className="pg-theme-btn"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          >
            <span>{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
          </button>
        </div>
      </aside>

      <div className="pg-content-wrap">
        <header className="pg-topbar">
          <button
            type="button"
            className="pg-menu-btn"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label="Toggle navigation menu"
            aria-expanded={sidebarOpen}
          >
            Menu
          </button>
          <div className="pg-breadcrumb">
            <a href={buildHash(null)}>OmStack</a>
            {activeProjectId ? (
              <>
                <span aria-hidden="true">/</span>
                <span>{activeManifest?.name ?? activeProjectId}</span>
              </>
            ) : null}
          </div>
        </header>

        <main className="pg-main">{children}</main>
      </div>
    </div>
  );
}
