"use client";

import { useEffect, useSyncExternalStore } from "react";

function subscribeTheme(listener: () => void) {
  window.addEventListener("santu:theme", listener);
  window.addEventListener("storage", listener);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", listener);
  return () => {
    window.removeEventListener("santu:theme", listener);
    window.removeEventListener("storage", listener);
    media.removeEventListener("change", listener);
  };
}

function themeSnapshot() {
  try {
    const saved = localStorage.getItem("santu:theme");
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function useTheme() {
  return useSyncExternalStore(subscribeTheme, themeSnapshot, () => "light");
}

export function ThemeController() {
  const theme = useTheme();
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  return null;
}
