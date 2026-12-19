import { describe, expect, it, vi } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  Select,
  computeVirtualRange,
  flattenGroupedOptions,
  createLruCache,
  type LoadOptionsParams,
} from "../../src/fields/select/Select";

describe("Native Virtualizer & LRU Cache", () => {
  it("computes fixed-height virtual range with overscan", () => {
    const items = flattenGroupedOptions(
      Array.from({ length: 1000 }, (_, i) => ({ label: `opt ${i}`, value: i })),
    );
    const range = computeVirtualRange({
      items,
      scrollTop: 360, // item 10
      viewportHeight: 180, // 5 visible items
      itemHeight: 36,
      overscan: 2,
    });
    expect(range.startIndex).toBe(8);
    expect(range.endIndex).toBe(17);
    expect(range.totalHeight).toBe(36000);
    expect(range.offsetTop).toBe(8 * 36);
  });

  it("evicts least-recently-used entries in LRU cache", () => {
    const cache = createLruCache<number>(2);
    cache.set("a", 1);
    cache.set("b", 2);
    expect(cache.get("a")).toBe(1); // refreshes a
    cache.set("c", 3); // evicts b
    expect(cache.has("b")).toBe(false);
    expect(cache.get("a")).toBe(1);
    expect(cache.get("c")).toBe(3);
  });
});

describe("Enterprise Select Engine", () => {
  it("supports static single, multi, grouped, disabled, and creatable options", async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Fruit"
        isMulti
        isSearchable
        isClearable
        allowCreate
        options={[
          { label: "Apple", value: "apple", group: "Common" },
          { label: "Banana", value: "banana", group: "Common", disabled: true },
          { label: "Mango", value: "mango", group: "Tropical" },
        ]}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByText("Common")).toBeInTheDocument();
    expect(screen.getByText("Tropical")).toBeInTheDocument();

    // Disabled option should not trigger onChange
    fireEvent.click(screen.getByText("Banana"));
    expect(onChange).not.toHaveBeenCalled();

    // Select Apple
    fireEvent.click(screen.getByText("Apple"));
    expect(onChange).toHaveBeenCalledWith(
      ["apple"],
      [expect.objectContaining({ value: "apple" })],
      expect.objectContaining({ action: "select-option" }),
    );

    // Create new option
    fireEvent.change(screen.getByLabelText("Search options"), { target: { value: "Kiwi" } });
    fireEvent.click(screen.getByText('Create "Kiwi"'));
    expect(onChange).toHaveBeenLastCalledWith(
      ["apple", "Kiwi"],
      expect.arrayContaining([expect.objectContaining({ value: "Kiwi" })]),
      expect.objectContaining({ action: "create-option" }),
    );
  });

  it("loads pages of 50 on open and infinite scroll, and cancels stale searches", async () => {
    const calls: LoadOptionsParams[] = [];
    const loadOptions = vi.fn(async (params: LoadOptionsParams) => {
      calls.push(params);
      await new Promise((r) => setTimeout(r, params.search === "slow" ? 40 : 5));
      const start = (params.page - 1) * params.pageSize + 1;
      const options = Array.from({ length: params.pageSize }, (_, i) => ({
        id: start + i,
        name: `${params.search ? params.search + "-" : ""}Item ${start + i}`,
      }));
      return {
        options,
        hasMore: params.page < 3,
        total: 150,
      };
    });

    render(
      <Select
        label="Materials"
        labelKey="name"
        valueKey="id"
        isSearchable
        searchDebounceMs={20}
        loadOptions={loadOptions}
      />,
    );

    // open dropdown -> loads page 1 with pageSize 50
    fireEvent.click(screen.getByRole("combobox"));
    await waitFor(() => expect(screen.getByText("Item 1")).toBeInTheDocument());
    expect(calls[0].page).toBe(1);
    expect(calls[0].pageSize).toBe(50);

    // Scroll to bottom -> loads page 2 (51-100)
    const listbox = screen.getByRole("listbox");
    Object.defineProperty(listbox, "scrollHeight", { value: 1800, configurable: true });
    Object.defineProperty(listbox, "clientHeight", { value: 260, configurable: true });
    Object.defineProperty(listbox, "scrollTop", { value: 1520, writable: true, configurable: true });
    fireEvent.scroll(listbox);

    await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(2));
    expect(calls[1].page).toBe(2);

    // Rapid search change cancels previous request
    const searchInput = screen.getByLabelText("Search options");
    fireEvent.change(searchInput, { target: { value: "slow" } });
    await act(async () => { await new Promise((r) => setTimeout(r, 25)); });
    fireEvent.change(searchInput, { target: { value: "fast" } });

    await waitFor(() => expect(screen.getByText("fast-Item 1")).toBeInTheDocument());
    expect(screen.queryByText("slow-Item 1")).toBeNull();
  });

  it("hydrates selected value by ID when absent from loaded page", async () => {
    const resolveValueById = vi.fn(async (ids: unknown[]) =>
      ids.map((id) => ({ id, name: `Hydrated #${id}` })),
    );

    render(
      <Select
        label="Vendor"
        labelKey="name"
        valueKey="id"
        value={999}
        resolveValueById={resolveValueById}
        loadOptions={async () => ({ options: [{ id: 1, name: "Vendor 1" }], hasMore: false })}
      />,
    );

    await waitFor(() => expect(screen.getByText("Hydrated #999")).toBeInTheDocument());
    expect(resolveValueById).toHaveBeenCalledWith([999], expect.any(AbortSignal));
  });
});

