"use client";

import { useEffect, useId, useRef } from "react";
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
  /** Called when the frame captures a click or focus; activates the window. */
  onActivate: () => void;
  /** Called when the user activates the Minimize control. */
  onMinimize: () => void;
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
  onActivate,
  onMinimize,
  onClose,
  closeFocusToken,
}: AppWindowProps) {
  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (closeFocusToken !== null) {
      closeButtonRef.current?.focus();
    }
  }, [closeFocusToken]);

  const className = [
    "app-window",
    isActive ? "app-window-active" : "app-window-inactive",
    isMinimized ? "app-window-minimized" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section
      className={className}
      aria-labelledby={headingId}
      style={{ zIndex }}
      onClickCapture={onActivate}
      onFocusCapture={onActivate}
    >
      <div className="app-window-titlebar">
        <h2 className="app-window-title" id={headingId}>
          {title}
        </h2>
        <div className="app-window-controls">
          <button
            type="button"
            className="app-window-minimize"
            onClick={onMinimize}
          >
            Minimize {title}
          </button>
          <button
            type="button"
            ref={closeButtonRef}
            className="app-window-close"
            onClick={onClose}
          >
            Close {title}
          </button>
        </div>
      </div>
      <div className="app-window-content">{children}</div>
    </section>
  );
}
