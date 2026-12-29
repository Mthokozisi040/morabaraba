"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Cpu,
  LayoutDashboard,
  Megaphone,
  Menu,
  Puzzle,
  Trophy,
  User,
  Users,
  Swords,
  X,
} from "lucide-react";
import { SignInButton, UserButton, useAuth, useUser } from "../lib/auth";

const NAV_GROUPS = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/play", label: "Play Computer", icon: Cpu },
      { href: "/lobby", label: "Online Lobby", icon: Swords },
    ],
  },
  {
    label: "Compete & learn",
    items: [
      { href: "/leaderboards", label: "Leaderboards", icon: Trophy },
      { href: "/players", label: "Players", icon: Users },
      { href: "/puzzles", label: "Puzzles", icon: Puzzle },
      { href: "/learn", label: "Learn Rules", icon: BookOpen },
    ],
  },
  {
    label: "Account & growth",
    items: [
      { href: "/promotions", label: "Promotions & Ads", icon: Megaphone },
      { href: "/profile", label: "Profile & Replays", icon: User },
    ],
  },
];

function resolvePageMeta(pathname) {
  if (!pathname || pathname === "/") return { section: "Dashboard", title: "Overview" };
  if (pathname.startsWith("/play")) return { section: "Arena", title: "Play Computer" };
  if (pathname.startsWith("/lobby")) return { section: "Multiplayer", title: "Online Lobby" };
  if (pathname.startsWith("/game/")) return { section: "Live Match", title: "Online Board" };
  if (pathname.startsWith("/leaderboards")) return { section: "Competition", title: "Leaderboards" };
  if (pathname.startsWith("/players/")) return { section: "Players", title: "Player Profile" };
  if (pathname.startsWith("/players")) return { section: "Community", title: "Player Directory" };
  if (pathname.startsWith("/puzzles")) return { section: "Training", title: "Tactical Puzzles" };
  if (pathname.startsWith("/learn")) return { section: "Guide", title: "Learn Rules" };
  if (pathname.startsWith("/promotions")) return { section: "Growth", title: "Promotions & Ads" };
  if (pathname.startsWith("/profile")) return { section: "Account", title: "Profile & Replays" };
  return { section: "Align It", title: "Morabaraba" };
}

function BrandMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="7" fill="#244634" />
      <rect x="5" y="5" width="18" height="18" rx="1.5" stroke="#c9a24b" strokeWidth="1.6" />
      <rect x="9.5" y="9.5" width="9" height="9" rx="0.8" stroke="#c9a24b" strokeWidth="1.3" strokeOpacity="0.85" />
      <line x1="5" y1="5" x2="9.5" y2="9.5" stroke="#c9a24b" strokeWidth="1.2" />
      <line x1="23" y1="5" x2="18.5" y2="9.5" stroke="#c9a24b" strokeWidth="1.2" />
      <line x1="5" y1="23" x2="9.5" y2="18.5" stroke="#c9a24b" strokeWidth="1.2" />
      <line x1="23" y1="23" x2="18.5" y2="18.5" stroke="#c9a24b" strokeWidth="1.2" />
      <circle cx="14" cy="14" r="2.2" fill="#fbf8f1" />
    </svg>
  );
}

function isRouteActive(pathname, href) {
  if (href === "/") return pathname === "/";
  if (href === "/lobby" && pathname?.startsWith("/game/")) return true;
  return pathname === href || pathname?.startsWith(`${href}/`);
}

