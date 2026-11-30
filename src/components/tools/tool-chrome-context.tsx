"use client";

import { createContext, useContext } from "react";

/** Shared chrome options for tool cards rendered in a compact calculator layout. */
export type ToolChrome = {
  compactCalculator: boolean;
  clearLabel: string;
  ribbonText: string;
};

const DEFAULT_CHROME: ToolChrome = {
  compactCalculator: false,
  clearLabel: "Reset",
  ribbonText: "",
};

export const ToolChromeContext = createContext<ToolChrome>(DEFAULT_CHROME);

export function useToolChrome(): ToolChrome {
  return useContext(ToolChromeContext);
}
