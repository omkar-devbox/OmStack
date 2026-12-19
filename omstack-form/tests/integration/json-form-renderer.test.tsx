import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { FormField, FormSection, FormActions } from "../../src/form/FormField";
import {
  JsonFormRenderer,
  mapJsonToFormFields,
  type JsonFormSchema,
} from "../../src/form/DynamicForm";
import { resolveIcon } from "../../src/utils/helpers";

describe("sutra-ui formField feature parity", () => {
  it("supports fieldSize, styleConfig, startIcon, endIcon, prefixClassName, suffixClassName", () => {
    const { container } = render(
      <FormField
        type="text"
        name="username"
        label="Username"
        fieldSize="lg"
        startIcon={<span data-testid="start-ic">@</span>}
        endIcon={<span data-testid="end-ic">OK</span>}
        prefixClassName="custom-prefix"
        suffixClassName="custom-suffix"
        styleConfig={{ bg: "#fafafa", label: "rgb(10, 20, 30)", radius: "10px" }}
      />,
    );

    const wrapper = container.querySelector(".sf-field--lg") as HTMLElement;
    expect(wrapper).toBeInTheDocument();
    expect(wrapper.style.getPropertyValue("--sf-bg")).toBe("#fafafa");
    expect(wrapper.style.getPropertyValue("--sf-radius")).toBe("10px");
    expect(screen.getByTestId("start-ic").parentElement).toHaveClass("custom-prefix");
    expect(screen.getByTestId("end-ic").parentElement).toHaveClass("custom-suffix");
  });

  it("supports type='select' and type='date' directly in FormField", async () => {
    const onSelectChange = vi.fn();
    render(
      <div>
        <FormField
          type="select"
          name="country"
          label="Country"
          isSearchable
          options={[
            { label: "India", value: "IN" },
            { label: "USA", value: "US" },
          ]}
          onChange={onSelectChange}
        />
        <FormField
          type="date"
          name="dob"
          label="Birth Date"
          dateFormat="dd-mm-yyyy"
          initialView="month"
        />
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByText("Country")).toBeInTheDocument();
      expect(screen.getByText("Birth Date")).toBeInTheDocument();
    });

    // Ensure searchable select does not render duplicate placeholder text
    expect(screen.queryAllByText("Select...")).toHaveLength(0);

    // Clicking the search input should auto-open the dropdown
    const searchInput = screen.getByLabelText("Search options");
    fireEvent.click(searchInput);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(screen.getByText("India")).toBeInTheDocument();
  });

  it("renders modern range selection band, hover preview, and quick presets in DatePicker range mode", async () => {
    const onRangeChange = vi.fn();
    const { container } = render(
      <FormField
        type="date"
        name="period"
        label="Period"
        mode="range"
        value={{ start: "2026-12-05", end: "2026-12-09" }}
        onChange={onRangeChange}
      />,
    );

    const input = await screen.findByLabelText("Period");
    fireEvent.click(input);

    expect(screen.getByText("Last 7d")).toBeInTheDocument();
    expect(screen.getByText("This month")).toBeInTheDocument();
    expect(container.querySelector(".sf-cal-day--range-start")).toHaveTextContent("5");
    expect(container.querySelector(".sf-cal-day--range-end")).toHaveTextContent("9");
    expect(container.querySelectorAll(".sf-cal-day--in-range")).toHaveLength(3);
  });

  it("auto-inserts dashes when typing numbers in DatePicker and supports isClearable", async () => {
    const onDateChange = vi.fn();
    render(
      <div>
        <FormField
          type="date"
          name="autoDate"
          label="Auto Date"
          dateFormat="dd-mm-yyyy"
          isClearable
          onChange={onDateChange}
        />
        <FormField
          type="text"
          name="clearText"
          label="Clearable Text"
          defaultValue="hello"
          isClearable
        />
      </div>,
    );

    const dateInput = (await screen.findByLabelText("Auto Date")) as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: "18" } });
    expect(dateInput.value).toBe("18-");

    fireEvent.change(dateInput, { target: { value: "18-12" } });
    expect(dateInput.value).toBe("18-12-");

    fireEvent.change(dateInput, { target: { value: "18-12-2026" } });
    expect(dateInput.value).toBe("18-12-2026");

    const clearBtn = screen.getByLabelText("Clear date");
    fireEvent.click(clearBtn);
    expect(dateInput.value).toBe("");

    expect(screen.getByLabelText("Clear input")).toBeInTheDocument();
  });

  it("validates dd and mm while typing, supports dd-mm / mm-yyyy / yyyy formats, and iconPosition='right'", async () => {
    const { container } = render(
      <div>
        <FormField
          type="date"
          name="rightIconDate"
          label="Right Icon Date"
          dateFormat="dd-mm"
          iconPosition="right"
        />
        <FormField
          type="date"
          name="monthYearDate"
          label="Month Year"
          dateFormat="mm-yyyy"
        />
        <FormField
          type="date"
          name="yearOnlyDate"
          label="Year only"
          dateFormat="yyyy"
        />
      </div>,
    );

    const dmInput = (await screen.findByLabelText("Right Icon Date")) as HTMLInputElement;
    expect(container.querySelector(".sf-affix--suffix")).toBeInTheDocument();

    // Day > 31 should be rejected
    fireEvent.change(dmInput, { target: { value: "32" } });
    expect(dmInput.value).toBe("");

    // Valid day 31
    fireEvent.change(dmInput, { target: { value: "31" } });
    expect(dmInput.value).toBe("31-");

    // Month > 12 should be rejected
    fireEvent.change(dmInput, { target: { value: "31-13" } });
    expect(dmInput.value).toBe("31-");

    // Month 02 with day 31 (Feb 31) should be rejected
    fireEvent.change(dmInput, { target: { value: "31-02" } });
    expect(dmInput.value).toBe("31-");

    // Valid month 12 -> 31-12
    fireEvent.change(dmInput, { target: { value: "31-12" } });
    expect(dmInput.value).toBe("31-12");

    // mm-yyyy validation (month > 12 rejected)
    const myInput = screen.getByLabelText("Month Year") as HTMLInputElement;
    fireEvent.change(myInput, { target: { value: "13" } });
    expect(myInput.value).toBe("");
    fireEvent.change(myInput, { target: { value: "122026" } });
    expect(myInput.value).toBe("12-2026");

    // yyyy format
    const yInput = screen.getByLabelText("Year only") as HTMLInputElement;
    fireEvent.change(yInput, { target: { value: "2026" } });
    expect(yInput.value).toBe("2026");

    // Auto-leading-zero for 1-9 (e.g. typing 5 in dd -> 05-, typing 8 in mm -> 05-08, or typing 1- -> 01-)
    fireEvent.change(dmInput, { target: { value: "" } });
    fireEvent.change(dmInput, { target: { value: "5" } });
    expect(dmInput.value).toBe("05-");
    fireEvent.change(dmInput, { target: { value: "05-8" } });
    expect(dmInput.value).toBe("05-08");

    fireEvent.change(dmInput, { target: { value: "" } });
    fireEvent.change(dmInput, { target: { value: "1-" } });
    expect(dmInput.value).toBe("01-");
  });

  it("renders simple TimeWheel for time and time-range modes with 12h AM/PM and Apply", async () => {
    const onTimeChange = vi.fn();
    render(
      <FormField
        type="date"
        name="meetingTime"
        label="Meeting Time"
        mode="time"
        timeFormat="12h"
        onChange={onTimeChange}
      />,
    );

    const timeInput = await screen.findByLabelText("Meeting Time");
    fireEvent.click(timeInput);

    expect(screen.getByLabelText("Hours")).toBeInTheDocument();
    expect(screen.getByLabelText("Minutes")).toBeInTheDocument();
    expect(screen.getByLabelText("Period")).toBeInTheDocument();

    fireEvent.click(within(screen.getByLabelText("Hours")).getByText("03"));
    fireEvent.click(within(screen.getByLabelText("Minutes")).getByText("30"));
    fireEvent.click(screen.getByText("PM"));
    expect(onTimeChange).toHaveBeenLastCalledWith("15:30");

    fireEvent.click(screen.getByText("Apply"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("supports manual typing in time/month/year modes and clearable in Textarea", async () => {
    const onTimeChange = vi.fn();
    const onMonthChange = vi.fn();
    const onTextChange = vi.fn();

    render(
      <div>
        <FormField
          type="date"
          name="manualTime"
          label="Manual Time"
          mode="time"
          onChange={onTimeChange}
        />
        <FormField
          type="date"
          name="manualMonth"
          label="Manual Month"
          mode="month"
          onChange={onMonthChange}
        />
        <FormField
          type="textarea"
          name="clearNotes"
          label="Clearable Notes"
          defaultValue="some notes"
          isClearable
          onChange={onTextChange}
        />
      </div>,
    );

    const timeInput = (await screen.findByLabelText("Manual Time")) as HTMLInputElement;
    expect(timeInput.readOnly).toBe(false);
    fireEvent.change(timeInput, { target: { value: "09" } });
    expect(timeInput.value).toBe("09:");
    fireEvent.change(timeInput, { target: { value: "09:30" } });
    expect(onTimeChange).toHaveBeenCalledWith("09:30");

    const monthInput = screen.getByLabelText("Manual Month") as HTMLInputElement;
    expect(monthInput.readOnly).toBe(false);
    fireEvent.change(monthInput, { target: { value: "5" } });
    expect(monthInput.value).toBe("05-");
    fireEvent.change(monthInput, { target: { value: "05-2026" } });
    expect(onMonthChange).toHaveBeenCalledWith("2026-05");

    const clearTextareaBtn = screen.getByLabelText("Clear textarea");
    fireEvent.click(clearTextareaBtn);
    expect(onTextChange).toHaveBeenCalledWith("", expect.anything());
  });

  it("supports FormSection icon/badge and FormActions sticky", () => {
    const { container } = render(
      <FormSection
        title="Profile"
        description="Update info"
        icon={<span data-testid="sec-icon">I</span>}
        badge={<span data-testid="sec-badge">New</span>}
      >
        <FormActions sticky align="between">
          <button type="submit">Save</button>
        </FormActions>
      </FormSection>,
    );

    expect(screen.getByTestId("sec-icon")).toBeInTheDocument();
    expect(screen.getByTestId("sec-badge")).toBeInTheDocument();
    expect(container.querySelector(".sf-actions--sticky")).toBeInTheDocument();
  });

  it("resolves string icons with zero dependencies", () => {
    expect(resolveIcon("mail")).toBeTruthy();
    expect(resolveIcon("lock")).toBeTruthy();
    expect(resolveIcon("user")).toBeTruthy();
    expect(resolveIcon(undefined)).toBeUndefined();
  });

  it("renders JsonFormRenderer from JSON string with legacy types, icons, RBAC, and controlled state", async () => {
    const schema: JsonFormSchema = JSON.stringify([
      {
        name: "email",
        type: "Email",
        label: "Email",
        prefixIcon: "mail",
        required: true,
      },
      {
        key: "bio",
        format: "Textarea",
        label: "Bio",
        rows: 4,
      },
      {
        name: "secret",
        type: "String (Text)",
        label: "Admin Secret",
        roles: ["admin"],
        roleAction: "hide",
      },
      {
        name: "role",
        type: "Select",
        label: "Role",
        options: [{ label: "Editor", value: "editor" }],
      },
    ]);

    const mapped = mapJsonToFormFields(schema);
    expect(mapped).toHaveLength(4);
    expect(mapped[0].type).toBe("email");
    expect(mapped[1].type).toBe("textarea");
    expect(mapped[2].type).toBe("text");
    expect(mapped[3].type).toBe("select");

    const ControlledWrapper = () => {
      const [values, setValues] = useState<Record<string, unknown>>({ email: "" });
      return (
        <JsonFormRenderer
          schema={schema}
          values={values}
          errors={{ email: "Invalid email" }}
          userRoles={["editor"]}
          onChange={(name, val) => setValues((prev) => ({ ...prev, [name]: val }))}
        />
      );
    };

    render(<ControlledWrapper />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Bio/i)).toBeInTheDocument();
      expect(screen.getByText("Role")).toBeInTheDocument();
    });

    // RBAC hid Admin Secret for editor role
    expect(screen.queryByLabelText(/Admin Secret/i)).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");

    const emailInput = screen.getByLabelText(/Email/i) as HTMLInputElement;
    fireEvent.change(emailInput, { target: { value: "alex@sutra.dev" } });
    expect(emailInput.value).toBe("alex@sutra.dev");
  });
});
