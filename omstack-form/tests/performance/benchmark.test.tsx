import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { DynamicForm, type SchemaField } from "../../src/form/DynamicForm";
import { Select } from "../../src/fields/select/Select";

function buildSchema(count: number): SchemaField[] {
  return Array.from({ length: count }, (_, i) => ({
    name: `field_${i}`,
    type: "text",
    required: i % 5 === 0,
  }));
}

describe("Performance Benchmarks", () => {
  for (const count of [10, 100, 500, 1000]) {
    it(`renders and updates ${count} form fields efficiently`, () => {
      const schema = buildSchema(count);
      const t0 = performance.now();
      const { container } = render(<DynamicForm schema={schema} onSubmit={() => {}} />);
      const renderMs = performance.now() - t0;

      const firstInput = container.querySelector('input[name="field_0"]') as HTMLInputElement;
      const t1 = performance.now();
      fireEvent.change(firstInput, { target: { value: "Benchmark" } });
      const updateMs = performance.now() - t1;

      const domNodes = container.querySelectorAll("*").length;
      console.log(
        `[BENCHMARK ${count} fields] render=${renderMs.toFixed(2)}ms update=${updateMs.toFixed(2)}ms domNodes=${domNodes}`,
      );

      expect(renderMs).toBeLessThan(5000);
      expect(updateMs).toBeLessThan(500);
    });
  }

  it("virtualizes 10,000 dropdown options with minimal DOM nodes", () => {
    const options = Array.from({ length: 10000 }, (_, i) => ({
      label: `option ${i + 1}`,
      value: i + 1,
    }));

    const t0 = performance.now();
    const { container } = render(<Select label="Large" options={options} menuHeight={260} itemHeight={36} overscan={5} />);
    fireEvent.click(screen.getByRole("combobox"));
    const openMs = performance.now() - t0;

    const renderedOptions = container.querySelectorAll('[role="option"]').length;
    console.log(
      `[BENCHMARK 10,000 options] open=${openMs.toFixed(2)}ms renderedOptionNodes=${renderedOptions}`,
    );

    expect(renderedOptions).toBeLessThan(30);
    expect(openMs).toBeLessThan(1000);
  });
});
