"use client";

// External imports
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

// Internal imports
import { FormFieldWrapper, RemoveValueButton } from "../FieldWrapper";
import { cn, styleConfigToCssVars, tokensToCssVars } from "../../utils/helpers";
import { useOutsideDismiss, usePopupPosition } from "../../utils/popupPosition";
import { useResolvedTheme } from "../../styles/themeManager";
import { CheckIcon, ChevronDownIcon, ClearIcon } from "../../utils/icons";
import { useSelect, computeVirtualRange } from "./selectEngine";
import { type SelectProps, type SelectRef } from "../../types";

// Component

/**
 * Accessible, virtualizable, single/multi Select component supporting local and
 * async option loading, creatable options, grouping, portals, and custom slot overrides.
 */
function SelectInner<T = Record<string, unknown>>(
  props: SelectProps<T>,
  ref: React.ForwardedRef<SelectRef>,
) {
  // Props
  const {
    id: externalId,
    inputId,
    name,
    label,
    hint,
    helperText,
    error,
    required,
    disabled = false,
    readOnly = false,
    fullWidth = true,
    fieldSize,
    layout,
    colSpan,
    className,
    wrapperClassName,
    classNamePrefix,
    classNames,
    styles,
    styleConfig,
    tokens,
    theme,
    themeConfig,
    unstyled = false,
    placeholder = "Select...",
    isMulti = false,
    isSearchable = false,
    autoFocus = false,
    tabIndex = 0,
    delimiter,
    createLabel,
    formatCreateLabel,
    createOptionPosition = "last",
    showPaginationControls = false,
    openMenuOnClick = true,
    openMenuOnFocus = false,
    closeMenuOnScroll = false,
    menuPlacement = "auto",
    menuPosition = "absolute",
    menuPortalTarget,
    menuShouldScrollIntoView = true,
    captureMenuScroll = true,
    maxMenuHeight,
    tabSelectsValue = true,
    escapeClearsValue = false,
    backspaceRemovesValue = true,
    pageJumpSize = 5,
    onKeyDown,
    onFocus,
    onBlur,
    onMenuScrollToTop,
    onMenuScrollToBottom,
    virtualize,
    itemHeight = 36,
    overscan = 5,
    menuHeight: rawMenuHeight = 260,
    renderOption,
    formatOptionLabel,
    formatGroupLabel,
    renderValue,
    loadingMessage = "Loading...",
    emptyMessage = "No options found",
    noOptionsMessage,
    errorMessage,
    components,
    isAnimated = false,
    isRtl = false,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    "aria-errormessage": ariaErrorMessage,
    ariaLiveMessages,
    screenReaderStatus,
  } = props;

  // Hooks
  const generatedId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const measuredHeightsRef = useRef<Map<number, number>>(new Map());
  const state = useSelect<T>(props);
  const focusControl = useCallback(() => {
    if (isSearchable && inputRef.current) {
      inputRef.current.focus();
    } else {
      controlRef.current?.focus();
    }
  }, [isSearchable]);
  const blurControl = useCallback(() => {
    if (isSearchable && inputRef.current) {
      inputRef.current.blur();
    } else {
      controlRef.current?.blur();
    }
  }, [isSearchable]);
  useImperativeHandle(
    ref,
    () => ({
      focus: focusControl,
      blur: blurControl,
    }),
    [focusControl, blurControl],
  );

  // State
  const [scrollTop, setScrollTop] = useState(0);

  // Derived values
  const { resolvedTheme, themeVars } = useResolvedTheme(theme, themeConfig);
  const menuHeight = maxMenuHeight ?? rawMenuHeight;
  const resolvedCreateLabel =
    formatCreateLabel ??
    createLabel ??
    ((query: string) => `Create "${query}"`);
  const id = externalId || `${name || "select"}-${generatedId}`;
  const listboxId = `${id}-listbox`;
  const effectiveInputId = inputId || `${id}-input`;

  // Compute intelligent UP/DOWN placement, maxHeight, & portal coordinates when open
  const popupPos = usePopupPosition({
    isOpen: state.isOpen && !disabled,
    anchorRef: controlRef,
    popupRef: menuRef,
    placement: menuPlacement,
    preferredHeight: menuHeight,
    minHeight: 120,
    offset: 4,
    viewportPadding: 8,
  });
  const resolvedPlacement = popupPos.placement;
  const isPortaledOrFixed = Boolean(menuPortalTarget || menuPosition === "fixed");
  const effectiveMaxMenuHeight =
    menuPlacement === "auto"
      ? Math.max(80, Math.min(menuHeight, popupPos.maxHeight))
      : menuHeight;
  // Auto-enable virtualization for lists over 30 items unless explicitly overridden.
  const useVirtual =
    virtualize !== undefined ? virtualize : state.flattenedItems.length > 30;
  const range = useVirtual
    ? computeVirtualRange({
        items: state.flattenedItems,
        scrollTop,
        viewportHeight: menuHeight,
        itemHeight,
        measuredHeights: measuredHeightsRef.current,
        overscan,
      })
    : {
        startIndex: 0,
        endIndex: state.flattenedItems.length - 1,
        totalHeight: 0,
        offsetTop: 0,
        itemOffsets: [],
        itemHeights: [],
      };
  const optionIndices = useMemo(
    () =>
      state.flattenedItems
        .map((item, index) => (item.kind === "option" ? index : -1))
        .filter((index) => index !== -1),
    [state.flattenedItems],
  );
  const enabledOptionIndices = useMemo(
    () =>
      optionIndices.filter((index) => {
        const item = state.flattenedItems[index];
        return item?.kind === "option" && !state.resolveDisabled(item.option);
      }),
    [optionIndices, state],
  );
  // Fall back to all option indices when every option is disabled so keyboard navigation still has targets.
  const navigableOptionIndices =
    enabledOptionIndices.length > 0 ? enabledOptionIndices : optionIndices;
  const scrollToItemIndex = useCallback(
    (flatIndex: number) => {
      if (!menuShouldScrollIntoView || !menuRef.current) return;
      const estimatedHeight = typeof itemHeight === "number" ? itemHeight : 36;
      const itemTop = flatIndex * estimatedHeight;
      const itemBottom = itemTop + estimatedHeight;
      const viewTop = menuRef.current.scrollTop;
      const viewBottom = viewTop + menuHeight;

      if (itemTop < viewTop) {
        menuRef.current.scrollTop = itemTop;
      } else if (itemBottom > viewBottom) {
        menuRef.current.scrollTop = itemBottom - menuHeight;
      }
    },
    [menuShouldScrollIntoView, itemHeight, menuHeight],
  );
  const handleMenuScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const scrollEl = event.currentTarget;
    setScrollTop(scrollEl.scrollTop);
    if (scrollEl.scrollTop <= 0) {
      onMenuScrollToTop?.(event);
    }
    const distanceFromBottom =
      scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight;
    if (distanceFromBottom <= 1) {
      onMenuScrollToBottom?.(event);
    }
    // Prefetch the next page slightly before the user hits the very bottom.
    if (state.hasMore && !state.isLoadingMore && distanceFromBottom <= 48) {
      state.loadNextPage();
    }
  };
  const handleMenuWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!captureMenuScroll || !menuRef.current) return;
    const scrollEl = menuRef.current;
    const atTopBoundary = scrollEl.scrollTop === 0 && event.deltaY < 0;
    const atBottomBoundary =
      scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight <= 0 &&
      event.deltaY > 0;
    if (atTopBoundary || atBottomBoundary) {
      event.stopPropagation();
    }
  };
  const moveHighlight = (delta: number) => {
    if (navigableOptionIndices.length === 0) return;
    const currentPosition = navigableOptionIndices.indexOf(
      state.highlightedIndex,
    );
    let nextPosition: number;
    if (currentPosition === -1) {
      nextPosition = delta > 0 ? 0 : navigableOptionIndices.length - 1;
    } else {
      nextPosition = Math.max(
        0,
        Math.min(navigableOptionIndices.length - 1, currentPosition + delta),
      );
    }
    const nextFlatIndex = navigableOptionIndices[nextPosition];
    state.setHighlightedIndex(nextFlatIndex);
    scrollToItemIndex(nextFlatIndex);
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || disabled || readOnly) return;

    if (!state.isOpen) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        state.setIsOpen(true);
        if (navigableOptionIndices.length > 0) {
          state.setHighlightedIndex(navigableOptionIndices[0]);
        }
        return;
      }
      if (event.key === "Delete" && state.isClearable && !state.searchTerm) {
        event.preventDefault();
        state.clearSelection();
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      state.setIsOpen(false);
      if (escapeClearsValue && state.isClearable) {
        state.clearSelection();
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveHighlight(1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveHighlight(-1);
      return;
    }

    if (event.key === "PageDown") {
      event.preventDefault();
      moveHighlight(pageJumpSize);
      return;
    }

    if (event.key === "PageUp") {
      event.preventDefault();
      moveHighlight(-pageJumpSize);
      return;
    }

    if (event.key === "Home") {
      if (navigableOptionIndices.length > 0) {
        event.preventDefault();
        state.setHighlightedIndex(navigableOptionIndices[0]);
        scrollToItemIndex(navigableOptionIndices[0]);
      }
      return;
    }

    if (event.key === "End") {
      if (navigableOptionIndices.length > 0) {
        event.preventDefault();
        const lastIndex =
          navigableOptionIndices[navigableOptionIndices.length - 1];
        state.setHighlightedIndex(lastIndex);
        scrollToItemIndex(lastIndex);
      }
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const item = state.flattenedItems[state.highlightedIndex];
      if (item && item.kind === "option") {
        state.selectOption(item.option);
      } else if (state.canCreate) {
        void state.handleCreate();
      }
      return;
    }

    if (event.key === "Tab") {
      if (tabSelectsValue) {
        const item = state.flattenedItems[state.highlightedIndex];
        if (
          item &&
          item.kind === "option" &&
          !state.resolveDisabled(item.option)
        ) {
          state.selectOption(item.option);
        }
      }
      state.setIsOpen(false);
      return;
    }

    if (
      event.key === "Backspace" &&
      backspaceRemovesValue &&
      isMulti &&
      !state.searchTerm &&
      state.selectedValues.length > 0
    ) {
      state.removeMultiValue(
        state.selectedValues[state.selectedValues.length - 1],
        "pop-value",
      );
      return;
    }

    if (event.key === "Delete" && state.isClearable && !state.searchTerm) {
      event.preventDefault();
      state.clearSelection();
    }
  };
  const hasSelection = state.selectedOptions.length > 0;
  const activeDescendant =
    state.isOpen &&
    state.flattenedItems[state.highlightedIndex]?.kind === "option"
      ? `${id}-opt-${state.highlightedIndex}`
      : undefined;
  const visibleSlice =
    range.endIndex >= range.startIndex
      ? state.flattenedItems.slice(range.startIndex, range.endIndex + 1)
      : [];
  // Slot className helper
  const slotClass = (
    slot: keyof NonNullable<SelectProps<T>["classNames"]>,
    base?: string,
    prefixSlot?: string,
    ...extra: (string | false | undefined)[]
  ) =>
    cn(
      !unstyled && base,
      classNamePrefix && `${classNamePrefix}__${prefixSlot ?? slot}`,
      classNames?.[slot],
      ...extra,
    );
  // Live region text for screen readers
  const liveAnnouncement = useMemo(() => {
    const parts: string[] = [];
    if (state.lastActionMeta) {
      let optionLabel = "";
      if (state.lastActionMeta.option) {
        optionLabel = String(state.resolveLabel(state.lastActionMeta.option));
      } else if (state.lastActionMeta.removedValue) {
        optionLabel = String(
          state.resolveLabel(state.lastActionMeta.removedValue),
        );
      }

      if (ariaLiveMessages?.onChange) {
        parts.push(
          ariaLiveMessages.onChange({
            action: state.lastActionMeta.action,
            label: optionLabel,
          }),
        );
      } else if (state.lastActionMeta.action === "clear") {
        parts.push("Selection cleared.");
      } else if (optionLabel) {
        parts.push(`${state.lastActionMeta.action}: ${optionLabel}.`);
      }
    }
    if (state.isOpen) {
      const resultCount = state.visibleOptions.length;
      const resultsMessage = screenReaderStatus
        ? screenReaderStatus({ count: resultCount })
        : `${resultCount} result${resultCount === 1 ? "" : "s"} available.`;
      if (ariaLiveMessages?.onFilter) {
        parts.push(
          ariaLiveMessages.onFilter({
            inputValue: state.searchTerm,
            resultsMessage,
          }),
        );
      } else {
        parts.push(resultsMessage);
      }
      const focusedItem = state.flattenedItems[state.highlightedIndex];
      if (focusedItem && focusedItem.kind === "option") {
        const focusedLabel = String(state.resolveLabel(focusedItem.option));
        if (ariaLiveMessages?.onFocus) {
          parts.push(
            ariaLiveMessages.onFocus({
              focused: focusedItem.option,
              label: focusedLabel,
              isSelected: state.isOptionSelectedFn(focusedItem.option),
              isDisabled: state.resolveDisabled(focusedItem.option),
              context: "menu",
            }),
          );
        } else {
          parts.push(`Option ${focusedLabel} focused.`);
        }
      }
    }
    return parts.join(" ");
  }, [state, ariaLiveMessages, screenReaderStatus]);

  // Derived values
  const resolvedLoadingMessage =
    typeof loadingMessage === "function"
      ? loadingMessage({ inputValue: state.searchTerm })
      : loadingMessage;
  let resolvedNoOptionsMessage: React.ReactNode;
  if (!noOptionsMessage) {
    resolvedNoOptionsMessage = emptyMessage;
  } else if (typeof noOptionsMessage === "function") {
    resolvedNoOptionsMessage = noOptionsMessage({
      inputValue: state.searchTerm,
    });
  } else {
    resolvedNoOptionsMessage = noOptionsMessage;
  }

  // Render helpers
  const renderCreateRow = () => {
    if (!state.canCreate) return null;
    return (
      <button
        type="button"
        className={cn(
          !unstyled && "sf-option",
          classNamePrefix && `${classNamePrefix}__option`,
        )}
        onClick={() => void state.handleCreate()}
      >
        {resolvedCreateLabel(state.searchTerm.trim())}
      </button>
    );
  };

  // Derived values
  const CustomControl = components?.Control;
  const CustomValueContainer = components?.ValueContainer;
  const CustomIndicatorsContainer = components?.IndicatorsContainer;
  const CustomDropdownIndicator = components?.DropdownIndicator;
  const CustomClearIndicator = components?.ClearIndicator;
  const CustomLoadingIndicator = components?.LoadingIndicator;
  const CustomIndicatorSeparator = components?.IndicatorSeparator;
  const CustomPlaceholder = components?.Placeholder;
  const CustomSingleValue = components?.SingleValue;
  const CustomMultiValue = components?.MultiValue;
  const CustomMultiValueLabel = components?.MultiValueLabel;
  const CustomMultiValueRemove = components?.MultiValueRemove;
  const CustomInput = components?.Input;
  const CustomMenu = components?.Menu;
  const CustomMenuList = components?.MenuList;
  const CustomOption = components?.Option;
  const CustomGroupHeading = components?.GroupHeading;
  const CustomNoOptionsMessage = components?.NoOptionsMessage;
  const CustomLoadingMessage = components?.LoadingMessage;
  const portalThemeVars = isPortaledOrFixed
    ? {
        ...styleConfigToCssVars(styleConfig),
        ...tokensToCssVars(tokens),
        ...themeVars,
      }
    : undefined;
  const menuStyle: React.CSSProperties = {
    ...portalThemeVars,
    maxHeight: effectiveMaxMenuHeight,
    ...styles?.menu,
    ...(isPortaledOrFixed
      ? {
          position: "fixed",
          left: popupPos.left,
          width: popupPos.width || "auto",
          zIndex: 9999,
          ...(resolvedPlacement === "top"
            ? { bottom: popupPos.bottom ?? 0, top: "auto" }
            : { top: popupPos.top ?? 0, bottom: "auto" }),
        }
      : resolvedPlacement === "top"
        ? { bottom: "calc(100% + 4px)", top: "auto" }
        : undefined),
  };
  const menuElement = state.isOpen && !disabled && (
    <div
      ref={menuRef}
      id={listboxId}
      role="listbox"
      dir={isRtl ? "rtl" : undefined}
      data-sf-theme={isPortaledOrFixed ? resolvedTheme : undefined}
      data-sf-placement={resolvedPlacement}
      aria-multiselectable={isMulti || undefined}
      onScroll={handleMenuScroll}
      onWheel={handleMenuWheel}
      className={slotClass(
        "menu",
        "sf-menu",
        "menu",
        isAnimated && !unstyled && "sf-menu--animated",
        !unstyled && resolvedPlacement === "top" && "sf-menu--top",
      )}
      style={menuStyle}
    >
      {state.isLoading ? (
        CustomLoadingMessage ? (
          <CustomLoadingMessage>{resolvedLoadingMessage}</CustomLoadingMessage>
        ) : (
          <div
            className={slotClass(
              "loadingMessage",
              undefined,
              "loading-message",
            )}
            style={{ padding: "10px 12px", ...styles?.loadingMessage }}
          >
            {resolvedLoadingMessage}
          </div>
        )
      ) : state.fetchError ? (
        <div style={{ padding: "10px 12px" }}>
          {errorMessage ? (
            errorMessage(state.fetchError, state.retry)
          ) : (
            <div>
              <span>Failed to load options. </span>
              <button className={unstyled ? undefined : "sf-menu-action"} type="button" onClick={state.retry}>
                Retry
              </button>
            </div>
          )}
        </div>
      ) : state.flattenedItems.length === 0 ? (
        <div
          className={slotClass(
            "noOptionsMessage",
            undefined,
            "no-options-message",
          )}
          style={{ padding: "10px 12px", ...styles?.noOptionsMessage }}
        >
          {state.canCreate ? (
            renderCreateRow()
          ) : CustomNoOptionsMessage ? (
            <CustomNoOptionsMessage>
              {resolvedNoOptionsMessage}
            </CustomNoOptionsMessage>
          ) : (
            resolvedNoOptionsMessage
          )}
        </div>
      ) : (
        <>
          {createOptionPosition === "first" && renderCreateRow()}
          {(() => {
            const listContent = (
              <div
                className={slotClass("menuList", undefined, "menu-list")}
                style={
                  useVirtual
                    ? {
                        height: range.totalHeight,
                        position: "relative",
                        ...styles?.menuList,
                      }
                    : styles?.menuList
                }
              >
                <div
                  style={
                    useVirtual
                      ? {
                          transform: `translateY(${range.offsetTop}px)`,
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                        }
                      : undefined
                  }
                >
                  {visibleSlice.map((item, sliceIdx) => {
                    const flatIdx = range.startIndex + sliceIdx;

                    if (item.kind === "group") {
                      const groupContent = formatGroupLabel
                        ? formatGroupLabel(item.group)
                        : item.group;
                      if (CustomGroupHeading) {
                        return (
                          <CustomGroupHeading key={item.key}>
                            {groupContent}
                          </CustomGroupHeading>
                        );
                      }
                      return (
                        <div
                          key={item.key}
                          role="presentation"
                          className={slotClass(
                            "groupHeading",
                            undefined,
                            "group-heading",
                          )}
                          style={{
                            padding: "6px 10px 2px",
                            fontSize: "0.75em",
                            fontWeight: 600,
                            opacity: 0.7,
                            ...styles?.groupHeading,
                          }}
                        >
                          {groupContent}
                        </div>
                      );
                    }

                    const isSelected = state.isOptionSelectedFn(item.option);
                    const isHighlighted = flatIdx === state.highlightedIndex;
                    const isOptDisabled = state.resolveDisabled(item.option);
                    const optionRenderFn = formatOptionLabel ?? renderOption;
                    const labelNode = optionRenderFn
                      ? optionRenderFn(item.option, {
                          isSelected,
                          isHighlighted,
                        })
                      : state.resolveLabel(item.option);

                    const innerProps: React.HTMLAttributes<HTMLDivElement> = {
                      id: `${id}-opt-${flatIdx}`,
                      role: "option",
                      "aria-selected": isSelected,
                      "aria-disabled": isOptDisabled || undefined,
                      "aria-setsize": state.visibleOptions.length,
                      "aria-posinset": item.optionIndex + 1,
                      onMouseEnter: () => state.setHighlightedIndex(flatIdx),
                      onClick: () => state.selectOption(item.option),
                      style: styles?.option,
                      className: slotClass(
                        "option",
                        "sf-option",
                        "option",
                        !unstyled && isHighlighted && "sf-option--highlighted",
                        !unstyled && isSelected && "sf-option--selected",
                        classNamePrefix &&
                          isSelected &&
                          `${classNamePrefix}__option--is-selected`,
                        classNamePrefix &&
                          isHighlighted &&
                          `${classNamePrefix}__option--is-focused`,
                        classNamePrefix &&
                          isOptDisabled &&
                          `${classNamePrefix}__option--is-disabled`,
                      ),
                    };

                    if (CustomOption) {
                      return (
                        <CustomOption
                          key={item.key}
                          data={item.option}
                          isSelected={isSelected}
                          isFocused={isHighlighted}
                          isDisabled={isOptDisabled}
                          label={labelNode}
                          innerProps={innerProps}
                        >
                          {labelNode}
                        </CustomOption>
                      );
                    }

                    return (
                      <div key={item.key} {...innerProps}>
                        <span>{labelNode}</span>
                        {isSelected && <CheckIcon />}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
            return CustomMenuList ? (
              <CustomMenuList>{listContent}</CustomMenuList>
            ) : (
              listContent
            );
          })()}
          {createOptionPosition === "last" && renderCreateRow()}
        </>
      )}

      {state.isLoadingMore && (
        <div
          style={{
            padding: "8px 12px",
            textAlign: "center",
            fontSize: "0.85em",
          }}
        >
          Loading more...
        </div>
      )}

      {showPaginationControls && state.isAsync && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 4,
            padding: "6px 8px",
            borderTop: "1px solid var(--sf-border, #e2e8f0)",
          }}
        >
          <button
            type="button"
            className={unstyled ? undefined : "sf-menu-action"}
            disabled={state.page <= 1 || state.isLoading}
            onClick={state.loadPrevPage}
          >
            Previous
          </button>
          <span style={{ fontSize: "0.8em" }}>Page {state.page}</span>
          <button
            type="button"
            className={unstyled ? undefined : "sf-menu-action"}
            disabled={!state.hasMore || state.isLoading}
            onClick={state.loadNextPage}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
  const wrappedMenu =
    CustomMenu && menuElement ? (
      <CustomMenu>{menuElement}</CustomMenu>
    ) : (
      menuElement
    );
  const renderedMenu =
    wrappedMenu && menuPortalTarget && typeof document !== "undefined"
      ? createPortal(wrappedMenu, menuPortalTarget)
      : wrappedMenu;
  const placeholderNode = CustomPlaceholder ? (
    <CustomPlaceholder>{placeholder}</CustomPlaceholder>
  ) : (
    <span
      className={slotClass(
        "placeholder",
        "sf-select-placeholder",
        "placeholder",
      )}
      style={{
        ...(unstyled ? { opacity: 0.6 } : undefined),
        ...styles?.placeholder,
      }}
    >
      {placeholder}
    </span>
  );
  const valueContainerContent = (
    <>
      {hasSelection && renderValue ? (
        renderValue(isMulti ? state.selectedOptions : state.selectedOptions[0])
      ) : isMulti && hasSelection ? (
        state.selectedOptions.map((opt, idx) => {
          const val = state.resolveValue(opt);
          const isFixed = state.resolveFixed(opt);
          const labelNode = state.resolveLabel(opt);

          if (CustomMultiValue) {
            return (
              <CustomMultiValue
                key={`${String(val)}-${idx}`}
                data={opt}
                isFixed={isFixed}
                onRemove={() => state.removeMultiValue(val)}
              >
                {labelNode}
              </CustomMultiValue>
            );
          }

          return (
            <span
              key={`${String(val)}-${idx}`}
              className={slotClass(
                "multiValue",
                "sf-tag",
                "multi-value",
                isAnimated && !unstyled && "sf-tag--animated",
              )}
              style={styles?.multiValue}
            >
              {CustomMultiValueLabel ? (
                <CustomMultiValueLabel data={opt}>
                  {labelNode}
                </CustomMultiValueLabel>
              ) : (
                <span
                  className={slotClass(
                    "multiValueLabel",
                    undefined,
                    "multi-value__label",
                  )}
                  style={styles?.multiValueLabel}
                >
                  {labelNode}
                </span>
              )}
              {!disabled &&
                !readOnly &&
                !isFixed &&
                (CustomMultiValueRemove ? (
                  <CustomMultiValueRemove
                    data={opt}
                    onClick={(e: React.MouseEvent) => {
                      e.stopPropagation();
                      state.removeMultiValue(val);
                    }}
                  />
                ) : (
                  <RemoveValueButton
                    label={labelNode}
                    className={slotClass(
                      "multiValueRemove",
                      "sf-icon-btn",
                      "multi-value__remove",
                    )}
                    style={styles?.multiValueRemove}
                    onClick={(e) => {
                      e.stopPropagation();
                      state.removeMultiValue(val);
                    }}
                  />
                ))}
            </span>
          );
        })
      ) : hasSelection && (!isSearchable || !state.isOpen) ? (
        CustomSingleValue ? (
          <CustomSingleValue data={state.selectedOptions[0]}>
            {state.resolveLabel(state.selectedOptions[0])}
          </CustomSingleValue>
        ) : (
          <span
            className={slotClass(
              "singleValue",
              "sf-select-value",
              "single-value",
            )}
            style={styles?.singleValue}
          >
            {state.resolveLabel(state.selectedOptions[0])}
          </span>
        )
      ) : !isSearchable ? (
        placeholderNode
      ) : null}

      {isSearchable &&
        (CustomInput ? (
          <CustomInput
            ref={inputRef}
            id={effectiveInputId}
            value={state.searchTerm}
            disabled={disabled}
            readOnly={readOnly}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
              state.setSearchTerm(e.target.value, "input-change");
              if (!state.isOpen) state.setIsOpen(true);
            }}
          />
        ) : (
          <input
            ref={inputRef}
            id={effectiveInputId}
            type="text"
            value={state.searchTerm}
            disabled={disabled}
            readOnly={readOnly}
            placeholder={
              hasSelection
                ? !isMulti && state.isOpen
                  ? String(state.resolveLabel(state.selectedOptions[0]))
                  : ""
                : typeof placeholder === "string"
                  ? placeholder
                  : ""
            }
            aria-label="Search options"
            className={slotClass("input", "sf-input", "input")}
            style={{
              ...(hasSelection && !state.isOpen
                ? {
                    flex: "0 0 0px",
                    width: 0,
                    minWidth: 0,
                    padding: 0,
                    border: 0,
                  }
                : { flex: "1 1 60px", padding: "2px 0" }),
              ...styles?.input,
            }}
            onChange={(e) => {
              state.setSearchTerm(e.target.value, "input-change");
              if (!state.isOpen) state.setIsOpen(true);
            }}
            onFocus={(e) => {
              onFocus?.(e);
              if (
                !disabled &&
                !readOnly &&
                !state.isOpen &&
                (openMenuOnFocus || isSearchable)
              ) {
                state.setIsOpen(true);
              }
            }}
            onBlur={(e) => {
              onBlur?.(e);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (!disabled && !readOnly && !state.isOpen && openMenuOnClick) {
                state.setIsOpen(true);
              }
            }}
          />
        ))}
    </>
  );
  const indicatorsContent = (
    <>
      {state.isLoading &&
        (CustomLoadingIndicator ? (
          <CustomLoadingIndicator />
        ) : (
          <span
            role="status"
            aria-label="Loading"
            className={slotClass(
              "loadingIndicator",
              "sf-select-loading",
              "loading-indicator",
            )}
            style={styles?.loadingIndicator}
          >
            ...
          </span>
        ))}

      {state.isClearable &&
        hasSelection &&
        !disabled &&
        !readOnly &&
        (CustomClearIndicator ? (
          <CustomClearIndicator
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              state.clearSelection();
            }}
          />
        ) : (
          <button
            type="button"
            aria-label="Clear selection"
            className={slotClass(
              "clearIndicator",
              "sf-icon-btn",
              "clear-indicator",
            )}
            style={styles?.clearIndicator}
            onClick={(e) => {
              e.stopPropagation();
              state.clearSelection();
            }}
          >
            <ClearIcon />
          </button>
        ))}

      {CustomIndicatorSeparator ? <CustomIndicatorSeparator /> : null}

      {CustomDropdownIndicator ? (
        <CustomDropdownIndicator isOpen={state.isOpen} />
      ) : (
        <span
          className={slotClass(
            "dropdownIndicator",
            "sf-affix sf-affix--suffix",
            "dropdown-indicator",
          )}
          aria-hidden="true"
          style={{
            transform: state.isOpen ? "rotate(180deg)" : undefined,
            transition: "transform 0.15s ease",
            ...styles?.dropdownIndicator,
          }}
        >
          <ChevronDownIcon />
        </span>
      )}
    </>
  );
  const controlInner = (
    <>
      {CustomValueContainer ? (
        <CustomValueContainer>{valueContainerContent}</CustomValueContainer>
      ) : (
        <div
          className={slotClass("valueContainer", undefined, "value-container")}
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 4,
            flex: 1,
            minWidth: 0,
            padding: "4px 0",
            ...styles?.valueContainer,
          }}
        >
          {valueContainerContent}
        </div>
      )}

      {CustomIndicatorsContainer ? (
        <CustomIndicatorsContainer>
          {indicatorsContent}
        </CustomIndicatorsContainer>
      ) : (
        <div
          className={slotClass("indicatorsContainer", undefined, "indicators")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            ...styles?.indicatorsContainer,
          }}
        >
          {indicatorsContent}
        </div>
      )}
    </>
  );
  const controlProps: React.HTMLAttributes<HTMLDivElement> = {
    id,
    role: "combobox",
    tabIndex: disabled ? -1 : tabIndex,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
    "aria-describedby": ariaDescribedBy,
    "aria-errormessage": ariaErrorMessage,
    "aria-expanded": state.isOpen,
    "aria-controls": listboxId,
    "aria-haspopup": "listbox",
    "aria-activedescendant": activeDescendant,
    "aria-disabled": disabled || undefined,
    "aria-required": required || undefined,
    "aria-invalid": error ? true : undefined,
    onFocus: (e) => {
      if (!isSearchable) {
        onFocus?.(e);
        if (!disabled && !readOnly && openMenuOnFocus && !state.isOpen) {
          state.setIsOpen(true);
        }
      }
    },
    onBlur: (e) => {
      if (!isSearchable) {
        onBlur?.(e);
      }
    },
    onClick: () => {
      if (disabled || readOnly || !openMenuOnClick) return;
      const nextOpen = !state.isOpen;
      state.setIsOpen(nextOpen);
      if (isSearchable && nextOpen) inputRef.current?.focus();
    },
    style: styles?.control,
    className: slotClass(
      "control",
      "sf-control sf-control-box",
      "control",
      !unstyled && error && "sf-control-box--error",
      !unstyled && disabled && "sf-control-box--disabled",
      !unstyled && readOnly && "sf-control-box--readonly",
      classNamePrefix &&
        state.isOpen &&
        `${classNamePrefix}__control--menu-is-open`,
      classNamePrefix && disabled && `${classNamePrefix}__control--is-disabled`,
    ),
  };

  // Effects
  // Auto focus on mount
  useEffect(() => {
    if (autoFocus && !disabled) {
      focusControl();
    }
  }, [autoFocus, disabled, focusControl]);
  // Reset scroll position when search changes
  useEffect(() => {
    setScrollTop(0);
    if (menuRef.current) {
      menuRef.current.scrollTop = 0;
    }
  }, [state.searchTerm]);
  useOutsideDismiss(state.isOpen, containerRef, () => state.setIsOpen(false), menuRef);
  // Close on page scroll (ignore scrolls originating inside the menu itself)
  useEffect(() => {
    if (!state.isOpen || !closeMenuOnScroll || typeof window === "undefined")
      return;
    const onScroll = (event: Event) => {
      const target = event.target;
      if (
        menuRef.current &&
        typeof Node !== "undefined" &&
        target instanceof Node &&
        (menuRef.current === target || menuRef.current.contains(target))
      ) {
        return;
      }
      const shouldClose =
        typeof closeMenuOnScroll === "function"
          ? closeMenuOnScroll(event)
          : closeMenuOnScroll;
      if (shouldClose) {
        state.setIsOpen(false);
      }
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [state, closeMenuOnScroll]);

  // Render
  return (
    <FormFieldWrapper
      id={id}
      label={label}
      hint={hint}
      error={error}
      helperText={helperText}
      required={required}
      disabled={disabled}
      fullWidth={fullWidth}
      fieldSize={fieldSize}
      colSpan={colSpan}
      layout={layout}
      wrapperClassName={wrapperClassName}
      classNames={classNames}
      styles={styles}
      styleConfig={styleConfig}
      tokens={tokens}
      theme={theme}
      themeConfig={themeConfig}
      unstyled={unstyled}
    >
      <div
        ref={containerRef}
        dir={isRtl ? "rtl" : undefined}
        className={cn(
          !unstyled && "sf-popover",
          classNamePrefix,
          isRtl && classNamePrefix && `${classNamePrefix}--rtl`,
          classNames?.container,
          className,
        )}
        style={styles?.container}
        onKeyDown={handleKeyDown}
      >
        {/* Screen reader live region */}
        <span
          aria-live="polite"
          aria-atomic="true"
          style={{
            position: "absolute",
            width: 1,
            height: 1,
            padding: 0,
            margin: -1,
            overflow: "hidden",
            clip: "rect(0, 0, 0, 0)",
            whiteSpace: "nowrap",
            border: 0,
          }}
        >
          {liveAnnouncement}
        </span>

        {CustomControl ? (
          <CustomControl innerRef={controlRef} innerProps={controlProps}>
            {controlInner}
          </CustomControl>
        ) : (
          <div ref={controlRef} {...controlProps}>
            {controlInner}
          </div>
        )}

        {renderedMenu}

        {/* HTML Form Integration */}
        {name &&
          (isMulti ? (
            delimiter !== undefined ? (
              <input
                type="hidden"
                name={name}
                value={state.selectedValues.map(String).join(delimiter)}
                disabled={disabled}
              />
            ) : state.selectedValues.length > 0 ? (
              state.selectedValues.map((val, idx) => (
                <input
                  key={`${String(val)}-${idx}`}
                  type="hidden"
                  name={name}
                  value={String(val)}
                  disabled={disabled}
                />
              ))
            ) : (
              <input type="hidden" name={name} value="" disabled={disabled} />
            )
          ) : (
            <input
              type="hidden"
              name={name}
              value={
                state.selectedValues[0] !== undefined
                  ? String(state.selectedValues[0])
                  : ""
              }
              disabled={disabled}
            />
          ))}
      </div>
    </FormFieldWrapper>
  );
}

const Select = /* @__PURE__ */ forwardRef(SelectInner) as <T = Record<string, unknown>>(
  props: SelectProps<T> & { ref?: React.ForwardedRef<SelectRef> },
) => React.ReactElement | null;

(Select as React.FC).displayName = "Select";

// Export
export { Select as CustomSelect };
export { useSelect } from "./selectEngine";
export {
  computeVirtualRange,
  flattenGroupedOptions,
  type VirtualRange,
} from "./selectEngine";
export { createLruCache, type LruCache } from "./selectEngine";
export type {
  PaginationMode,
  SelectActionType,
  ActionMeta,
  InputActionType,
  InputActionMeta,
  LoadOptionsParams,
  LoadOptionsResponse,
  FlattenedSelectItem,
  SelectSlotClassNames,
  SelectSlotStyles,
  SelectComponents,
  OptionComponentProps,
  AriaLiveMessages,
  SelectRef,
  SelectProps,
  SelectProps as CustomSelectProps,
} from "../../types";
export { Select };
