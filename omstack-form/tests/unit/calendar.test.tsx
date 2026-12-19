import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  DatePicker,
  addMonthsSafe,
  formatTimeDisplay,
  isDateDisabled,
  isLeapYear,
  parseStrictDate,
} from "../../src/fields/calendar/DatePicker";

describe("Date & Time Engine utilities", () => {
  it("handles leap years, month boundaries, and rejects invalid dates", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2025)).toBe(false);

    const jan31 = new Date(2025, 0, 31);
    const feb = addMonthsSafe(jan31, 1);
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(28);

    expect(parseStrictDate("2025-02-30")).toBeNull();
    expect(parseStrictDate("2024-02-29")?.getDate()).toBe(29);
  });

  it("formats 12h and 24h times and enforces disabled weekends/min/max", () => {
    expect(formatTimeDisplay(0, 5, "12h")).toBe("12:05 AM");
    expect(formatTimeDisplay(15, 30, "12h")).toBe("03:30 PM");
    expect(formatTimeDisplay(15, 30, "24h")).toBe("15:30");

    const saturday = new Date(2026, 11, 19); // Saturday
    expect(isDateDisabled(saturday, { disableWeekends: true })).toBe(true);
    expect(
      isDateDisabled(new Date(2026, 0, 1), { minDate: "2026-06-01" }),
    ).toBe(true);
  });
});

describe("DatePicker component", () => {
  it("selects single date, range, multiple dates, and clears", () => {
    const onChange = vi.fn();
    render(
      <DatePicker
        label="Start Date"
        defaultValue="2026-12-01"
        clearable
        onChange={onChange}
      />,
    );

    const input = screen.getByLabelText("Start Date") as HTMLInputElement;
    expect(input.value).toBe("2026-12-01");

    // Keyboard entry
    fireEvent.change(input, { target: { value: "2026-12-15" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("2026-12-15");

    // Clear
    fireEvent.click(screen.getByLabelText("Clear date"));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("supports date range selection", () => {
    const onChange = vi.fn();
    render(
      <DatePicker
        label="Period"
        mode="range"
        defaultValue={{ start: "2026-12-05", end: null }}
        onChange={onChange}
      />,
    );

    fireEvent.focus(screen.getByLabelText("Period"));
    fireEvent.click(screen.getByText("10"));
    expect(onChange).toHaveBeenCalledWith({ start: "2026-12-05", end: "2026-12-10" });
  });
});

it("preserves four-digit years below 0100", () => {
  expect(parseStrictDate("0096-02-29")?.getFullYear()).toBe(96);
  expect(parseStrictDate("0099-02-29")).toBeNull();
  expect(parseStrictDate("0007", "yyyy")?.getFullYear()).toBe(7);
});
