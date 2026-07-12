"use client";

import { useEffect, useState } from "react";
import { Sun, Moon, Monitor, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Theme = "system" | "light" | "dark";

const OPTIONS: { value: Theme; icon: typeof Sun; label: string }[] = [
  { value: "light", icon: Sun, label: "Light" },
  { value: "dark", icon: Moon, label: "Dark" },
  { value: "system", icon: Monitor, label: "System" },
];

/** Applies a theme by setting (or clearing, for "system") data-theme on <html>.
 *  Kept in sync with the no-flash inline script in layout.tsx and the
 *  data-theme rules in globals.css. */
function applyTheme(theme: Theme) {
  const root = document.documentElement;
  if (theme === "system") {
    root.removeAttribute("data-theme");
    try {
      localStorage.removeItem("theme");
    } catch {}
  } else {
    root.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("theme", theme);
    } catch {}
  }
}

export default function ThemeToggle() {
  // Server render (and first client render) assume "system" so hydration
  // matches; the real stored value is read after mount.
  const [theme, setTheme] = useState<Theme>("system");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Read the persisted choice only after mount: localStorage isn't available
    // during SSR, and starting from "system" keeps the server/client render in
    // sync. This is a legitimate post-mount sync, not derivable render state.
    try {
      const stored = localStorage.getItem("theme");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored === "light" || stored === "dark") setTheme(stored);
    } catch {}
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    applyTheme(next);
    setOpen(false);
  }

  const active = OPTIONS.find((o) => o.value === theme) ?? OPTIONS[2];
  const ActiveIcon = active.icon;

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink"
        aria-label={`Theme: ${active.label}`}
        title={`Theme: ${active.label}`}
      >
        <ActiveIcon size={17} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-40 rounded-xl border border-line bg-card p-1 shadow-lg">
            {OPTIONS.map((o) => {
              const Icon = o.icon;
              const selected = o.value === theme;
              return (
                <button
                  key={o.value}
                  onClick={() => choose(o.value)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-canvas",
                    selected ? "text-ink" : "text-muted",
                  )}
                >
                  <Icon size={15} />
                  <span className="flex-1">{o.label}</span>
                  {selected && <Check size={14} className="text-brand-600" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
