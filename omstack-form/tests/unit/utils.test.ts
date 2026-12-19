import { describe, expect, it } from "vitest";
import {
  getByPath,
  setByPath,
  deleteByPath,
  unflattenObject,
  checkFieldAccess,
} from "../../src/utils/helpers";

describe("Safe nested path utilities", () => {
  it("gets and sets nested object and array paths immutably", () => {
    const initial = { customer: { name: "ACME" }, items: [{ qty: 2 }] };
    expect(getByPath(initial, "customer.name")).toBe("ACME");
    expect(getByPath(initial, "items[0].qty")).toBe(2);
    expect(getByPath(initial, "missing.path", "fallback")).toBe("fallback");

    const updated = setByPath(initial, "items[0].qty", 5);
    expect(getByPath(updated, "items[0].qty")).toBe(5);
    expect(getByPath(initial, "items[0].qty")).toBe(2);
  });

  it("blocks prototype pollution segments", () => {
    const obj: Record<string, unknown> = {};
    expect(() => setByPath(obj, "__proto__.polluted", true)).toThrow(/Unsafe path/);
    expect(() => setByPath(obj, "constructor.prototype.x", 1)).toThrow(/Unsafe path/);
    expect(getByPath(obj, "__proto__")).toBeUndefined();
  });

  it("deletes nested keys and unflattens flat maps", () => {
    const flat = { "customer.name": "ABC", "order.qty": 10 };
    const nested = unflattenObject(flat);
    expect(nested).toEqual({ customer: { name: "ABC" }, order: { qty: 10 } });

    const deleted = deleteByPath(nested, "order.qty");
    expect(getByPath(deleted, "order.qty")).toBeUndefined();
  });
});

describe("RBAC checkFieldAccess (fail-closed)", () => {
  it("hides when roles do not match or context is missing", () => {
    expect(checkFieldAccess({ roles: ["admin"] })).toEqual({
      isAllowed: false,
      action: "hide",
    });
    expect(
      checkFieldAccess({ roles: ["admin"], userRoles: ["viewer"], roleAction: "readonly" }),
    ).toEqual({ isAllowed: false, action: "readonly" });
  });

  it("allows matching role or permission", () => {
    expect(
      checkFieldAccess({ roles: ["Admin"], userRoles: ["admin"] }),
    ).toEqual({ isAllowed: true, action: "allow" });

    expect(
      checkFieldAccess({
        permissionResource: "invoice",
        permissionAction: "write",
        hasPermission: (r, a) => r === "invoice" && a === "write",
      }),
    ).toEqual({ isAllowed: true, action: "allow" });
  });
});
