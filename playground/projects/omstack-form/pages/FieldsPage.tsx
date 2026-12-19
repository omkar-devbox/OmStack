import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";
import { StyleScope } from "../components/StyleModeBar";
import { AdvancedFieldsExample } from "../examples/AdvancedFieldsExample";
import { BasicFieldsExample } from "../examples/BasicFieldsExample";
import { ChoiceFieldsExample } from "../examples/ChoiceFieldsExample";

export default function FieldsPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="Form Fields"
        description="Standalone controlled field components exported from @omstack/form."
      />

      <StyleScope>
        <div className="pg-stack" style={{ gap: 20 }}>
          <ExampleCard
            title="Basic Fields"
            description="TextInput, EmailInput, PasswordInput, NumberInput, Textarea, Checkbox, and Switch."
          >
            <BasicFieldsExample />
          </ExampleCard>

          <ExampleCard
            title="Advanced Fields"
            description="CurrencyInput, PercentageInput, Slider, RatingInput, and TagInput."
          >
            <AdvancedFieldsExample />
          </ExampleCard>

          <ExampleCard
            title="Search, Mask, Choice & File"
            description="SearchInput, MaskedInput, DecimalInput, ColorPicker, RadioGroup, CheckboxGroup, and FileInput."
          >
            <ChoiceFieldsExample />
          </ExampleCard>
        </div>
      </StyleScope>
    </div>
  );
}
