import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { StyleScope } from "../components/StyleModeBar";
import { StylingDemoExample } from "../examples/StylingDemoExample";

export default function StylingPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Default & External Styling"
        description="Switch live between OmStack Form's default CSS (omstack-form.css + theme.css), an external custom CSS file (custom-theme.css), --sf-* token overrides, and unstyled mode."
      />

      <StyleScope>
        <ExampleCard
          title="Live Style Comparison"
          description="Use the Style Mode bar above to swap the library's managed stylesheet via useDefaultCss."
        >
          <StylingDemoExample />
        </ExampleCard>
      </StyleScope>
    </div>
  );
}
