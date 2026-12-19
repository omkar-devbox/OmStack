import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="pg-empty">
      <h2>{title}</h2>
      <p>{description}</p>
      {action ? <div className="pg-empty-action">{action}</div> : null}
    </div>
  );
}