export default function AlignItShell({ children, title, subtitle, hideFooter = false }) {
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const meta = resolvePageMeta(pathname);
  const headerTitle = title || meta.title;
  const headerSection = subtitle || meta.section;
  const displayName = user?.firstName || user?.username || "Account";

  function renderNavContent(onNavigate) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between border-b border-[#e2e2da] px-5">
          <Link
            href="/"
            onClick={onNavigate}
            className="flex min-w-0 items-center gap-2.5"
          >
            <BrandMark />
            <div className="min-w-0">
              <p className="truncate font-[family-name:var(--font-plus-jakarta)] text-base font-bold leading-tight tracking-tight text-[#151515]">
                Align It
              </p>
              <p className="truncate text-[11px] font-medium leading-tight text-[#5f5f59]">
                Morabaraba Arena
              </p>
            </div>
          </Link>
          {onNavigate && (
            <button
              type="button"
              onClick={onNavigate}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-[#5f5f59] hover:bg-[#e5e5dc] hover:text-[#151515] lg:hidden"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav aria-label="Dashboard navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-2 px-3 text-[11px] font-semibold text-[#75756d]">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = isRouteActive(pathname, href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      onClick={onNavigate}
                      className={`group flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                        active
                          ? "bg-[#244634] text-white shadow-sm"
                          : "text-[#3f3f3a] hover:bg-[#e5e5dc] hover:text-[#151515]"
                      }`}
                    >
                      <Icon
                        size={17}
                        className={`shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                          active ? "text-[#e9c878]" : "text-[#5f5f59] group-hover:text-[#151515]"
                        }`}
                      />
                      <span className="truncate">{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#e2e2da] p-4">
          {isLoaded && isSignedIn ? (
            <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#e2e2da] bg-white px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <UserButton />
                <Link
                  href="/profile"
                  onClick={onNavigate}
                  className="min-w-0 flex-1"
                >
                  <p className="truncate text-xs font-semibold text-[#151515]">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] text-[#5f5f59]">
                    Online profile
                  </p>
                </Link>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#e2e2da] bg-white p-3.5">
              <p className="text-xs font-semibold text-[#151515]">
                Guest mode active
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-[#5f5f59]">
                Sign in to unlock online matches, ratings, and clubs.
              </p>
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="mt-3 w-full whitespace-nowrap rounded-lg bg-[#244634] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
                >
                  Sign in
                </button>
              </SignInButton>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f4f4ee] text-[#151515]">
      {/* Desktop persistent sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-[#e2e2da] bg-[#efefe8] lg:flex">
        {renderNavContent()}
      </aside>

      {/* Mobile slide-over navigation drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setDrawerOpen(false)}
            className="animate-fade-in fixed inset-0 bg-black/40"
          />
          <aside className="animate-drawer-in relative z-10 flex h-full w-[272px] max-w-[85vw] flex-col border-r border-[#e2e2da] bg-[#efefe8] shadow-2xl">
            {renderNavContent(() => setDrawerOpen(false))}
          </aside>
        </div>
      )}

      {/* Workspace main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#e2e2da] bg-[#fafaf7]/90 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-[#151515] hover:bg-[#e7e7de] lg:hidden"
            >
              <Menu size={20} />
            </button>
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="hidden text-xs font-medium text-[#5f5f59] sm:inline">
                {headerSection}
              </span>
              <span aria-hidden="true" className="hidden text-[#c5c5bc] sm:inline">/</span>
              <span className="truncate font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-[#151515] sm:text-base">
                {headerTitle}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {pathname !== "/play" && (
              <Link
                href="/play"
                className="hidden whitespace-nowrap shrink-0 rounded-lg border border-[#d6d6cd] bg-white px-3.5 py-2 text-xs font-semibold text-[#151515] transition-colors hover:border-[#c9a24b] hover:bg-[#f4f4ee] sm:inline-flex"
              >
                Play AI
              </Link>
            )}
            {isLoaded && isSignedIn ? (
              <div className="flex items-center gap-2 lg:hidden">
                <UserButton />
              </div>
            ) : (
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="whitespace-nowrap shrink-0 rounded-lg bg-[#244634] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
                >
                  Sign in
                </button>
              </SignInButton>
            )}
          </div>
        </header>

        <main className="w-full min-w-0 flex-1 overflow-x-clip">{children}</main>

        {!hideFooter && (
          <footer className="mt-8 border-t border-[#e2e2da] bg-[#fafaf7]">
            <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 px-4 py-5 text-xs text-[#5f5f59] sm:flex-row sm:items-center sm:px-6 lg:px-8">
              <div>
                <span className="font-[family-name:var(--font-plus-jakarta)] font-bold text-[#151515]">
                  Align It
                </span>
                <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
                <span>Morabaraba. Connect. Strategize. Conquer.</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 font-medium">
                <Link href="/play" className="hover:text-[#151515]">Play Computer</Link>
                <Link href="/lobby" className="hover:text-[#151515]">Online Lobby</Link>
                <Link href="/leaderboards" className="hover:text-[#151515]">Leaderboards</Link>
                <Link href="/promotions" className="hover:text-[#151515]">Ads & privacy</Link>
                <Link href="/learn" className="hover:text-[#151515]">Rules</Link>
              </div>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}