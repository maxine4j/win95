"use client";

import { useState } from "react";

/** Notepad's multiline plain-text editor. Each mounted instance owns its
 *  draft state, so drafts stay in memory until the window closes and are
 *  independent across instances. Native typing, selection, clipboard, and
 *  deletion behavior come from the browser's built-in <textarea>. */
export default function Notepad() {
  const [draft, setDraft] = useState("");

  return (
    <textarea
      className="notepad-editor retro-inset"
      aria-label="Notepad editor"
      rows={8}
      value={draft}
      onChange={(event) => setDraft(event.currentTarget.value)}
    />
  );
}
