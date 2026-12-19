import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { StyleScope } from "../components/StyleModeBar";
import { SelectCalendarExample } from "../examples/SelectCalendarExample";

export default function SelectCalendarPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Select & Calendar"
        description="Accessible Select (single & multi) and DatePicker components."
      />

      <StyleScope>
        <ExampleCard
          title="Interactive Controls"
          description="Try searching, selecting multiple options, and picking dates."
        >
          <SelectCalendarExample />
        </ExampleCard>
      </StyleScope>
    </div>
  );
}
