"use client";

// External imports
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

// Types
export type PopupPlacement = "auto" | "bottom" | "top";
export type ResolvedPopupPlacement = "bottom" | "top";

export interface PopupPositionInput {
  /** Anchor element's bounding rectangle in viewport coordinates. */
  anchorRect: Pick<DOMRect, "top" | "bottom" | "left" | "right" | "width" | "height">;
  /** Desired placement strategy. Defaults to `"auto"`. */
  placement?: PopupPlacement;
  /** Desired/natural popup height in px (used to decide whether to flip). */
  preferredHeight?: number;
  /** Desired/natural popup width in px (used for horizontal clamping). */
  preferredWidth?: number;
  /** Minimum usable height in px when space is constrained. Defaults to `120`. */
  minHeight?: number;
  /** Gap between anchor and popup in px. Defaults to `4`. */
  offset?: number;
  /** Safety padding from viewport/container edges in px. Defaults to `8`. */
  viewportPadding?: number;
  /** Clipping boundary rect in viewport coordinates (e.g. visualViewport intersected with scroll ancestors). */
  boundaryRect?: Pick<DOMRect, "top" | "bottom" | "left" | "right">;
}

export interface PopupPositionResult {
  placement: ResolvedPopupPlacement;
  maxHeight: number;
  /** True only when the chosen side genuinely cannot fit `preferredHeight` without internal scrolling. */
  isConstrained: boolean;
  spaceAbove: number;
  spaceBelow: number;
  /** Fixed viewport coordinates for portal/fixed-mode popups. */
  top?: number;
  bottom?: number;
  left: number;
  /** Horizontal offset relative to anchor left for non-portal popups (prevents right/left clipping). */
  offsetX: number;
  width: number;
  boundaryWidth: number;
}

export interface UsePopupPositionOptions {
  isOpen: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  popupRef?: React.RefObject<HTMLElement | null>;
  placement?: PopupPlacement;
  preferredHeight?: number;
  preferredWidth?: number;
  minHeight?: number;
  offset?: number;
  viewportPadding?: number;
  enabled?: boolean;
}

// Helpers
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" && typeof document !== "undefined"
    ? useLayoutEffect
    : useEffect;

const SCROLL_OVERFLOW_RE = /(auto|scroll|overlay)/;
const CLIP_OVERFLOW_RE = /(auto|scroll|overlay|hidden|clip)/;

/**
 * Finds all scrollable ancestor elements of `element` so scroll listeners
 * recalculate popup position even inside nested scrollable containers.
 */
export function getScrollableAncestors(element: HTMLElement | null): HTMLElement[] {
  if (!element || typeof window === "undefined") return [];
  const ancestors: HTMLElement[] = [];
  let current: HTMLElement | null = element.parentElement;

  while (current && current !== document.body && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    const overflow = `${style.overflow}${style.overflowY}${style.overflowX}`;
    if (SCROLL_OVERFLOW_RE.test(overflow)) {
      ancestors.push(current);
    }
    current = current.parentElement;
  }

  return ancestors;
}

/**
 * Computes the effective clipping boundary rect for an anchor element by intersecting
 * the browser visual viewport with any clipping/scrollable ancestor containers.
 */
export function getClippingBoundary(
  anchorElement: HTMLElement | null,
): Pick<DOMRect, "top" | "bottom" | "left" | "right"> {
  if (typeof window === "undefined") {
    return { top: 0, bottom: 768, left: 0, right: 1024 };
  }

  const vv = window.visualViewport;
  const vpTop = vv ? vv.offsetTop : 0;
  const vpLeft = vv ? vv.offsetLeft : 0;
  const vpHeight = vv ? vv.height : window.innerHeight;
  const vpWidth = vv ? vv.width : window.innerWidth;

  let top = vpTop;
  let left = vpLeft;
  let bottom = vpTop + vpHeight;
  let right = vpLeft + vpWidth;

  if (!anchorElement) {
    return { top, bottom, left, right };
  }

  let current: HTMLElement | null = anchorElement.parentElement;
  while (current && current !== document.body && current !== document.documentElement) {
    const style = window.getComputedStyle(current);
    const overflowY = style.overflowY || style.overflow;
    const overflowX = style.overflowX || style.overflow;
    const clipsY = CLIP_OVERFLOW_RE.test(overflowY);
    const clipsX = CLIP_OVERFLOW_RE.test(overflowX);

    if (clipsY || clipsX) {
      const rect = current.getBoundingClientRect();
      // Ignore zero-sized containers in test environments (e.g., jsdom).
      if (rect.width > 0 || rect.height > 0) {
        if (clipsY) {
          top = Math.max(top, rect.top);
          bottom = Math.min(bottom, rect.bottom);
        }
        if (clipsX) {
          left = Math.max(left, rect.left);
          right = Math.min(right, rect.right);
        }
      }
    }
    current = current.parentElement;
  }

  return { top, bottom, left, right };
}

