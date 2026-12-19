import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { TemplateNotice } from "../components/TemplateNotice";
import { TemplateExample } from "../examples/TemplateExample";

export default function OverviewPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Future Project Template"
        badge="Template"
        description="Reference structure for onboarding new OmStack libraries into the common playground."
      />

      <TemplateNotice />

      <ExampleCard
        title="Register in Central Registry"
        description="Use a dynamic import so the new library is never bundled into the startup chunk."
      >
        <TemplateExample />
      </ExampleCard>
    </div>
  );
}
