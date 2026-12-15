"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import type {
  MouseEvent as ReactMouseEvent,
  ReactNode,
} from "react";
import AppWindow from "./app-window";
import DesktopContextMenu from "./desktop-context-menu";
import type { DesktopContextMenuDismissReason } from "./desktop-context-menu";
import InternetExplorer from "./internet-explorer";
import Notepad from "./notepad";

import DesktopWindow from "./desktop-window";
import TaskbarTray from "./taskbar-tray";

const SIGN_IN_DELAY_MS = 850;
const DEMO_ACCOUNT_NAME = "Demo account";

type SignInPhase = "accountSelection" | "signingIn" | "desktop";

interface DemoApp {
  id: string;
  title: string;
  /** Public path of the desktop shortcut icon; decorative only. */
  icon: string;
  content: ReactNode;
}

interface OpenWindow {
  instanceId: number;
  appId: string;
  /** Whether this instance is displayed maximized in the workspace. */
  isMaximized: boolean;
}

/** One state model for every open window: launch order, activation
 *  recency, and minimized status, all keyed by instanceId. */
interface DesktopWindowState {
  /** Launched instances in launch order; closed instances are removed. */
  instances: OpenWindow[];
  /** Activation recency by instanceId; the head is the most recently
   *  activated instance. Closed instances are removed here too. */
  activationOrder: number[];
  /** instanceIds of minimized windows; they stay mounted but hidden. */
  minimizedIds: number[];
}

/** One open context menu: the desktop variant targets blank space and the
 *  shortcut variant carries the right-clicked app ID. */
interface DesktopContextMenuState {
  variant: "desktop" | "shortcut";
  /** Pointer position in viewport coordinates where the popup appears. */
  position: { x: number; y: number };
  /** App ID of the right-clicked shortcut; null for the desktop variant. */
  appId: string | null;
}

/** Blank desktop surfaces that clear the shortcut selection and open the
 *  desktop context menu: the wallpaper, workspace, layout scroller, and
 *  empty window slots. Shortcut buttons, window frames, the demo window,
 *  and the Start panel are excluded. */
function isBlankDesktopSurface(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.classList.contains("desktop-wallpaper") ||
    target.classList.contains("desktop-workspace") ||
    target.classList.contains("desktop-workspace-layout") ||
    target.classList.contains("app-window-slot")
  );
}

/** A post-render keyboard focus request recorded when windows change. */
interface FocusRequest {
  /** "start" means the Start button; otherwise the target instanceId. */
  target: "start" | number;
  /** Monotonic token so repeated requests to one target still fire effects. */
  token: number;
}

const EMPTY_DESKTOP_STATE: DesktopWindowState = {
  instances: [],
  activationOrder: [],
  minimizedIds: [],
};

const DEMO_APPS: DemoApp[] = [
  {
    id: "notepad",
    title: "Notepad",
    icon: "/file.svg",
    content: <Notepad />,
  },
  {
    id: "internet-explorer",
    title: "Internet Explorer",
    icon: "/globe.svg",
    content: <InternetExplorer />,
  },
];

