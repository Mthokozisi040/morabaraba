"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { SignInButton, UserButton, useAuth } from "../lib/auth";

const NAV_LINKS = [
  { href: "/play", label: "Play" },
  { href: "/lobby", label: "Lobby" },
  { href: "/puzzles", label: "Puzzles" },
  { href: "/learn", label: "Learn" },
  { href: "/leaderboards", label: "Rankings" },
];

export default function AlignItShell({ children }) {
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f5f0] text-[#151515]">
      <header className="sticky top-0 z-50 border-b border-[#e2e2da] bg-[#f5f5f0]/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:gap-6 sm:px-5 lg:gap-8 lg:px-8">
          {/* Zone 1: Single-element brand wordmark */}
          <Link
            href="/"
            className="whitespace-nowrap shrink-0 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold tracking-tight text-[#151515] sm:text-xl"
          >
            Align It
          </Link>

          {/* Zone 2: 5 clean single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_LINKS.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname?.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-sm font-medium transition-colors ${
                    active
                      ? "border-[#244634] text-[#151515]"
                      : "border-transparent text-[#5f5f59] hover:border-[#c9a24b] hover:text-[#151515]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {isLoaded && isSignedIn ? (
              <div className="flex items-center gap-2 sm:gap-3">
                <Link
                  href="/profile"
                  className="hidden whitespace-nowrap shrink-0 text-sm font-medium text-[#5f5f59] hover:text-[#151515] sm:inline"
                >
                  Profile
                </Link>
                <UserButton />
              </div>
            ) : (
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="whitespace-nowrap shrink-0 rounded-lg bg-[#244634] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1c3829] sm:px-4 sm:py-2 sm:text-sm"
                >
                  Sign in
                </button>
              </SignInButton>
            )}

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              className="rounded-lg p-1.5 text-[#151515] hover:bg-[#e9e9e2] sm:p-2 md:hidden"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-[#e2e2da] bg-[#fafaf7] px-5 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#151515] hover:bg-[#efefea]"
                >
                  {item.label}
                </Link>
              ))}
              {isSignedIn && (
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#151515] hover:bg-[#efefea]"
                >
                  Profile
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="w-full min-w-0 flex-1 overflow-x-clip">{children}</main>

      <footer className="mt-12 border-t border-[#e2e2da] bg-[#fafaf7] sm:mt-16">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-7 text-sm text-[#5f5f59] sm:flex-row sm:items-center sm:px-5 sm:py-8 lg:px-8">
          <div className="min-w-0">
            <span className="font-[family-name:var(--font-plus-jakarta)] font-bold text-[#151515]">
              Align It
            </span>
            <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
            <span>Morabaraba. Connect. Strategize. Conquer.</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium sm:gap-5">
            <Link href="/play" className="hover:text-[#151515]">Play Computer</Link>
            <Link href="/lobby" className="hover:text-[#151515]">Online Lobby</Link>
            <Link href="/players" className="hover:text-[#151515]">Players</Link>
            <Link href="/learn" className="hover:text-[#151515]">Rules</Link>
            <Link href="/leaderboards" className="hover:text-[#151515]">Rankings</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}