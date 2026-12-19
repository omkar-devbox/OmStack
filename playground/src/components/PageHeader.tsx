import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, badge, actions }: PageHeaderProps) {
  return (
    <header className="pg-page-header">
      <div>
        <div className="pg-page-title-row">
          <h1 className="pg-page-title">{title}</h1>
          {badge ? <span className="pg-badge">{badge}</span> : null}
        </div>
        {description ? <p className="pg-page-desc">{description}</p> : null}
      </div>
      {actions ? <div className="pg-page-actions">{actions}</div> : null}
    </header>
  );
}
