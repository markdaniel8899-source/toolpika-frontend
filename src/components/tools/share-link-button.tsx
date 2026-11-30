"use client";

import { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
import { useToolChrome } from "./tool-chrome-context";

/** Small share action for the compact calculator tool bar. */
export function ShareLinkButton() {
  const chrome = useToolChrome();
  const [show, setShow] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  if (!chrome.compactCalculator) return null;

  const share = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(window.location.href);
      }
    } catch {
      // Clipboard can be blocked. The tooltip still confirms the interaction.
    }
    setShow(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setShow(false), 1300);
  };

  return (
    <button
      type="button"
      className={`tp-calc-share${show ? " is-showing" : ""}`}
      onClick={() => void share()}
      aria-label="Share link"
    >
      <Link2 aria-hidden="true" />
      <span className="tp-calc-share-tip" role="status">{chrome.shareCopiedLabel}</span>
    </button>
  );
}
