import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { StyleScope } from "../components/StyleModeBar";
import { DynamicFormExample } from "../examples/DynamicFormExample";

export default function DynamicFormPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Dynamic Form"
        description="Render complete forms from JSON/TypeScript schemas with built-in validation and layout columns."
      />

      <StyleScope>
        <ExampleCard
          title="Profile Schema"
          description="Submit the form to inspect the validated output payload."
        >
          <DynamicFormExample />
        </ExampleCard>
      </StyleScope>
    </div>
  );
}
