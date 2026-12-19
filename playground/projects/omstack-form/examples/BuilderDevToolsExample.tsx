import { useState } from "react";
import { DynamicForm, FormBuilder, type SchemaField } from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

const INITIAL_FIELDS: SchemaField[] = [
  { name: "title", type: "text", label: "Project title", required: true, colSpan: 2 },
  {
    name: "category",
    type: "select",
    label: "Category",
    options: [
      { label: "Library", value: "library" },
      { label: "App", value: "app" },
    ],
    colSpan: 2,
  },
  { name: "summary", type: "textarea", label: "Summary", colSpan: "full" },
];

export function BuilderDevToolsExample() {
  const [schema, setSchema] = useState<SchemaField[]>(INITIAL_FIELDS);
  const [submitted, setSubmitted] = useState<Record<string, unknown> | null>(null);

  return (
    <div className="pg-stack">
      <FormBuilder initialFields={INITIAL_FIELDS} onChange={setSchema} />

      <div className="pg-split">
        <DynamicForm
          schema={schema}
          submitLabel="Submit built form"
          onSubmit={(values) => setSubmitted(values)}
          devTools
        />
        <FormStatePreview
          title="Submitted payload"
          values={submitted ?? { fields: schema.map((f) => f.name) }}
        />
      </div>
    </div>
  );
}
