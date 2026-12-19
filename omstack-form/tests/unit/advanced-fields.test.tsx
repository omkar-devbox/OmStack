import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  CurrencyInput,
  PercentageInput,
  DecimalInput,
  MaskedInput,
  OTPInput,
  RatingInput,
  ColorPicker,
  TagInput,
  FileInput,
  applyMask,
} from "../../src/form/FormField";

describe("Advanced Form Components", () => {
  it("formats CurrencyInput, PercentageInput, and DecimalInput", () => {
    const onCurrency = vi.fn();
    render(<CurrencyInput label="Price" defaultValue={1234.5} onChange={onCurrency} />);
    const priceInput = screen.getByLabelText("Price") as HTMLInputElement;
    expect(priceInput.value).toBe("$1,234.50");

    fireEvent.focus(priceInput);
    fireEvent.change(priceInput, { target: { value: "99.5" } });
    expect(onCurrency).toHaveBeenCalledWith(99.5);

    const onPct = vi.fn();
    render(<PercentageInput label="Tax" onChange={onPct} />);
    const taxInput = screen.getByLabelText("Tax") as HTMLInputElement;
    fireEvent.change(taxInput, { target: { value: "150" } });
    fireEvent.blur(taxInput);
    expect(onPct).toHaveBeenLastCalledWith(100); // clamped to max=100

    render(<DecimalInput label="Weight" defaultValue={3.14159} decimals={2} />);
    expect((screen.getByLabelText("Weight") as HTMLInputElement).value).toBe("3.14");
  });

  it("applies MaskedInput and OTPInput paste/navigation", () => {
    expect(applyMask("1234567890", "(999) 999-9999")).toBe("(123) 456-7890");

    const onMask = vi.fn();
    render(<MaskedInput label="Phone" mask="(999) 999-9999" onChange={onMask} />);
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "5551234567" } });
    expect(onMask).toHaveBeenCalledWith("(555) 123-4567");

    const onOtp = vi.fn();
    render(<OTPInput label="Code" length={4} onChange={onOtp} />);
    const d1 = screen.getByLabelText("Digit 1");
    fireEvent.paste(d1, { clipboardData: { getData: () => "4829" } });
    expect(onOtp).toHaveBeenCalledWith("4829");
  });

  it("handles RatingInput, ColorPicker, TagInput, and FileInput", () => {
    const onRate = vi.fn();
    render(<RatingInput label="Score" onChange={onRate} />);
    fireEvent.click(screen.getByLabelText("4 stars"));
    expect(onRate).toHaveBeenCalledWith(4);

    const onColor = vi.fn();
    render(<ColorPicker label="Brand" onChange={onColor} />);
    fireEvent.change(screen.getByLabelText("Color hex code"), { target: { value: "#ff0000" } });
    expect(onColor).toHaveBeenCalledWith("#ff0000");

    const onTags = vi.fn();
    render(<TagInput label="Keywords" onChange={onTags} />);
    const tagInput = screen.getByLabelText("Keywords");
    fireEvent.change(tagInput, { target: { value: "react" } });
    fireEvent.keyDown(tagInput, { key: "Enter" });
    expect(onTags).toHaveBeenCalledWith(["react"]);

    const onFile = vi.fn();
    render(<FileInput label="Attachment" maxSizeBytes={100} onChange={onFile} />);
    const fileInput = screen.getByLabelText("Attachment") as HTMLInputElement;
    const smallFile = new File(["ok"], "doc.txt", { type: "text/plain" });
    fireEvent.change(fileInput, { target: { files: [smallFile] } });
    expect(onFile).toHaveBeenCalledWith([smallFile]);
  });
});

it("supports rating selection and focus by keyboard", () => {
  const onChange = vi.fn();
  render(<RatingInput label="Score" onChange={onChange} />);
  fireEvent.keyDown(screen.getByRole("radio", { name: "1 star" }), { key: "ArrowRight" });
  expect(onChange).toHaveBeenCalledWith(2);
  expect(screen.getByRole("radio", {name:"2 stars"})).toHaveFocus();
});
