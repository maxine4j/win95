"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";

export interface AppWindowProps {
  /** Window title shown in the titlebar and used to name the section. */
  title: string;
  /** Application content rendered inside the window frame. */
  children: ReactNode;
  /** Called when the user activates the Close control. */
  onClose: () => void;
}

export default function AppWindow({ title, children, onClose }: AppWindowProps) {
  const headingId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  return (
    <section className="app-window" aria-labelledby={headingId}>
      <div className="app-window-titlebar">
        <h2 className="app-window-title" id={headingId}>
          {title}
        </h2>
        <button
          type="button"
          ref={closeButtonRef}
          className="app-window-close"
          onClick={onClose}
        >
          Close {title}
        </button>
      </div>
      <div className="app-window-content">{children}</div>
    </section>
  );
}
