interface LoadingFallbackProps {
  label?: string;
}

export function LoadingFallback({ label = "Loading module..." }: LoadingFallbackProps) {
  return (
    <div className="pg-loading" role="status" aria-live="polite">
      <span className="pg-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
