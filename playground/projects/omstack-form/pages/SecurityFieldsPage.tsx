import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { StyleScope } from "../components/StyleModeBar";
import { SecurityFieldsExample } from "../examples/SecurityFieldsExample";

export default function SecurityFieldsPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Security & Identity Fields"
        description="Built-in inputs for StrengthPassword, OTP, PIN, PAN, GSTIN, Aadhaar, and CountryPhone."
      />

      <StyleScope>
        <ExampleCard
          title="Security & KYC Inputs"
          description="Toggle Style Mode above to preview both default and external custom CSS."
        >
          <SecurityFieldsExample />
        </ExampleCard>
      </StyleScope>
    </div>
  );
}
