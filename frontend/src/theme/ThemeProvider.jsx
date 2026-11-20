import { useEffect, useMemo, useState } from "react";
import { Moon, Sun } from "lucide-react";

import { ThemeContext, useTheme } from "./ThemeContext";

const STORAGE_KEY = "aua-dark-mode";

const readStoredMode = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
};

export function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(readStoredMode);

  useEffect(() => {
    document.body.classList.toggle("dark-mode", darkMode);

    try {
      localStorage.setItem(STORAGE_KEY, String(darkMode));
    } catch {
      return;
    }
  }, [darkMode]);

  const value = useMemo(
    () => ({
      darkMode,
      toggleDarkMode: () => setDarkMode((current) => !current),
    }),
    [darkMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function DarkModeToggle() {
  const theme = useTheme();
  const darkMode = theme?.darkMode ?? false;
  const toggleDarkMode = theme?.toggleDarkMode ?? (() => {});

  return (
    <button
      type="button"
      className="dark-mode-toggle"
      onClick={toggleDarkMode}
      aria-pressed={darkMode}
    >
      {darkMode ? <Sun size={15} /> : <Moon size={15} />}
      <span>Dark Mode: {darkMode ? "ON" : "OFF"}</span>
    </button>
  );
}
