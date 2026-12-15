"use client";

import styles from "./internet-explorer.module.css";

/** Stateless Internet Explorer mockup. The toolbar and address row are
 *  decorative chrome: hidden from assistive technology, with no focus
 *  targets, interactive roles, or event handlers. The home page area is
 *  plain semantic markup so its heading and paragraph stay accessible. */
export default function InternetExplorer() {
  return (
    <div className={styles.browser}>
      <div className={styles.toolbar} aria-hidden="true">
        <span className={styles.toolbarItem}>Back</span>
        <span className={styles.toolbarItem}>Forward</span>
        <span className={styles.toolbarItem}>Stop</span>
        <span className={styles.toolbarItem}>Refresh</span>
        <span className={styles.toolbarItem}>Home</span>
      </div>
      <div className={styles.addressRow} aria-hidden="true">
        <span className={styles.addressLabel}>Address</span>
        <span className={`${styles.addressValue} retro-inset`}>demo://home</span>
      </div>
      <div className={`${styles.homePage} retro-inset`}>
        <h1 className={styles.homeTitle}>Welcome to the Demo Web</h1>
        <p className={styles.homeText}>
          You&#39;re viewing the home page bundled with this desktop.
        </p>
      </div>
    </div>
  );
}
