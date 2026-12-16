"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type Theme = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: ResolvedTheme | undefined;
  systemTheme: ResolvedTheme | undefined;
  themes: Theme[];
  setTheme: (value: Theme | ((prev: Theme) => Theme)) => void;
};

const STORAGE_KEY = "theme";
const MEDIA = "(prefers-color-scheme: dark)";

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function applyThemeClass(resolved: ResolvedTheme, attribute: string) {
  const root = document.documentElement;
  if (attribute === "class") {
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
  } else if (attribute.startsWith("data-")) {
    root.setAttribute(attribute, resolved);
  }
  root.style.colorScheme = resolved;
}

export function ThemeProvider({
  children,
  attribute = "class",
  defaultTheme = "light",
  enableSystem = true,
  storageKey = STORAGE_KEY,
}: {
  children: ReactNode;
  attribute?: string;
  defaultTheme?: Theme;
  enableSystem?: boolean;
  storageKey?: string;
}) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme | undefined>(
    undefined,
  );

  useIsomorphicLayoutEffect(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored === "light" || stored === "dark" || stored === "system") {
        setThemeState(stored);
      }
    } catch {
      // Ignore storage access errors in restricted browsing contexts.
    }

    const mq = window.matchMedia(MEDIA);
    const updateSystem = () => setSystemTheme(mq.matches ? "dark" : "light");
    updateSystem();
    mq.addEventListener("change", updateSystem);

    const onStorage = (e: StorageEvent) => {
      if (e.key !== storageKey) return;
      if (
        e.newValue === "light" ||
        e.newValue === "dark" ||
        e.newValue === "system"
      ) {
        setThemeState(e.newValue);
      } else {
        setThemeState(defaultTheme);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", updateSystem);
      window.removeEventListener("storage", onStorage);
    };
  }, [defaultTheme, storageKey]);

  const resolvedTheme: ResolvedTheme | undefined =
    theme === "system"
      ? enableSystem
        ? systemTheme
        : "light"
      : theme;

  useIsomorphicLayoutEffect(() => {
    if (!resolvedTheme) return;
    applyThemeClass(resolvedTheme, attribute);
  }, [attribute, resolvedTheme]);

  const setTheme = useCallback(
    (value: Theme | ((prev: Theme) => Theme)) => {
      setThemeState((prev) => {
        const next = typeof value === "function" ? value(prev) : value;
        try {
          localStorage.setItem(storageKey, next);
        } catch {
          // Ignore storage access errors.
        }
        return next;
      });
    },
    [storageKey],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      systemTheme: enableSystem ? systemTheme : undefined,
      themes: enableSystem ? ["light", "dark", "system"] : ["light", "dark"],
      setTheme,
    }),
    [enableSystem, resolvedTheme, setTheme, systemTheme, theme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (ctx) return ctx;
  return {
    theme: "light",
    resolvedTheme: "light",
    systemTheme: undefined,
    themes: ["light", "dark"],
    setTheme: () => {},
  };
}
