import { buildHash } from "@/app/router";
import { CodeBlock } from "@/components/CodeBlock";
import { ExampleCard } from "@/components/ExampleCard";
import { PageHeader } from "@/components/PageHeader";

export default function OverviewPage() {
  return (
    <div className="pg-page">
      <PageHeader
        title="OmStack Form"
        badge="v0.1.0"
        description="Zero-dependency, high-performance, schema-driven React form engine imported live from ../omstack-form/src/index.ts with real default and external custom CSS support."
      />

      <ExampleCard
        title="Live Source Import"
        description="This playground imports directly from the library source and applies the managed default stylesheet (omstack-form.css + theme.css) or custom external CSS via useDefaultCss."
      >
        <CodeBlock
          language="tsx"
          code={`import { DynamicForm, TextInput, Select, DatePicker, useDefaultCss } from "@omstack/form";
import externalCss from "./styles/custom-theme.css?raw";

// Default library CSS:
useDefaultCss({ autoLoadDefault: true });

// External custom CSS override:
useDefaultCss({ id: "my-theme", customCss: externalCss });`}
        />
      </ExampleCard>

      <div className="pg-grid">
        <a href={buildHash("omstack-form", "styling")} className="pg-project-card">
          <h2>Default &amp; External Styling</h2>
          <p>Switch live between default CSS, external CSS, --sf-* tokens, and unstyled mode.</p>
        </a>
        <a href={buildHash("omstack-form", "fields")} className="pg-project-card">
          <h2>All Form Fields</h2>
          <p>Basic, advanced, search, masked, choice, color, and file input components.</p>
        </a>
        <a href={buildHash("omstack-form", "security")} className="pg-project-card">
          <h2>Security &amp; Identity</h2>
          <p>StrengthPassword, OTP, PIN, PAN, GSTIN, Aadhaar, and CountryPhone.</p>
        </a>
        <a href={buildHash("omstack-form", "select-calendar")} className="pg-project-card">
          <h2>Select &amp; Calendar</h2>
          <p>Searchable single/multi Select and DatePicker components.</p>
        </a>
        <a href={buildHash("omstack-form", "dynamic-form")} className="pg-project-card">
          <h2>Dynamic Form</h2>
          <p>Schema-driven form rendering with validation and submission output.</p>
        </a>
        <a href={buildHash("omstack-form", "builder-devtools")} className="pg-project-card">
          <h2>Builder &amp; DevTools</h2>
          <p>Visual FormBuilder paired with DynamicForm and FormDevTools.</p>
        </a>
      </div>
    </div>
  );
}
