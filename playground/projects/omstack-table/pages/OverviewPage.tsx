import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { TableStatusBanner } from "../components/TableStatusBanner";
import { GettingStartedExample } from "../examples/GettingStartedExample";

export default function OverviewPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="OmStack Table"
        badge="Coming Soon"
        description="Isolated playground workspace for the upcoming omstack-table library."
      />

      <TableStatusBanner />

      <ExampleCard
        title="Expected Import Pattern"
        description="The @omstack/table alias is already configured in tsconfig.json and vite.config.ts."
      >
        <GettingStartedExample />
      </ExampleCard>
    </div>
  );
}
