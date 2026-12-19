import { useState } from "react";
import {
  Checkbox,
  EmailInput,
  NumberInput,
  PasswordInput,
  Switch,
  TextInput,
  Textarea,
} from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

export function BasicFieldsExample() {
  const [state, setState] = useState({
    fullName: "Omkar",
    email: "omkar@omstack.dev",
    password: "",
    age: 26,
    bio: "Building zero-dependency React libraries.",
    newsletter: true,
    active: true,
  });

  return (
    <div className="pg-split">
      <div className="pg-stack">
        <TextInput
          name="fullName"
          label="Full name"
          placeholder="Enter your name"
          value={state.fullName}
          onChange={(value) => setState((s) => ({ ...s, fullName: value }))}
          required
        />
        <EmailInput
          name="email"
          label="Email address"
          placeholder="name@example.com"
          value={state.email}
          onChange={(value) => setState((s) => ({ ...s, email: value }))}
        />
        <PasswordInput
          name="password"
          label="Password"
          placeholder="Choose a password"
          value={state.password}
          onChange={(value) => setState((s) => ({ ...s, password: value }))}
        />
        <NumberInput
          name="age"
          label="Age"
          min={0}
          max={120}
          value={state.age}
          onChange={(value) => setState((s) => ({ ...s, age: Number(value) || 0 }))}
        />
        <Textarea
          name="bio"
          label="Bio"
          rows={3}
          value={state.bio}
          onChange={(value) => setState((s) => ({ ...s, bio: value }))}
        />
        <div className="pg-row">
          <Checkbox
            name="newsletter"
            label="Subscribe to updates"
            checked={state.newsletter}
            onChange={(checked) => setState((s) => ({ ...s, newsletter: checked }))}
          />
          <Switch
            name="active"
            label="Active account"
            checked={state.active}
            onChange={(checked) => setState((s) => ({ ...s, active: checked }))}
          />
        </div>
      </div>

      <FormStatePreview values={state} />
    </div>
  );
}
