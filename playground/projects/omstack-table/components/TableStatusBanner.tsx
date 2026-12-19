export function TableStatusBanner() {
  return (
    <div className="pg-callout">
      <strong>Workspace ready:</strong> <code>../omstack-table/</code> is currently empty. As soon
      as you add <code>../omstack-table/src/index.ts</code>, import components directly from{" "}
      <code>@omstack/table</code> inside <code>playground/projects/omstack-table/examples/</code>.
    </div>
  );
}
