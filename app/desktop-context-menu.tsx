"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

/** Why a context menu was dismissed: Escape key or an outside click. */
export type DesktopContextMenuDismissReason = "escape" | "outside";

export interface DesktopContextMenuProps {
  /** Pointer position in viewport coordinates where the menu appears. */
  position: { x: number; y: number };
  /** Label of the single action button ("Refresh" or "Open"). */
  actionLabel: string;
  /** Invoked when the action button is activated. */
  onAction: () => void;
  /** Invoked when the user dismisses the menu with Escape or an outside click. */
  onDismiss: (reason: DesktopContextMenuDismissReason) => void;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/**
 * Shared context-menu popup (TASK-183). A fixed-position sibling of the
 * wallpaper and taskbar: it paints above the workspace and taskbar, is
 * clamped so its border box stays within the viewport at the pointer
 * position and after viewport resizes, and keeps the single action
 * reachable by keyboard. While mounted it captures Escape and outside
 * clicks without canceling them; all listeners are removed on unmount.
 */
export default function DesktopContextMenu({
  position,
  actionLabel,
  onAction,
  onDismiss,
}: DesktopContextMenuProps) {
  const popupRef = useRef<HTMLDivElement>(null);
  const actionButtonRef = useRef<HTMLButtonElement>(null);
  // Keep the latest dismiss callback reachable from the mounted listeners
  // without re-attaching them on every parent render.
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  // Clamp the popup's border box between the viewport edges: each coordinate
  // sits between zero and the viewport dimension minus the popup dimension.
  const clampToViewport = useCallback(() => {
    const popup = popupRef.current;
    if (!popup) return;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const popupRect = popup.getBoundingClientRect();
    const maxLeft = Math.max(0, viewportWidth - popupRect.width);
    const maxTop = Math.max(0, viewportHeight - popupRect.height);
    popup.style.left = `${clamp(position.x, 0, maxLeft)}px`;
    popup.style.top = `${clamp(position.y, 0, maxTop)}px`;
  }, [position]);

  useLayoutEffect(() => {
    clampToViewport();
    // Focus the action when a new menu opens so Escape and Enter/Space
    // work without further interaction.
    actionButtonRef.current?.focus();

    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      onDismissRef.current("escape");
    };
    // Capture-phase listener: an outside click dismisses the menu without
    // canceling the event, so the clicked control still receives it.
    const handleDocumentClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && popupRef.current?.contains(target)) return;
      onDismissRef.current("outside");
    };
    document.addEventListener("keydown", handleDocumentKeyDown);
    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("resize", clampToViewport);
    return () => {
      document.removeEventListener("keydown", handleDocumentKeyDown);
      document.removeEventListener("click", handleDocumentClick, true);
      window.removeEventListener("resize", clampToViewport);
    };
  }, [clampToViewport]);

  return (
    <div
      ref={popupRef}
      className="desktop-context-menu retro-frame"
      style={{ left: position.x, top: position.y }}
    >
      <button
        type="button"
        ref={actionButtonRef}
        className="retro-menu-item"
        onClick={onAction}
      >
        {actionLabel}
      </button>
    </div>
  );
}
