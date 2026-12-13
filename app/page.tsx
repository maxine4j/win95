"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./login.module.css";

export default function Home() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const desktopHeadingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (isSignedIn) {
      desktopHeadingRef.current?.focus();
    }
  }, [isSignedIn]);

  if (isSignedIn) {
    return (
      <main className="desktop">
        <h1 className="desktop-heading" tabIndex={-1} ref={desktopHeadingRef}>
          Desktop
        </h1>
        <p className="desktop-note">Welcome, Demo User.</p>
      </main>
    );
  }

  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <h1>Welcome</h1>
        <button
          type="button"
          className={styles.accountTile}
          onClick={() => setIsSignedIn(true)}
        >
          <span className={styles.accountIcon} aria-hidden="true" />
          <span className="account-name">Demo User</span>
        </button>
      </div>
    </main>
  );
}
