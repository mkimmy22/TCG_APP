"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserIcon } from "@/components/ui/icons";
import { NAV_ITEMS } from "./nav-items";
import { Logo } from "./logo";

/** Desktop sidebar (lg+). */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
      <div className="px-3">
        <Logo />
      </div>
      <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                active ? "bg-surface-2 text-fg" : "text-fg-2 hover:bg-surface-2 hover:text-fg"
              }`}
            >
              <Icon className={active ? "text-accent" : undefined} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto">
        <Link
          href="/profile"
          aria-current={pathname.startsWith("/profile") ? "page" : undefined}
          className="flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-fg-2 hover:bg-surface-2 hover:text-fg aria-[current=page]:bg-surface-2 aria-[current=page]:text-fg"
        >
          <UserIcon />
          Profile & settings
        </Link>
      </div>
    </aside>
  );
}

/** Mobile top bar (below lg). */
export function TopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur lg:hidden">
      <Logo />
      <Link
        href="/profile"
        aria-label="Profile and settings"
        className="-mr-2 flex size-11 items-center justify-center rounded-full text-fg-2 hover:bg-surface-2"
      >
        <UserIcon />
      </Link>
    </header>
  );
}

/** Mobile bottom tab bar (below lg). */
export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {NAV_ITEMS.map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? "text-fg" : "text-muted"
                }`}
              >
                <Icon size={22} className={active ? "text-accent" : undefined} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
