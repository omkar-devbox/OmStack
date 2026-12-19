import { CodeBlock } from "@/components/CodeBlock";

export function TemplateExample() {
  return (
    <CodeBlock
      language="ts"
      code={`// In src/registry/index.ts
{
  id: "my-lib",
  name: "OmStack MyLib",
  description: "Short library summary.",
  version: "0.1.0",
  status: "active",
  badge: "Live",
  load: () => import("../../projects/my-lib/index"),
}`}
    />
  );
}