/**
 * Pure calculation for intelligent UP/DOWN popup positioning and viewport clamping.
 * Shared across Select, DatePicker/Calendar, and other popup-based components.
 */
export function computePopupPosition(input: PopupPositionInput): PopupPositionResult {
  const {
    anchorRect,
    placement = "auto",
    preferredHeight = 260,
    preferredWidth,
    minHeight = 120,
    offset = 4,
    viewportPadding = 8,
    boundaryRect,
  } = input;

  const fallbackBoundary =
    typeof window !== "undefined"
      ? {
          top: 0,
          left: 0,
          bottom: window.innerHeight,
          right: window.innerWidth,
        }
      : { top: 0, left: 0, bottom: 768, right: 1024 };

  const bounds = boundaryRect ?? fallbackBoundary;
  const rawSpaceBelow = bounds.bottom - anchorRect.bottom - offset - viewportPadding;
  const rawSpaceAbove = anchorRect.top - bounds.top - offset - viewportPadding;
  const spaceBelow = Math.max(0, rawSpaceBelow);
  const spaceAbove = Math.max(0, rawSpaceAbove);

  let resolvedPlacement: ResolvedPopupPlacement;
  if (placement === "top") {
    resolvedPlacement = "top";
  } else if (placement === "bottom") {
    resolvedPlacement = "bottom";
  } else {
    // Auto placement:
    // 1. Open below when sufficient space is available.
    // 2. Flip above when below is insufficient and above has more space.
    // 3. When both directions are constrained, pick whichever side has more space.
    if (spaceBelow >= preferredHeight) {
      resolvedPlacement = "bottom";
    } else if (spaceAbove > spaceBelow) {
      resolvedPlacement = "top";
    } else {
      resolvedPlacement = "bottom";
    }
  }

  const availableVertical = resolvedPlacement === "top" ? spaceAbove : spaceBelow;
  const isConstrained = availableVertical > 0 && availableVertical < preferredHeight;
  const viewportHeightCap = Math.max(
    minHeight,
    bounds.bottom - bounds.top - viewportPadding * 2,
  );
  const computedMaxHeight =
    availableVertical > 0
      ? Math.max(Math.min(minHeight, availableVertical), Math.min(preferredHeight, availableVertical))
      : Math.min(preferredHeight, viewportHeightCap);

  const boundaryWidth = Math.max(
    0,
    bounds.right - bounds.left - viewportPadding * 2,
  );
  const targetWidth = preferredWidth ?? anchorRect.width;
  const clampedWidth =
    boundaryWidth > 0 ? Math.min(targetWidth, boundaryWidth) : targetWidth;

  // Compute clamped horizontal position in viewport coordinates.
  const minLeft = bounds.left + viewportPadding;
  const maxLeft = Math.max(minLeft, bounds.right - viewportPadding - clampedWidth);
  const clampedLeft = Math.min(Math.max(anchorRect.left, minLeft), maxLeft);
  const offsetX = clampedLeft - anchorRect.left;

  const viewportHeight =
    typeof window !== "undefined" ? window.innerHeight : bounds.bottom;

  return {
    placement: resolvedPlacement,
    maxHeight: Math.round(computedMaxHeight),
    isConstrained,
    spaceAbove: Math.round(spaceAbove),
    spaceBelow: Math.round(spaceBelow),
    top: resolvedPlacement === "bottom" ? anchorRect.bottom + offset : undefined,
    bottom:
      resolvedPlacement === "top"
        ? viewportHeight - anchorRect.top + offset
        : undefined,
    left: clampedLeft,
    offsetX: Math.round(offsetX),
    width: anchorRect.width,
    boundaryWidth: Math.round(boundaryWidth),
  };
}

/**
 * React hook that keeps a popup's UP/DOWN placement, `maxHeight`, and horizontal
 * alignment synchronized with viewport and nested scroll container changes.
 */
