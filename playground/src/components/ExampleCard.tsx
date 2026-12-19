import type { ReactNode } from "react";

interface ExampleCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function ExampleCard({ title, description, children, footer }: ExampleCardProps) {
  return (
    <section className="pg-card">
      <div className="pg-card-header">
        <h2 className="pg-card-title">{title}</h2>
        {description ? <p className="pg-card-desc">{description}</p> : null}
      </div>
      <div className="pg-card-body">{children}</div>
      {footer ? <div className="pg-card-footer">{footer}</div> : null}
    </section>
  );
}
