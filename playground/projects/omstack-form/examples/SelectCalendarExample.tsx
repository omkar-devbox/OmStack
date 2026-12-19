import { useState } from "react";
import { DatePicker, Select } from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

const FRAMEWORK_OPTIONS = [
  { label: "React", value: "react" },
  { label: "TypeScript", value: "typescript" },
  { label: "Vite", value: "vite" },
  { label: "Vitest", value: "vitest" },
  { label: "Tailwind CSS", value: "tailwind" },
  { label: "Node.js", value: "node" },
];

export function SelectCalendarExample() {
  const [single, setSingle] = useState<unknown>("react");
  const [multi, setMulti] = useState<unknown>(["react", "typescript"]);
  const [date, setDate] = useState<unknown>("2026-12-19");

  return (
    <div className="pg-split">
      <div className="pg-stack">
        <Select
          name="singleFramework"
          label="Single searchable select"
          options={FRAMEWORK_OPTIONS}
          value={single}
          isSearchable
          onChange={(value) => setSingle(value)}
        />
        <Select
          name="multiFrameworks"
          label="Multi select"
          options={FRAMEWORK_OPTIONS}
          value={multi}
          isMulti
          isSearchable
          onChange={(value) => setMulti(value)}
        />
        <DatePicker
          name="launchDate"
          label="Launch date"
          value={date}
          onChange={(value) => setDate(value)}
          showTodayButton
          clearable
        />
      </div>

      <FormStatePreview values={{ single, multi, date }} />
    </div>
  );
}
