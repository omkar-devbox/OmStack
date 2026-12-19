import { useState } from "react";
import { Select, TextInput, type FormThemeTokens } from "@omstack/form";
import externalThemeCss from "../styles/custom-theme.css?raw";
import { CodeBlock } from "@/components/CodeBlock";

const CUSTOM_TOKENS: FormThemeTokens = {
  primaryColor: "#7c3aed",
  primaryHoverColor: "#6d28d9",
  borderColor: "#c4b5fd",
  focusRingColor: "rgba(124, 58, 237, 0.24)",
  borderRadius: "10px",
  inputHeight: "42px",
};

export function StylingDemoExample() {
  const [name, setName] = useState("OmStack User");
  const [plan, setPlan] = useState<unknown>("pro");

  return (
    <div className="pg-stack">
      <div className="pg-split">
        <div className="pg-card">
          <div className="pg-card-header">
            <h3 className="pg-card-title">Token-Customized Instance</h3>
            <p className="pg-card-desc">Overrides --sf-* variables via the `tokens` prop.</p>
          </div>
          <div className="pg-card-body pg-stack">
            <TextInput
              name="tokenName"
              label="Display name"
              value={name}
              onChange={(value) => setName(value)}
              tokens={CUSTOM_TOKENS}
            />
            <Select
              name="tokenPlan"
              label="Plan"
              value={plan}
              onChange={(value) => setPlan(value)}
              tokens={CUSTOM_TOKENS}
              options={[
                { label: "Free", value: "free" },
                { label: "Pro", value: "pro" },
                { label: "Enterprise", value: "enterprise" },
              ]}
            />
          </div>
        </div>

        <div className="pg-card">
          <div className="pg-card-header">
            <h3 className="pg-card-title">Unstyled Mode</h3>
            <p className="pg-card-desc">Sets `unstyled={true}` for headless custom styling.</p>
          </div>
          <div className="pg-card-body pg-stack">
            <TextInput
              name="unstyledName"
              label="Unstyled text input"
              placeholder="Bring your own CSS classes"
              unstyled
            />
            <Select
              name="unstyledPlan"
              label="Unstyled select"
              unstyled
              options={[
                { label: "Option A", value: "a" },
                { label: "Option B", value: "b" },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="pg-stack">
        <strong style={{ fontSize: 13 }}>External Custom CSS (styles/custom-theme.css)</strong>
        <CodeBlock language="css" code={externalThemeCss.slice(0, 1200) + "\n/* ... */"} />
      </div>
    </div>
  );
}
