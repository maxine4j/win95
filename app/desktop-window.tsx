"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

const INITIAL_WIDTH = 420;
const INITIAL_HEIGHT = 280;
const INITIAL_INSET = 24;
const MIN_WIDTH = 240;
const MIN_HEIGHT = 160;

type GestureKind = "move" | "resize";

interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface WorkspaceSize {
  width: number;
  height: number;
}

interface GestureState {
  kind: GestureKind;
  pointerId: number;
  originRect: WindowRect;
  startClientX: number;
  startClientY: number;
  surface: HTMLElement;
}

export interface DesktopWindowProps {
  title: string;
  isActive: boolean;
  children?: ReactNode;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, [role="button"], [contenteditable]';

export default function DesktopWindow({ title, isActive, children }: DesktopWindowProps) {
  const rootRef = useRef<HTMLElement>(null);
  const workspaceRef = useRef<WorkspaceSize | null>(null);
  const gestureRef = useRef<GestureState | null>(null);
  const rectRef = useRef<WindowRect | null>(null);
  const [rect, setRect] = useState<WindowRect | null>(null);

  useEffect(() => {
    rectRef.current = rect;
  }, [rect]);

  const endGesture = useCallback(() => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    if (gesture && gesture.surface.hasPointerCapture?.(gesture.pointerId)) {
      gesture.surface.releasePointerCapture(gesture.pointerId);
    }
  }, []);

  const fitRect = useCallback((workspace: WorkspaceSize): WindowRect => {
    const safeWidth = Math.max(0, workspace.width);
    const safeHeight = Math.max(0, workspace.height);
    const fittedWidth = clamp(
      INITIAL_WIDTH,
      Math.min(MIN_WIDTH, safeWidth),
      safeWidth
    );
    const fittedHeight = clamp(
      INITIAL_HEIGHT,
      Math.min(MIN_HEIGHT, safeHeight),
      safeHeight
    );
    return {
      x: Math.min(INITIAL_INSET, Math.max(0, safeWidth - fittedWidth)),
      y: Math.min(INITIAL_INSET, Math.max(0, safeHeight - fittedHeight)),
      width: fittedWidth,
      height: fittedHeight,
    };
  }, []);

  useEffect(() => {
    const workspace = rootRef.current?.parentElement;
    if (!workspace) return;
    const observer = new ResizeObserver(() => {
      const next = {
        width: workspace.clientWidth,
        height: workspace.clientHeight,
      };
      const current = workspaceRef.current;
      if (current && current.width === next.width && current.height === next.height) {
        return;
      }
      workspaceRef.current = next;
      endGesture();
      setRect(fitRect(next));
    });
    observer.observe(workspace);
    return () => observer.disconnect();
  }, [endGesture, fitRect]);

  const beginGesture = useCallback(
    (event: ReactPointerEvent<HTMLElement>, kind: GestureKind) => {
      if (!event.isPrimary || event.button !== 0) return;
      if (gestureRef.current) return;
      if (
        kind === "move" &&
        (event.target as HTMLElement).closest(INTERACTIVE_SELECTOR)
      ) {
        return;
      }
      const surface = event.currentTarget as HTMLElement;
      const originRect = rectRef.current;
      if (!originRect) return;
      surface.setPointerCapture(event.pointerId);
      gestureRef.current = {
        kind,
        pointerId: event.pointerId,
        originRect: { ...originRect },
        startClientX: event.clientX,
        startClientY: event.clientY,
        surface,
      };
    },
    []
  );

  const handlePointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const gesture = gestureRef.current;
      const workspace = workspaceRef.current;
      if (!gesture || !workspace || event.pointerId !== gesture.pointerId) return;
      const { originRect } = gesture;
      const dx = event.clientX - gesture.startClientX;
      const dy = event.clientY - gesture.startClientY;
      if (gesture.kind === "move") {
        const x = clamp(
          originRect.x + dx,
          0,
          Math.max(0, workspace.width - originRect.width)
        );
        const y = clamp(
          originRect.y + dy,
          0,
          Math.max(0, workspace.height - originRect.height)
        );
        setRect((prev) => (prev ? { ...prev, x, y } : prev));
      } else {
        const minWidth = Math.min(MIN_WIDTH, workspace.width);
        const minHeight = Math.min(MIN_HEIGHT, workspace.height);
        const width = clamp(
          originRect.width + dx,
          minWidth,
          Math.max(minWidth, workspace.width - originRect.x)
        );
        const height = clamp(
          originRect.height + dy,
          minHeight,
          Math.max(minHeight, workspace.height - originRect.y)
        );
        setRect((prev) => (prev ? { ...prev, width, height } : prev));
      }
    },
    []
  );

  const gestureProps = {
    onPointerMove: handlePointerMove,
    onPointerUp: endGesture,
    onPointerCancel: endGesture,
    onLostPointerCapture: endGesture,
  };

  const style = rect
    ? { left: rect.x, top: rect.y, width: rect.width, height: rect.height }
    : { visibility: "hidden" as const };

  return (
    <section
      ref={rootRef}
      className={`desktop-window retro-frame${isActive ? "" : " desktop-window-inactive"}`}
      style={style}
      aria-label={title}
    >
      <header
        className="desktop-window-titlebar retro-titlebar"
        onPointerDown={(event) => beginGesture(event, "move")}
        {...gestureProps}
      >
        <span className="desktop-window-title">{title}</span>
      </header>
      <div className="desktop-window-content retro-inset">{children}</div>
      <div
        className="desktop-window-resize"
        aria-hidden="true"
        onPointerDown={(event) => beginGesture(event, "resize")}
        {...gestureProps}
      />
    </section>
  );
}
