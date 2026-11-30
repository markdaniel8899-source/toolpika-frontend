"use client";

import { useEffect } from "react";
import { useToolChrome } from "./tool-chrome-context";

const COPY_SELECTOR = ".tp-tool-pane--result output, .tp-tool-result output, .tp-hero-value-text, .tp-tool-pill";

/** Adds click-to-copy feedback to calculator result values without changing tool logic. */
export function CalculatorInteractions() {
  const chrome = useToolChrome();

  useEffect(() => {
    if (!chrome.compactCalculator) return;

    const enhance = () => {
      document.querySelectorAll<HTMLElement>(COPY_SELECTOR).forEach((node) => {
        node.classList.add("tp-calc-copyable");
      });
    };
    enhance();
    const observer = new MutationObserver(enhance);
    observer.observe(document.body, { childList: true, subtree: true });

    const onClick = (event: MouseEvent) => {
      const target = (event.target as HTMLElement | null)?.closest<HTMLElement>(COPY_SELECTOR);
      if (!target) return;
      const text = target.textContent?.trim() ?? "";
      if (!text) return;
      try {
        if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(text);
      } catch {
        // Clipboard may be blocked. The badge still confirms the interaction.
      }
      target.classList.add("is-copied");
      const badge = document.createElement("span");
      badge.className = "tp-calc-copied-badge";
      badge.textContent = chrome.copiedLabel;
      target.appendChild(badge);
      window.setTimeout(() => {
        badge.remove();
        target.classList.remove("is-copied");
      }, 1200);
    };

    document.addEventListener("click", onClick);
    return () => {
      observer.disconnect();
      document.removeEventListener("click", onClick);
    };
  }, [chrome.compactCalculator, chrome.copiedLabel]);

  return null;
}
