"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import AppWindow from "./app-window";

const SIGN_IN_DELAY_MS = 850;
const DEMO_ACCOUNT_NAME = "Demo account";

type SignInPhase = "accountSelection" | "signingIn" | "desktop";

interface DemoApp {
  id: string;
  title: string;
  content: ReactNode;
}

interface OpenWindow {
  instanceId: number;
  appId: string;
}

const DEMO_APPS: DemoApp[] = [
  {
    id: "about",
    title: "About",
    content: (
      <p>
        This is a demo desktop with a retro blue and teal theme. It shows how a
        simple windowed shell can launch small built-in apps.
      </p>
    ),
  },
  {
    id: "help",
    title: "Help",
    content: (
      <p>
        Open an app by choosing it in the Start menu. Each launch opens its own
        window. Close a window with its Close button; other windows stay open.
      </p>
    ),
  },
];

export default function Home() {
  const [phase, setPhase] = useState<SignInPhase>("accountSelection");
  const [startPanelOpen, setStartPanelOpen] = useState(false);
  const [openWindows, setOpenWindows] = useState<OpenWindow[]>([]);
  const signedInRef = useRef(false);
  const signInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const nextInstanceIdRef = useRef(0);
  const pendingStartFocusRef = useRef(false);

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

  useEffect(() => {
    if (pendingStartFocusRef.current) {
      pendingStartFocusRef.current = false;
      startButtonRef.current?.focus();
    }
  }, [openWindows]);

  const launchApp = useCallback((appId: string) => {
    nextInstanceIdRef.current += 1;
    const instanceId = nextInstanceIdRef.current;
    setOpenWindows((windows) => [...windows, { instanceId, appId }]);
    setStartPanelOpen(false);
  }, []);

  const closeWindow = useCallback((instanceId: number) => {
    pendingStartFocusRef.current = true;
    setOpenWindows((windows) => windows.filter((w) => w.instanceId !== instanceId));
  }, []);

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
          <div className="desktop-wallpaper">
            <div className="desktop-workspace">
              {openWindows.map((window) => {
                const app = DEMO_APPS.find((a) => a.id === window.appId);
                if (!app) return null;
                return (
                  <AppWindow
                    key={window.instanceId}
                    title={app.title}
                    onClose={() => closeWindow(window.instanceId)}
                  >
                    {app.content}
                  </AppWindow>
                );
              })}
            </div>
          </div>
          {startPanelOpen && (
            <div id="start-panel" className="start-panel">
              <p className="start-panel-account">{DEMO_ACCOUNT_NAME}</p>
              <div className="start-panel-apps" role="group" aria-label="Apps">
                {DEMO_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className="start-panel-app-button"
                    onClick={() => launchApp(app.id)}
                  >
                    {app.title}
                  </button>
                ))}
              </div>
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
