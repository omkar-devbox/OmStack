import { CodeBlock } from "@/components/CodeBlock";

interface FormStatePreviewProps {
  title?: string;
  values: unknown;
}

export function FormStatePreview({ title = "Live state", values }: FormStatePreviewProps) {
  return (
    <div className="pg-stack">
      <strong style={{ fontSize: 13 }}>{title}</strong>
      <CodeBlock language="json" code={JSON.stringify(values, null, 2)} />
    </div>
  );
}
