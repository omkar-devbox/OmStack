import { describe, expect, it } from "vitest";
import {
  validateFieldSync,
  validateFieldValue,
  registerValidator,
} from "../../src/validation/validators";

describe("Native Validation Engine", () => {
  it("validates required, minLength, maxLength, min, max, email, url, pattern", () => {
    const ctx = { name: "f", values: {} };

    expect(validateFieldSync("", { required: true }, ctx)).toBe("This field is required");
    expect(validateFieldSync("ab", { minLength: 3 }, ctx)).toBe("Must be at least 3 characters");
    expect(validateFieldSync("abcd", { maxLength: { value: 3, message: "Too long" } }, ctx)).toBe("Too long");
    expect(validateFieldSync("abc", { min: 5 }, ctx)).toBe("Must be a valid number");
    expect(validateFieldSync(3, { min: 5 }, ctx)).toBe("Must be at least 5");
    expect(validateFieldSync(15, { max: 10 }, ctx)).toBe("Must be at most 10");
    expect(validateFieldSync("bad-email", { email: true }, ctx)).toBe("Please enter a valid email address");
    expect(validateFieldSync("user@example.com", { email: true }, ctx)).toBeUndefined();
    expect(validateFieldSync("ftp://bad", { url: true }, ctx)).toBe("Please enter a valid URL");
    expect(validateFieldSync("https://sutra.dev", { url: true }, ctx)).toBeUndefined();
    expect(validateFieldSync("abc", { pattern: /^[0-9]+$/ }, ctx)).toBe("Invalid format");
  });

  it("supports conditional when and validator registry", async () => {
    registerValidator("no-admin", (val) =>
      val === "admin" ? "Reserved username" : undefined,
    );

    const err1 = await validateFieldValue(
      "admin",
      { validatorId: "no-admin", when: (vals) => vals.check === true },
      { name: "username", values: { check: false } },
    );
    expect(err1).toBeUndefined();

    const err2 = await validateFieldValue(
      "admin",
      { validatorId: "no-admin", when: (vals) => vals.check === true },
      { name: "username", values: { check: true } },
    );
    expect(err2).toBe("Reserved username");
  });

  it("respects AbortSignal for obsolete async validations", async () => {
    const controller = new AbortController();
    const promise = validateFieldValue(
      "test",
      {
        validate: async (_val, { signal }) => {
          await new Promise((r) => setTimeout(r, 20));
          return signal?.aborted ? "Should be ignored" : "Async error";
        },
      },
      { name: "email", values: {}, signal: controller.signal },
    );
    controller.abort();
    expect(await promise).toBeUndefined();
  });
});

it("handles invalid and stateful patterns without mutating the caller regex", () => {
  const ctx = { name: "f", values: {} };
  const pattern = /abc/g;
  pattern.lastIndex = 2;
  expect(validateFieldSync("abc", { pattern }, ctx)).toBeUndefined();
  expect(pattern.lastIndex).toBe(2);
  expect(validateFieldSync("abc", { pattern: "[" }, ctx)).toBe("Invalid validation pattern");
});

it("supports optional boolean presence and grapheme length policies", () => {
  const ctx = { name: "f", values: {} };
  expect(validateFieldSync(false, { required: true }, ctx)).toBeTruthy();
  expect(validateFieldSync(false, { required: true, allowFalse: true }, ctx)).toBeUndefined();
  expect(validateFieldSync("e\u0301", { maxLength: 1, lengthUnit: "grapheme" }, ctx)).toBeUndefined();
});
