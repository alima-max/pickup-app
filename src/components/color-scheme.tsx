import { useEffect } from "react";

/** Forces light mode before paint, regardless of the OS color scheme. */
export const COLOR_SCHEME_SCRIPT = `(function(){
  document.documentElement.classList.remove("dark");
  document.documentElement.style.colorScheme = "light";
})();`;

export function applyColorScheme() {
  document.documentElement.classList.remove("dark");
  document.documentElement.style.colorScheme = "light";
  document.documentElement.dispatchEvent(new Event("color-scheme-change"));
}

/** Keeps the app in light mode; dark tokens remain available in the design system. */
export function ColorSchemeSync() {
  useEffect(() => {
    applyColorScheme();
  }, []);

  return null;
}
