import { useState } from "react";
import {
  CurrencyInput,
  PercentageInput,
  RatingInput,
  Slider,
  TagInput,
} from "@omstack/form";
import { FormStatePreview } from "../components/FormStatePreview";

export function AdvancedFieldsExample() {
  const [state, setState] = useState({
    budget: 25000,
    discount: 15,
    volume: 60,
    rating: 4,
    tags: ["react", "typescript", "omstack"],
  });

  return (
    <div className="pg-split">
      <div className="pg-stack">
        <CurrencyInput
          name="budget"
          label="Budget"
          value={state.budget}
          onChange={(value) => setState((s) => ({ ...s, budget: Number(value) || 0 }))}
        />
        <PercentageInput
          name="discount"
          label="Discount (%)"
          value={state.discount}
          onChange={(value) => setState((s) => ({ ...s, discount: Number(value) || 0 }))}
        />
        <Slider
          name="volume"
          label={`Volume (${state.volume}%)`}
          min={0}
          max={100}
          value={state.volume}
          onChange={(value) => setState((s) => ({ ...s, volume: value }))}
        />
        <RatingInput
          name="rating"
          label="Experience rating"
          value={state.rating}
          onChange={(value) => setState((s) => ({ ...s, rating: value }))}
        />
        <TagInput
          name="tags"
          label="Tags"
          value={state.tags}
          onChange={(tags) => setState((s) => ({ ...s, tags }))}
          placeholder="Add tag and press Enter"
        />
      </div>

      <FormStatePreview values={state} />
    </div>
  );
}
