"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SIGN_IN_DELAY_MS = 850;
const DEMO_ACCOUNT_NAME = "Demo account";

type SignInPhase = "accountSelection" | "signingIn" | "desktop";

export default function Home() {
  const [phase, setPhase] = useState<SignInPhase>("accountSelection");
  const [startPanelOpen, setStartPanelOpen] = useState(false);
  const signedInRef = useRef(false);
  const signInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);

  const handleSignIn = useCallback(() => {
    if (signedInRef.current) return;
    signedInRef.current = true;
    setPhase("signingIn");
    signInTimerRef.current = setTimeout(() => {
      signInTimerRef.current = null;
      setPhase("desktop");
    }, SIGN_IN_DELAY_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (signInTimerRef.current !== null) {
        clearTimeout(signInTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (phase === "desktop") {
      startButtonRef.current?.focus();
    }
  }, [phase]);

  return (
    <main className="home-root">
      <div className="status-region" role="status" aria-live="polite">
        {phase === "accountSelection" ? "" : "Welcome…"}
      </div>
      {phase !== "desktop" ? (
        <div className="sign-in-screen">
          <section className="account-selection" aria-label="Account selection">
            <h1 className="account-selection-title">Sign in</h1>
            <button
              type="button"
              className="demo-account-button"
              onClick={handleSignIn}
              disabled={phase === "signingIn"}
            >
              {DEMO_ACCOUNT_NAME}
            </button>
          </section>
        </div>
      ) : (
        <div className="demo-desktop desktop-reveal">
          <div className="desktop-wallpaper" aria-hidden="true" />
          {startPanelOpen && (
            <div id="start-panel" className="start-panel">
              <p className="start-panel-account">{DEMO_ACCOUNT_NAME}</p>
            </div>
          )}
          <nav className="demo-taskbar" aria-label="Taskbar">
            <button
              type="button"
              ref={startButtonRef}
              className="start-button taskbar-start"
              aria-expanded={startPanelOpen}
              aria-controls="start-panel"
              onClick={() => setStartPanelOpen((open) => !open)}
            >
              Start
            </button>
            <div
              className="taskbar-windows"
              role="group"
              aria-label="Open windows"
            />
            <span className="taskbar-account">{DEMO_ACCOUNT_NAME}</span>
            <div className="taskbar-tray">System tray</div>
          </nav>
        </div>
      )}
    </main>
  );
}
