import { CodeBlock } from "@/components/CodeBlock";

export function GettingStartedExample() {
  return (
    <CodeBlock
      language="tsx"
      code={`// Once ../omstack-table/src/index.ts is implemented:
import { DataTable } from "@omstack/table";

export function BasicTableExample() {
  return <DataTable columns={[]} data={[]} />;
}`}
    />
  );
}
