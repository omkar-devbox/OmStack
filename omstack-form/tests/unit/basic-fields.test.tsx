import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  TextInput,
  PasswordInput,
  NumberInput,
  Textarea,
  Checkbox,
  CheckboxGroup,
  RadioGroup,
  Switch,
  Slider,
  HiddenInput,
  FormField,
  FormLayout,
} from "../../src/form/FormField";

describe("Basic Form Components", () => {
  it("supports uncontrolled and controlled TextInput with clearable", () => {
    const onChange = vi.fn();
    render(
      <TextInput
        name="customer"
        label="Customer Name"
        defaultValue="ACME"
        clearable
        onChange={onChange}
      />,
    );
    const input = screen.getByLabelText("Customer Name") as HTMLInputElement;
    expect(input.value).toBe("ACME");

    fireEvent.click(screen.getByLabelText("Clear input"));
    expect(input.value).toBe("");
    expect(onChange).toHaveBeenCalledWith("", expect.anything());
  });

  it("toggles PasswordInput visibility", () => {
    render(<PasswordInput name="pwd" label="Password" defaultValue="secret" />);
    const input = screen.getByLabelText("Password") as HTMLInputElement;
    expect(input.type).toBe("password");
    fireEvent.click(screen.getByLabelText("Show password"));
    expect(input.type).toBe("text");
  });

  it("allows decimals and negative numbers in NumberInput", () => {
    const onChange = vi.fn();
    render(<NumberInput name="amount" label="Amount" onChange={onChange} />);
    const input = screen.getByLabelText("Amount") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "-12.5" } });
    expect(onChange).toHaveBeenCalledWith("-12.5", expect.anything());
  });

  it("renders Textarea with character count", () => {
    render(<Textarea name="notes" label="Notes" defaultValue="hello" maxLength={50} showCount />);
    expect(screen.getByText("5/50")).toBeInTheDocument();
  });

  it("handles Checkbox, CheckboxGroup, RadioGroup, Switch, Slider, HiddenInput", () => {
    const onGroupChange = vi.fn();
    const onRadioChange = vi.fn();
    const onSwitchChange = vi.fn();
    const onSliderChange = vi.fn();

    const { container } = render(
      <FormLayout columns={2}>
        <Checkbox name="agree" label="Agree" defaultChecked />
        <CheckboxGroup
          name="tags"
          label="Tags"
          options={[
            { label: "A", value: "a" },
            { label: "B", value: "b" },
          ]}
          onChange={onGroupChange}
        />
        <RadioGroup
          name="tier"
          label="Tier"
          options={[
            { label: "Free", value: "free" },
            { label: "Pro", value: "pro" },
          ]}
          onChange={onRadioChange}
        />
        <Switch name="active" label="Active" onChange={onSwitchChange} />
        <Slider name="volume" label="Volume" min={0} max={100} onChange={onSliderChange} />
        <HiddenInput name="record_id" value="42" />
      </FormLayout>,
    );

    fireEvent.click(screen.getByLabelText("A"));
    expect(onGroupChange).toHaveBeenCalledWith(["a"]);

    fireEvent.click(screen.getByLabelText("Pro"));
    expect(onRadioChange).toHaveBeenCalledWith("pro");

    fireEvent.click(screen.getByRole("switch"));
    expect(onSwitchChange).toHaveBeenCalledWith(true, expect.anything());

    fireEvent.change(screen.getByLabelText("Volume"), { target: { value: "75" } });
    expect(onSliderChange).toHaveBeenCalledWith(75, expect.anything());

    const hidden = container.querySelector('input[type="hidden"]') as HTMLInputElement;
    expect(hidden.value).toBe("42");
  });

  it("enforces RBAC readonly/disable/hide on FormField", () => {
    const { rerender } = render(
      <FormField type="text" name="secret" label="Secret" roles={["admin"]} userRoles={["guest"]} />,
    );
    expect(screen.queryByLabelText("Secret")).toBeNull();

    rerender(
      <FormField
        type="text"
        name="secret"
        label="Secret"
        roles={["admin"]}
        userRoles={["guest"]}
        roleAction="readonly"
      />,
    );
    expect(screen.getByLabelText("Secret")).toHaveAttribute("readonly");
  });

  it("supports unstyled mode and per-instance CSS tokens", () => {
    const { container } = render(
      <TextInput
        name="custom"
        label="Custom"
        unstyled
        tokens={{ borderRadius: "8px", primaryColor: "#263D61" }}
      />,
    );
    const wrapper = container.firstChild as HTMLElement;
    expect(wrapper.getAttribute("data-sf-unstyled")).toBe("true");
    expect(wrapper.style.getPropertyValue("--sf-radius")).toBe("8px");
    expect(wrapper.style.getPropertyValue("--sf-primary")).toBe("#263D61");
  });
});