export function usePopupPosition(options: UsePopupPositionOptions): PopupPositionResult {
  const {
    isOpen,
    anchorRef,
    popupRef,
    placement = "auto",
    preferredHeight = 260,
    preferredWidth,
    minHeight = 120,
    offset = 4,
    viewportPadding = 8,
    enabled = true,
  } = options;

  const [position, setPosition] = useState<PopupPositionResult>(() => ({
    placement: placement === "top" ? "top" : "bottom",
    maxHeight: preferredHeight,
    isConstrained: false,
    spaceAbove: preferredHeight,
    spaceBelow: preferredHeight,
    left: 0,
    offsetX: 0,
    width: preferredWidth ?? 0,
    boundaryWidth: 0,
  }));

  const recalculate = useCallback(() => {
    if (typeof window === "undefined" || !anchorRef.current) return;
    const anchorRect = anchorRef.current.getBoundingClientRect();
    const boundaryRect = getClippingBoundary(anchorRef.current);
    const measuredHeight =
      popupRef?.current && popupRef.current.scrollHeight > 0
        ? Math.min(popupRef.current.scrollHeight, preferredHeight)
        : preferredHeight;

    const next = computePopupPosition({
      anchorRect,
      placement,
      preferredHeight: measuredHeight,
      preferredWidth,
      minHeight,
      offset,
      viewportPadding,
      boundaryRect,
    });

    setPosition((prev) => {
      if (
        prev.placement === next.placement &&
        prev.maxHeight === next.maxHeight &&
        prev.isConstrained === next.isConstrained &&
        prev.top === next.top &&
        prev.bottom === next.bottom &&
        prev.left === next.left &&
        prev.offsetX === next.offsetX &&
        prev.width === next.width &&
        prev.boundaryWidth === next.boundaryWidth
      ) {
        return prev;
      }
      return next;
    });
  }, [
    anchorRef,
    popupRef,
    placement,
    preferredHeight,
    preferredWidth,
    minHeight,
    offset,
    viewportPadding,
  ]);

  useIsomorphicLayoutEffect(() => {
    if (!isOpen || !enabled) return;
    recalculate();
  }, [isOpen, enabled, recalculate]);

  useEffect(() => {
    if (!isOpen || !enabled || typeof window === "undefined") return;

    let rafId: number | null = null;
    const scheduleRecalculate = () => {
      if (rafId !== null) return;
      if (typeof window.requestAnimationFrame === "function") {
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          recalculate();
        });
      } else {
        recalculate();
      }
    };

    const scrollAncestors = getScrollableAncestors(anchorRef.current);
    for (const ancestor of scrollAncestors) {
      ancestor.addEventListener("scroll", scheduleRecalculate, { passive: true });
    }
    window.addEventListener("scroll", scheduleRecalculate, { passive: true });
    window.addEventListener("resize", scheduleRecalculate, { passive: true });

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener("resize", scheduleRecalculate);
      vv.addEventListener("scroll", scheduleRecalculate);
    }

    return () => {
      if (rafId !== null && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(rafId);
      }
      for (const ancestor of scrollAncestors) {
        ancestor.removeEventListener("scroll", scheduleRecalculate);
      }
      window.removeEventListener("scroll", scheduleRecalculate);
      window.removeEventListener("resize", scheduleRecalculate);
      if (vv) {
        vv.removeEventListener("resize", scheduleRecalculate);
        vv.removeEventListener("scroll", scheduleRecalculate);
      }
    };
  }, [isOpen, enabled, anchorRef, recalculate]);

  return position;
}

/** Observe only open popups. Treat the optional portal as part of the control. */
export function useOutsideDismiss(
  open: boolean,
  anchor: { current: HTMLElement | null },
  dismiss: () => void,
  portal?: { current: HTMLElement | null },
) {
  const latest = useRef(dismiss);
  useEffect(() => { latest.current = dismiss; }, [dismiss]);
  useEffect(() => {
    if (!open || !anchor.current) return;
    const owner = anchor.current.ownerDocument;
    const outside = (event: MouseEvent) => {
      const node = event.target as Node;
      if (!anchor.current?.contains(node) && !portal?.current?.contains(node)) latest.current();
    };
    owner.addEventListener("mousedown", outside);
    return () => owner.removeEventListener("mousedown", outside);
  }, [open, anchor, portal]);
}
