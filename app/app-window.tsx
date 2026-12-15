"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

export interface AppWindowProps {
  /** Window title shown in the titlebar and used to name the section. */
  title: string;
  /** Application content rendered inside the window frame. */
  children: ReactNode;
  /** Whether this window is the currently active window. */
  isActive: boolean;
  /** Activation rank used as the frame's stacking z-index. */
  zIndex: number;
  /** Whether this instance is minimized; hidden from layout and a11y tree. */
  isMinimized: boolean;
  /** Whether this instance is displayed maximized in the workspace. */
  isMaximized: boolean;
  /** Called when the frame captures a click or focus; activates the window. */
  onActivate: () => void;
  /** Called when the user activates the Minimize control. */
  onMinimize: () => void;
  /** Called when the user toggles this window's maximized mode. */
  onToggleMaximize: () => void;
  /** Called when the user activates the Close control. */
  onClose: () => void;
  /** Token of a post-render request to focus the Close button, or null. */
  closeFocusToken: number | null;
}

export default function AppWindow({
  title,
  children,
  isActive,
  zIndex,
  isMinimized,
  isMaximized,
  onActivate,
  onMinimize,
  onToggleMaximize,
  onClose,
  closeFocusToken,
}: AppWindowProps) {
  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  // Height reserved by this window's flex slot while it is visibly
  // maximized, measured from the normal frame just before maximizing.
  const [reservedHeight, setReservedHeight] = useState<number | null>(null);

  useEffect(() => {
    if (closeFocusToken !== null) {
      closeButtonRef.current?.focus();
    }
  }, [closeFocusToken]);

  // Measure the normal frame before it becomes the absolutely positioned
  // maximized frame, so the slot keeps reserving its footprint; release the
  // reservation when returning to normal flow.
  const handleToggleMaximize = () => {
    if (!isMaximized && frameRef.current !== null) {
      setReservedHeight(frameRef.current.getBoundingClientRect().height);
    } else {
      setReservedHeight(null);
    }
    onToggleMaximize();
  };

  const slotClassName = [
    "app-window-slot",
    isMinimized ? "app-window-minimized" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const frameClassName = [
    "app-window retro-frame",
    isActive ? "app-window-active" : "app-window-inactive",
    isMaximized ? "app-window-maximized" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={slotClassName}
      style={reservedHeight !== null ? { height: reservedHeight } : undefined}
    >
      <section
        ref={frameRef}
        className={frameClassName}
        aria-labelledby={headingId}
        style={{ zIndex }}
        onClickCapture={onActivate}
        onFocusCapture={onActivate}
      >
        <div className="app-window-titlebar retro-titlebar">
          <h2 className="app-window-title" id={headingId}>
            {title}
          </h2>
          <div className="app-window-controls">
            <button
              type="button"
              className="retro-button"
              aria-label={`Minimize ${title}`}
              onClick={onMinimize}
            >
              <span className="window-control-icon window-control-minimize" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="retro-button"
              aria-label={`${isMaximized ? "Restore" : "Maximize"} ${title}`}
              onClick={handleToggleMaximize}
            >
              <span
                className={`window-control-icon ${isMaximized ? "window-control-restore" : "window-control-maximize"}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              ref={closeButtonRef}
              className="retro-button"
              aria-label={`Close ${title}`}
              onClick={onClose}
            >
              <span className="window-control-icon window-control-close" aria-hidden="true">×</span>
            </button>
          </div>
        </div>
        <div className="app-window-content">{children}</div>
      </section>
    </div>
  );
}
