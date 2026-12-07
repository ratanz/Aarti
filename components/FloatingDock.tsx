"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Home, ScrollText, Sparkles, Gem } from "lucide-react";
import { GlassLens } from "@/components/liquid-glass";
import ThemeToggle from "./ThemeToggle";

interface DockItem {
  id: string;
  name: string;
  nameHindi: string;
  href: string;
  badge: string;
  icon: React.ReactNode;
}

const dockItems: DockItem[] = [
  {
    id: "home",
    name: "Home",
    nameHindi: "आरती",
    href: "/",
    badge: "Sanctuary",
    icon: <Home className="w-6 h-6 sm:w-5 sm:h-5" />,
  },
  {
    id: "bhairav-chalisa",
    name: "Bhairav Chalisa",
    nameHindi: "श्री भैरव चालीसा",
    href: "/bhairav-chalisa",
    badge: "36 Verses",
    icon: <ScrollText className="w-6 h-6 sm:w-5 sm:h-5" />,
  },
  {
    id: "bhairav-ashtakam",
    name: "Bhairav Ashtakam",
    nameHindi: "कालभैरवाष्टकम्",
    href: "/bhairav-ashtakam",
    badge: "8 Stotras",
    icon: <Sparkles className="w-6 h-6 sm:w-5 sm:h-5" />,
  },
  {
    id: "bhairav-108-names",
    name: "108 Names",
    nameHindi: "१०८ नामावली",
    href: "/bhairav-108-names",
    badge: "108 Mantras",
    icon: <Gem className="w-6 h-6 sm:w-5 sm:h-5" />,
  },
];

interface TooltipState {
  item: DockItem;
  centerX: number;
}

export default function FloatingDock() {
  const pathname = usePathname();
  const router = useRouter();
  const dockRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [pendingTarget, setPendingTarget] = useState<{ from: string; to: string } | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  useEffect(() => {
    dockItems.forEach((item) => {
      router.prefetch(item.href);
    });
  }, [router]);

  const activeHref = pendingTarget && pendingTarget.from === pathname ? pendingTarget.to : pathname;
  const currentTab = dockItems.some((item) => item.href === activeHref) ? activeHref : null;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (index + 1) % dockItems.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (index - 1 + dockItems.length) % dockItems.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = dockItems.length - 1;
    }

    if (nextIndex === null) return;
    e.preventDefault();
    const nextItem = dockItems[nextIndex];
    setTooltip(null);
    setPendingTarget({ from: pathname, to: nextItem.href });
    tabRefs.current[nextIndex]?.focus();
    router.push(nextItem.href);
  };

  return (
    <nav
      aria-label="Sacred Navigation Dock"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[95vw]"
    >
      <div
        ref={dockRef}
        className="relative glass-dock rounded-full p-2 flex items-center gap-1.5 shadow-2xl"
      >
        {/* Tooltip rendered outside role="tablist" so GlassLens never snapshots it */}
        {tooltip && (
          <div
            style={{ left: tooltip.centerX }}
            className="absolute -top-14 -translate-x-1/2 px-3 py-1.5 rounded-xl bg-zinc-900/95 text-zinc-100 text-xs shadow-xl backdrop-blur-md whitespace-nowrap pointer-events-none flex flex-col items-center animate-in fade-in zoom-in-95 duration-150 z-50 border border-amber-500/20"
          >
            <div className="font-medium text-amber-300">{tooltip.item.name}</div>
            <div className="text-[10px] text-zinc-400 font-devanagari">
              {tooltip.item.nameHindi} • {tooltip.item.badge}
            </div>
            <div className="w-2 h-2 bg-zinc-900/95 rotate-45 absolute -bottom-1 border-r border-b border-amber-500/20" />
          </div>
        )}

        <div
          role="tablist"
          aria-label="Sacred Navigation"
          data-glass-host=""
          className="relative isolate flex items-center gap-1.5 rounded-full"
        >
          <GlassLens value={currentTab} />
          {dockItems.map((item, index) => {
            const isActive = currentTab === item.href;

            return (
              <button
                key={item.id}
                type="button"
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                role="tab"
                aria-selected={isActive}
                aria-label={`${item.name} - ${item.nameHindi}`}
                draggable={false}
                onDragStart={(e) => e.preventDefault()}
                onClick={() => {
                  setTooltip(null);
                  if (activeHref === item.href) return;
                  setPendingTarget({ from: pathname, to: item.href });
                  router.push(item.href);
                }}
                onPointerDown={() => setTooltip(null)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                onMouseEnter={(e) => {
                  if (e.buttons !== 0) return;
                  const dockRect = dockRef.current?.getBoundingClientRect();
                  const itemRect = e.currentTarget.getBoundingClientRect();
                  if (dockRect) {
                    setTooltip({
                      item,
                      centerX: itemRect.left - dockRect.left + itemRect.width / 2,
                    });
                  }
                }}
                onMouseLeave={() => setTooltip(null)}
                className={`relative flex items-center justify-center gap-2 px-4 py-3 sm:py-2.5 rounded-full cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 transition-colors duration-200 [[data-glass-moving]_&]:transition-none ${
                  isActive
                    ? "text-amber-900 dark:text-amber-300 [[data-glass-traveling]_&]:text-zinc-600 dark:[[data-glass-traveling]_&]:text-zinc-400"
                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    data-glass-highlight=""
                    className="absolute inset-0 rounded-full bg-[#fde6bd] dark:bg-[#3b2911] border border-amber-500/35 shadow-[0_0_15px_rgba(245,158,11,0.15)] [[data-glass-moving]_&]:opacity-0"
                  />
                )}
                <span className="relative z-20 flex items-center justify-center shrink-0">
                  {item.icon}
                </span>
                <span className="relative z-20 text-xs sm:text-sm font-medium tracking-wide whitespace-nowrap hidden md:inline-block">
                  {item.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Divider */}
        <div className="h-7 sm:h-5 w-[1px] bg-black/10 dark:bg-white/10 mx-0.5 sm:mx-1" />

        {/* Theme Toggle Button */}
        <ThemeToggle />
      </div>
    </nav>
  );
}