describe("Select Full Feature Set", () => {
  it("supports fixed options, hideSelectedOptions, autoFocus, and required", () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Tags"
        isMulti
        isClearable
        autoFocus
        required
        hideSelectedOptions
        defaultValue={["a", "b"]}
        options={[
          { label: "Alpha", value: "a", isFixed: true },
          { label: "Beta", value: "b" },
          { label: "Gamma", value: "c" },
        ]}
        onChange={onChange}
      />,
    );

    const combobox = screen.getByRole("combobox");
    expect(combobox).toHaveAttribute("aria-required", "true");
    expect(document.activeElement).toBe(combobox);

    // Fixed option should not have a remove button
    expect(screen.queryByLabelText("Remove Alpha")).toBeNull();
    expect(screen.getByLabelText("Remove Beta")).toBeInTheDocument();

    // Clear selection keeps fixed option
    fireEvent.click(screen.getByLabelText("Clear selection"));
    expect(onChange).toHaveBeenCalledWith(
      ["a"],
      [expect.objectContaining({ value: "a" })],
      expect.objectContaining({ action: "clear" }),
    );

    // hideSelectedOptions hides Alpha from menu
    fireEvent.click(combobox);
    const listbox = screen.getByRole("listbox");
    expect(listbox).not.toHaveTextContent("Alpha");
    expect(listbox).toHaveTextContent("Gamma");
  });

  it("supports accent-insensitive search, searchByValue, custom filterOption, and controlled inputValue", () => {
    const onInputChange = vi.fn();
    render(
      <Select
        isSearchable
        searchByValue
        inputValue="cafe"
        onInputChange={onInputChange}
        options={[
          { label: "Café", value: "coffee" },
          { label: "Tea", value: "tea" },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByText("Café")).toBeInTheDocument();
    expect(screen.queryByText("Tea")).toBeNull();

    fireEvent.change(screen.getByLabelText("Search options"), { target: { value: "coffee" } });
    expect(onInputChange).toHaveBeenCalledWith(
      "coffee",
      expect.objectContaining({ action: "input-change", prevInputValue: "cafe" }),
    );
  });

  it("supports callback-based loadOptions and defaultOptions", async () => {
    const loadOptions = vi.fn((_params: LoadOptionsParams, cb?: (res: { options: { label: string; value: string }[]; hasMore: boolean }) => void) => {
      cb?.({ options: [{ label: "Loaded CB", value: "cb" }], hasMore: false });
    });

    render(<Select defaultOptions loadOptions={loadOptions} />);

    await waitFor(() => expect(loadOptions).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByText("Loaded CB")).toBeInTheDocument();
  });

  it("supports isValidNewOption validation for creatable select", () => {
    render(
      <Select
        isSearchable
        isCreatable
        isValidNewOption={(val) => val.length >= 4}
        options={[{ label: "one", value: "1" }]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    const input = screen.getByLabelText("Search options");

    fireEvent.change(input, { target: { value: "ab" } });
    expect(screen.queryByText('Create "ab"')).toBeNull();

    fireEvent.change(input, { target: { value: "abcd" } });
    expect(screen.getByText('Create "abcd"')).toBeInTheDocument();
  });

  it("supports controlled menuIsOpen, portal, scroll events, and closeMenuOnScroll", () => {
    const onMenuOpen = vi.fn();
    const onMenuClose = vi.fn();
    const onMenuScrollToTop = vi.fn();
    const onMenuScrollToBottom = vi.fn();

    const portalRoot = document.createElement("div");
    document.body.appendChild(portalRoot);

    render(
      <Select
        menuPortalTarget={portalRoot}
        onMenuOpen={onMenuOpen}
        onMenuClose={onMenuClose}
        onMenuScrollToTop={onMenuScrollToTop}
        onMenuScrollToBottom={onMenuScrollToBottom}
        closeMenuOnScroll
        options={[
          { label: "Item A", value: "a" },
          { label: "Item B", value: "b" },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("combobox"));
    expect(onMenuOpen).toHaveBeenCalledTimes(1);
    const listbox = screen.getByRole("listbox");
    expect(portalRoot.contains(listbox)).toBe(true);

    Object.defineProperty(listbox, "scrollHeight", { value: 200, configurable: true });
    Object.defineProperty(listbox, "clientHeight", { value: 100, configurable: true });
    Object.defineProperty(listbox, "scrollTop", { value: 100, configurable: true });
    fireEvent.scroll(listbox);
    expect(onMenuScrollToBottom).toHaveBeenCalledTimes(1);

    Object.defineProperty(listbox, "scrollTop", { value: 0, configurable: true });
    fireEvent.scroll(listbox);
    expect(onMenuScrollToTop).toHaveBeenCalledTimes(1);

    // Page scroll closes menu
    fireEvent.scroll(window);
    expect(onMenuClose).toHaveBeenCalledTimes(1);
    document.body.removeChild(portalRoot);
  });

  it("supports keyboard navigation (PageDown, Tab, Delete) and custom onKeyDown", () => {
    const onChange = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <Select
        isClearable
        tabSelectsValue
        onKeyDown={onKeyDown}
        onChange={onChange}
        options={Array.from({ length: 10 }, (_, i) => ({ label: `opt ${i}`, value: i }))}
      />,
    );

    const combobox = screen.getByRole("combobox");
    fireEvent.keyDown(combobox, { key: "ArrowDown" });
    expect(onKeyDown).toHaveBeenCalled();

    fireEvent.keyDown(combobox, { key: "PageDown" });
    fireEvent.keyDown(combobox, { key: "Tab" });
    expect(onChange).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ value: 5 }),
      expect.objectContaining({ action: "select-option" }),
    );

    fireEvent.keyDown(combobox, { key: "Delete" });
    expect(onChange).toHaveBeenLastCalledWith(
      null,
      null,
      expect.objectContaining({ action: "clear" }),
    );
  });

  it("supports classNamePrefix, custom components, isRtl, isAnimated, HTML form integration, and ref focus/blur", () => {
    const selectRef = { current: null as { focus: () => void; blur: () => void } | null };
    const { container } = render(
      <form>
        <Select
          ref={selectRef}
          name="fruits"
          isMulti
          delimiter=","
          isRtl
          isAnimated
          classNamePrefix="custom-sel"
          defaultValue={["apple", "mango"]}
          components={{
            DropdownIndicator: () => <span data-testid="custom-arrow">v</span>,
          }}
          options={[
            { label: "Apple", value: "apple" },
            { label: "Mango", value: "mango" },
          ]}
        />
      </form>,
    );

    expect(screen.getByTestId("custom-arrow")).toBeInTheDocument();
    expect(container.querySelector(".custom-sel__control")).toBeInTheDocument();
    expect(container.querySelector('[dir="rtl"]')).toBeInTheDocument();

    const hiddenInput = container.querySelector('input[type="hidden"][name="fruits"]') as HTMLInputElement;
    expect(hiddenInput).toBeInTheDocument();
    expect(hiddenInput.value).toBe("apple,mango");

    selectRef.current?.focus();
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
    selectRef.current?.blur();
    expect(document.activeElement).not.toBe(screen.getByRole("combobox"));
  });
});

it("supersedes a pending request when the next search is cached", async () => {
  const requests: LoadOptionsParams[] = [];
  let finish!: () => void;
  const load = async (params: LoadOptionsParams) => {
    requests.push(params);
    if (params.search === "slow") await new Promise<void>(resolve => { finish = resolve; });
    return { options: [{ label: params.search || "Cached", value: 1 }], hasMore: false };
  };
  render(<Select isSearchable searchDebounceMs={0} loadOptions={load} />);
  fireEvent.click(screen.getByRole("combobox"));
  await screen.findByText("Cached");
  const search = screen.getByLabelText("Search options");
  fireEvent.change(search, {target:{value:"slow"}});
  await waitFor(() => expect(requests).toHaveLength(2));
  fireEvent.change(search, {target:{value:""}});
  await waitFor(() => expect(requests[1].signal.aborted).toBe(true));
  await act(async () => finish());
  expect(requests).toHaveLength(2);
  expect(screen.getByText("Cached")).toBeInTheDocument();
});
