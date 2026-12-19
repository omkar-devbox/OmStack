import { buildHash } from "@/app/router";
import type { ProjectRegistryEntry } from "@/app/types";
import { PageHeader } from "@/components/PageHeader";

interface HomePageProps {
  projects: readonly ProjectRegistryEntry[];
}

export function HomePage({ projects }: HomePageProps) {
  return (
    <div className="pg-page">
      <PageHeader
        title="OmStack Playground"
        description="One common React workspace for all OmStack libraries. Each project loads lazily from its sibling source folder with isolated pages, examples, and navigation."
      />

      <div className="pg-grid">
        {projects.map((project) => (
          <a key={project.id} href={buildHash(project.id)} className="pg-project-card">
            <div className="pg-project-card-top">
              <h2>{project.name}</h2>
              {project.badge ? (
                <span className={`pg-pill pg-pill--${project.status}`}>{project.badge}</span>
              ) : null}
            </div>
            <p>{project.description}</p>
            <div className="pg-project-card-meta">
              <span>{project.id}</span>
              <span>v{project.version}</span>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
