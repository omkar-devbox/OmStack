import { useState } from "react";
import { DynamicForm, type SchemaField } from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

const PROFILE_SCHEMA: SchemaField[] = [
  {
    name: "firstName",
    type: "text",
    label: "First name",
    placeholder: "Enter first name",
    validation: { required: "First name is required" },
    colSpan: 2,
  },
  {
    name: "lastName",
    type: "text",
    label: "Last name",
    placeholder: "Enter last name",
    validation: { required: "Last name is required" },
    colSpan: 2,
  },
  {
    name: "email",
    type: "email",
    label: "Email",
    placeholder: "you@example.com",
    validation: { required: "Email is required", email: "Enter a valid email" },
    colSpan: "full",
  },
  {
    name: "role",
    type: "select",
    label: "Role",
    options: [
      { label: "Frontend Engineer", value: "frontend" },
      { label: "Full-Stack Engineer", value: "fullstack" },
      { label: "Designer", value: "designer" },
    ],
    colSpan: 2,
  },
  {
    name: "startDate",
    type: "date",
    label: "Start date",
    colSpan: 2,
  },
  {
    name: "agree",
    type: "checkbox",
    label: "I confirm these details are accurate",
    colSpan: "full",
  },
];

export function DynamicFormExample() {
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);

  return (
    <div className="pg-split">
      <div>
        <DynamicForm
          schema={PROFILE_SCHEMA}
          defaultValues={{ role: "frontend", agree: false }}
          submitLabel="Submit profile"
          onSubmit={(values) => setSubmitted(values)}
        />
      </div>

      <FormStatePreview
        title="Submitted payload"
        values={submitted ?? { status: "Submit the form to inspect output" }}
      />
    </div>
  );
}
