"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { m, useReducedMotion } from "motion/react";
import { Moon, Sun } from "lucide-react";

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

export function ThemeToggle({ showLabel = false, className = "" }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <m.button
      type="button"
      whileTap={reduced ? undefined : { scale: 0.96 }}
      transition={{ duration: 0.12 }}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[2px] border border-hairline bg-surface text-ink transition-colors hover:border-frame hover:bg-subtle ${
        showLabel ? "px-3.5 text-sm font-medium" : ""
      } ${className}`}
    >
      {mounted ? (
        isDark ? (
          <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
        )
      ) : (
        <span className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {showLabel && <span>{mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"}</span>}
    </m.button>
  );
}
