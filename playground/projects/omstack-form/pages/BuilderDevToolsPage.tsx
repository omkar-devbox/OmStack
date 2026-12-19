import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { StyleScope } from "../components/StyleModeBar";
import { BuilderDevToolsExample } from "../examples/BuilderDevToolsExample";

export default function BuilderDevToolsPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Form Builder & DevTools"
        description="Interactive schema builder paired with live DynamicForm rendering and FormDevTools."
      />

      <StyleScope>
        <ExampleCard
          title="Interactive Builder"
          description="Add, reorder, or edit fields and test the generated form live below."
        >
          <BuilderDevToolsExample />
        </ExampleCard>
      </StyleScope>
    </div>
  );
}