export default function Home() {
  const [phase, setPhase] = useState<SignInPhase>("accountSelection");
  const [startPanelOpen, setStartPanelOpen] = useState(false);
  const [selectedShortcutAppId, setSelectedShortcutAppId] = useState<
    string | null
  >(null);
  const [desktopState, setDesktopState] =
    useState<DesktopWindowState>(EMPTY_DESKTOP_STATE);
  const [contextMenu, setContextMenu] = useState<DesktopContextMenuState | null>(
    null
  );
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const signedInRef = useRef(false);
  const signInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startButtonRef = useRef<HTMLButtonElement>(null);
  const startPanelRef = useRef<HTMLDivElement>(null);
  /** Element to focus when a context menu closes via Escape or its action. */
  const contextMenuFocusTargetRef = useRef<HTMLElement | null>(null);
  const nextInstanceIdRef = useRef(0);
  const focusTokenRef = useRef(0);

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

  // While the Start panel is open, focus its first app button and dismiss it
  // on an outside click (without canceling the event or moving focus) or on
  // Escape (returning focus to Start). Listeners are removed on close/unmount.
  useEffect(() => {
    if (!startPanelOpen) return;
    startPanelRef.current
      ?.querySelector<HTMLButtonElement>(".start-panel-app-button")
      ?.focus();
    const handleDocumentClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (startPanelRef.current?.contains(target)) return;
      if (startButtonRef.current?.contains(target)) return;
      setStartPanelOpen(false);
    };
    const handleDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setStartPanelOpen(false);
      startButtonRef.current?.focus();
    };
    document.addEventListener("click", handleDocumentClick, true);
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [startPanelOpen]);

  // Record a keyboard focus request for a post-render handoff.
  const requestFocus = useCallback((target: FocusRequest["target"]) => {
    focusTokenRef.current += 1;
    setFocusRequest({ target, token: focusTokenRef.current });
  }, []);

  // When the last visible window closes or minimizes, Start takes focus.
  useEffect(() => {
    if (focusRequest !== null && focusRequest.target === "start") {
      startButtonRef.current?.focus();
    }
  }, [focusRequest]);

  // The active window is the most recently activated non-minimized instance.
  const minimizedIds = desktopState.minimizedIds;
  const visibleRecency = desktopState.activationOrder.filter(
    (instanceId) => !minimizedIds.includes(instanceId)
  );
  const activeInstanceId = visibleRecency.length > 0 ? visibleRecency[0] : null;
  // Activation rank becomes each visible frame's stacking z-index; the most
  // recently activated window paints above every other window.
  const stackingByInstance = new Map(
    visibleRecency.map((instanceId, index) => [
      instanceId,
      visibleRecency.length - index,
    ])
  );

  const launchApp = useCallback(
    (appId: string) => {
      nextInstanceIdRef.current += 1;
      const instanceId = nextInstanceIdRef.current;
      setDesktopState((state) => ({
        instances: [...state.instances, { instanceId, appId, isMaximized: false }],
        activationOrder: [instanceId, ...state.activationOrder],
        minimizedIds: state.minimizedIds,
      }));
      requestFocus(instanceId);
      setStartPanelOpen(false);
    },
    [requestFocus]
  );

  const activateWindow = useCallback((instanceId: number) => {
    setDesktopState((state) => {
      if (state.activationOrder[0] === instanceId) return state;
      if (!state.activationOrder.includes(instanceId)) return state;
      return {
        ...state,
        activationOrder: [
          instanceId,
          ...state.activationOrder.filter((id) => id !== instanceId),
        ],
      };
    });
  }, []);

  // Toggle an existing visible instance's maximized mode without touching
  // activation order, minimization, or focus.
  const toggleMaximizeWindow = useCallback((instanceId: number) => {
    setDesktopState((state) => ({
      ...state,
      instances: state.instances.map((window) =>
        window.instanceId === instanceId && !state.minimizedIds.includes(instanceId)
          ? { ...window, isMaximized: !window.isMaximized }
          : window
      ),
    }));
  }, []);

  const closeWindow = useCallback(
    (instanceId: number) => {
      setDesktopState((state) => ({
        instances: state.instances.filter((w) => w.instanceId !== instanceId),
        activationOrder: state.activationOrder.filter(
          (id) => id !== instanceId
        ),
        minimizedIds: state.minimizedIds.filter((id) => id !== instanceId),
      }));
      // Hand off focus only when the removed window was the active one.
      if (activeInstanceId === instanceId) {
        const remainingVisible = desktopState.activationOrder.filter(
          (id) => id !== instanceId && !desktopState.minimizedIds.includes(id)
        );
        requestFocus(remainingVisible.length > 0 ? remainingVisible[0] : "start");
      }
    },
    [activeInstanceId, desktopState, requestFocus]
  );

  const minimizeWindow = useCallback(
    (instanceId: number) => {
      if (minimizedIds.includes(instanceId)) return;
      setDesktopState((state) => ({
        ...state,
        minimizedIds: state.minimizedIds.includes(instanceId)
          ? state.minimizedIds
          : [...state.minimizedIds, instanceId],
      }));
      // Hand off focus only when the minimized window was the active one.
      if (instanceId === activeInstanceId) {
        const remainingVisible = desktopState.activationOrder.filter(
          (id) => id !== instanceId && !desktopState.minimizedIds.includes(id)
        );
        requestFocus(remainingVisible.length > 0 ? remainingVisible[0] : "start");
      }
    },
    [activeInstanceId, desktopState, minimizedIds, requestFocus]
  );

  // Selecting a taskbar button activates its instance: raises and focuses it
  // when visible, or restores it when minimized. Unknown instance IDs are
  // ignored so stale selections cannot create state entries.
  const selectTaskbarWindow = useCallback(
    (instanceId: number) => {
      setDesktopState((state) => {
        if (!state.instances.some((w) => w.instanceId === instanceId)) {
          return state;
        }
        return {
          ...state,
          minimizedIds: state.minimizedIds.filter((id) => id !== instanceId),
          activationOrder: [
            instanceId,
            ...state.activationOrder.filter((id) => id !== instanceId),
          ],
        };
      });
      requestFocus(instanceId);
    },
    [requestFocus]
  );

  // A pointer click only selects the shortcut. A zero-detail click — native
  // keyboard or assistive activation — also launches, so Enter or Space
  // opens the app once through the same shared launch path.
  const handleShortcutClick = useCallback(
    (appId: string, clickDetail: number) => {
      setSelectedShortcutAppId(appId);
      if (clickDetail === 0) {
        launchApp(appId);
      }
    },
    [launchApp]
  );

  // Blank desktop surfaces clear the shortcut selection: the wallpaper,
  // workspace, layout scroller, and empty window slots. Shortcut buttons,
  // window frames, the demo window, and the Start panel keep it.
  const handleDesktopSurfaceClick = useCallback((event: ReactMouseEvent) => {
    if (!isBlankDesktopSurface(event.target)) return;
    setSelectedShortcutAppId(null);
  }, []);

  // A supported right-click replaces any open menu and closes the Start panel
  // so only one popup handles Escape. The focus target for a later Escape or
  // the menu action is recorded now: the invoking shortcut, or the control
  // that held focus before the menu opened, for blank desktop space.
  const openContextMenu = useCallback(
    (
      state: DesktopContextMenuState,
      focusTarget: HTMLElement | null
    ) => {
      contextMenuFocusTargetRef.current = focusTarget;
      setStartPanelOpen(false);
      setContextMenu(state);
    },
    []
  );

  // Escape hands focus back to the invoking shortcut or the previously focused
  // desktop control, falling back to Start when that control is gone or
  // belonged to the closed Start panel.
  const restoreContextMenuFocus = useCallback(() => {
    const target = contextMenuFocusTargetRef.current;
    contextMenuFocusTargetRef.current = null;
    if (
      target !== null &&
      target.isConnected &&
      !startPanelRef.current?.contains(target)
    ) {
      target.focus();
      return;
    }
    startButtonRef.current?.focus();
  }, []);

  // An outside click is not canceled, so the clicked control still receives it
  // and keeps focus; the recorded focus target is simply dropped.
  const handleContextMenuDismiss = useCallback(
    (reason: DesktopContextMenuDismissReason) => {
      if (reason === "escape") {
        restoreContextMenuFocus();
      } else {
        contextMenuFocusTargetRef.current = null;
      }
      setContextMenu(null);
    },
    [restoreContextMenuFocus]
  );

  // Refresh clears the shortcut selection and restores focus; Open leaves focus
  // to the window the existing launch path focuses.
  const handleContextMenuAction = useCallback(() => {
    if (contextMenu === null) return;
    const { variant, appId } = contextMenu;
    setContextMenu(null);
    if (variant === "desktop") {
      setSelectedShortcutAppId(null);
      restoreContextMenuFocus();
      return;
    }
    contextMenuFocusTargetRef.current = null;
    if (appId !== null) launchApp(appId);
  }, [contextMenu, launchApp, restoreContextMenuFocus]);

  const handleDesktopSurfaceContextMenu = useCallback(
    (event: ReactMouseEvent) => {
      if (!isBlankDesktopSurface(event.target)) return;
      event.preventDefault();
      const active = document.activeElement;
      openContextMenu(
        {
          variant: "desktop",
          position: { x: event.clientX, y: event.clientY },
          appId: null,
        },
        active instanceof HTMLElement && active !== document.body ? active : null
      );
    },
    [openContextMenu]
  );

  const handleShortcutContextMenu = useCallback(
    (appId: string, event: ReactMouseEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.stopPropagation();
      openContextMenu(
        {
          variant: "shortcut",
          position: { x: event.clientX, y: event.clientY },
          appId,
        },
        event.currentTarget
      );
    },
    [openContextMenu]
  );

  return (
    <main>
      {phase !== "desktop" ? (
        <div className="sign-in-screen">
          <section className="account-selection retro-frame" aria-label="Account selection">
            <h1 className="retro-titlebar">Sign in</h1>
            <div className="account-selection-body">
              <button
                type="button"
                className="demo-account-button retro-button"
                onClick={handleSignIn}
                disabled={phase === "signingIn"}
              >
                {DEMO_ACCOUNT_NAME}
              </button>
              <div className="status-region" role="status">
                {phase === "signingIn" ? "Welcome…" : ""}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="demo-desktop desktop-reveal">
          <div
            className="desktop-wallpaper"
            onClick={handleDesktopSurfaceClick}
            onContextMenu={handleDesktopSurfaceContextMenu}
          >
            <div className="desktop-workspace">
              <div className="desktop-workspace-layout">
                {desktopState.instances.map((instance) => {
                  const app = DEMO_APPS.find((a) => a.id === instance.appId);
                  if (!app) return null;
                  const isMinimized = minimizedIds.includes(instance.instanceId);
                  return (
                    <AppWindow
                      key={instance.instanceId}
                      title={app.title}
                      isActive={instance.instanceId === activeInstanceId}
                      zIndex={stackingByInstance.get(instance.instanceId) ?? 0}
                      isMinimized={isMinimized}
                      onActivate={() => activateWindow(instance.instanceId)}
                      onMinimize={() => minimizeWindow(instance.instanceId)}
                      isMaximized={instance.isMaximized}
                      onToggleMaximize={() =>
                        toggleMaximizeWindow(instance.instanceId)
                      }
                      onClose={() => closeWindow(instance.instanceId)}
                      closeFocusToken={
                        focusRequest !== null &&
                        focusRequest.target === instance.instanceId
                          ? focusRequest.token
                          : null
                      }
                    >
                      {app.content}
                    </AppWindow>
                  );
                })}
              </div>
              <div
                className="desktop-shortcuts"
                role="group"
                aria-label="Desktop shortcuts"
              >
                {DEMO_APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className="desktop-shortcut"
                    aria-pressed={selectedShortcutAppId === app.id}
                    onClick={(event) =>
                      handleShortcutClick(app.id, event.nativeEvent.detail)
                    }
                    onDoubleClick={() => launchApp(app.id)}
                    onContextMenu={(event) =>
                      handleShortcutContextMenu(app.id, event)
                    }
                  >
                    <Image
                      src={app.icon}
                      alt=""
                      width={32}
                      height={32}
                      unoptimized
                      className="desktop-shortcut-icon"
                    />
                    <span className="desktop-shortcut-label">{app.title}</span>
                  </button>
                ))}
              </div>
              <DesktopWindow title="Demo window" isActive={activeInstanceId === null}>
                <p>
                  Signed in as {DEMO_ACCOUNT_NAME}. Drag this window by the title
                  bar to move it across the desktop area, and resize it from the
                  bottom-right corner.
                </p>
                <p>
                  Text wraps to the window width, and the content pane scrolls when
                  the window is smaller than the text, even at the minimum size of
                  240 × 160.
                </p>
                <p>
                  The window always stays inside the desktop area above the
                  taskbar. Dragging toward any edge stops at the boundary while
                  keeping the title bar and corner grip reachable.
                </p>
                <p>
                  The Start button in the taskbar opens a panel anchored to the
                  bottom of the desktop area, stacked above any window.
                </p>
              </DesktopWindow>
            </div>
            {startPanelOpen && (
              <div
                id="start-panel"
                className="start-panel retro-frame"
                ref={startPanelRef}
              >
                <p className="retro-titlebar">{DEMO_ACCOUNT_NAME}</p>
                <div className="start-panel-apps" role="group" aria-label="Apps">
                  {DEMO_APPS.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      className="start-panel-app-button retro-menu-item"
                      onClick={() => launchApp(app.id)}
                    >
                      <Image src={app.icon} alt="" width={16} height={16} unoptimized />
                      {app.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {contextMenu !== null && (
              <DesktopContextMenu
                position={contextMenu.position}
                actionLabel={
                  contextMenu.variant === "desktop" ? "Refresh" : "Open"
                }
                onAction={handleContextMenuAction}
                onDismiss={handleContextMenuDismiss}
              />
            )}
          </div>
          <nav className="demo-taskbar" aria-label="Taskbar">
            <button
              type="button"
              ref={startButtonRef}
              className="start-button retro-button"
              aria-expanded={startPanelOpen}
              aria-controls={startPanelOpen ? "start-panel" : undefined}
              onClick={() => setStartPanelOpen((open) => !open)}
            >
              <span className="start-mark" aria-hidden="true" />
              Start
            </button>
            <div className="taskbar-windows" role="group" aria-label="Open windows">
              {desktopState.instances.map((instance) => {
                const app = DEMO_APPS.find((a) => a.id === instance.appId);
                if (!app) return null;
                const isActive = instance.instanceId === activeInstanceId;
                return (
                  <button
                    key={instance.instanceId}
                    type="button"
                    className="taskbar-window-button retro-button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => selectTaskbarWindow(instance.instanceId)}
                  >
                    <Image src={app.icon} alt="" width={16} height={16} unoptimized />
                    {app.title}
                  </button>
                );
              })}
            </div>
            <span className="taskbar-account">{DEMO_ACCOUNT_NAME}</span>
            <TaskbarTray />
          </nav>
        </div>
      )}
    </main>
  );
}
