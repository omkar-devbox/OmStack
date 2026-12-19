import { useState } from "react";
import {
  CheckboxGroup,
  ColorPicker,
  DecimalInput,
  FileInput,
  MaskedInput,
  RadioGroup,
  SearchInput,
} from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

export function ChoiceFieldsExample() {
  const [state, setState] = useState<{
    search: string;
    mask: string;
    decimal: string | number;
    color: string;
    radio: string;
    checks: string[];
    fileName: string;
  }>({
    search: "",
    mask: "",
    decimal: 12.75,
    color: "#2563eb",
    radio: "monthly",
    checks: ["email"],
    fileName: "",
  });

  return (
    <div className="pg-split">
      <div className="pg-stack">
        <SearchInput
          name="search"
          label="Search input"
          placeholder="Search libraries..."
          value={state.search}
          onChange={(value: string) => setState((s) => ({ ...s, search: value }))}
        />
        <MaskedInput
          name="masked"
          label="Masked input (Date format)"
          mask="99/99/9999"
          placeholder="DD/MM/YYYY"
          value={state.mask}
          onChange={(value: string) => setState((s) => ({ ...s, mask: value }))}
        />
        <DecimalInput
          name="decimal"
          label="Decimal amount"
          value={Number(state.decimal) || 0}
          onChange={(value: number | null) => setState((s) => ({ ...s, decimal: value ?? 0 }))}
        />
        <ColorPicker
          name="accentColor"
          label="Accent color"
          value={state.color}
          onChange={(value: string) => setState((s) => ({ ...s, color: value }))}
        />
        <RadioGroup
          name="billing"
          label="Billing cycle"
          value={state.radio}
          onChange={(value) => setState((s) => ({ ...s, radio: String(value) }))}
          options={[
            { label: "Monthly", value: "monthly" },
            { label: "Yearly (Save 20%)", value: "yearly" },
          ]}
        />
        <CheckboxGroup
          name="channels"
          label="Notification channels"
          value={state.checks}
          onChange={(values) => setState((s) => ({ ...s, checks: values.map(String) }))}
          options={[
            { label: "Email", value: "email" },
            { label: "SMS", value: "sms" },
            { label: "Push", value: "push" },
          ]}
        />
        <FileInput
          name="attachment"
          label="Attachment"
          onChange={(file) =>
            setState((s) => ({
              ...s,
              fileName: file instanceof File ? file.name : "",
            }))
          }
        />
      </div>

      <FormStatePreview values={state} />
    </div>
  );
}
