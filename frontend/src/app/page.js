"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Cpu,
  Puzzle,
  RefreshCw,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import AlignItShell from "../components/AlignItShell";
import AdSlot from "../components/AdSlot";
import PromoStrip from "../components/PromoStrip";
import { useAuth } from "../lib/auth";
import { getLeaderboards, getMyProfile } from "../lib/api";
import { loadGuestStats, loadSolvedPuzzles } from "../lib/guestStore";
import { PUZZLES } from "../lib/puzzles";

export default function HomePage() {
  const { isSignedIn, getToken } = useAuth();

  const [guestStats, setGuestStats] = useState({ wins: 0, losses: 0, draws: 0, streak: 0 });
  const [solvedCount, setSolvedCount] = useState(0);
  const [myRating, setMyRating] = useState(null);

  const [topPlayers, setTopPlayers] = useState([]);
  const [rankedCount, setRankedCount] = useState(null);
  const [lbLoading, setLbLoading] = useState(true);
  const [lbError, setLbError] = useState("");

  const fetchSnapshot = useCallback(async () => {
    setLbLoading(true);
    setLbError("");
    try {
      const res = await getLeaderboards(null, { limit: 50 });
      const list = Array.isArray(res?.data?.players) ? res.data.players : [];
      setRankedCount(list.length);
      setTopPlayers(list.slice(0, 5));
    } catch (err) {
      setRankedCount(null);
      setTopPlayers([]);
      setLbError(err?.message || "Could not reach the leaderboard service.");
    } finally {
      setLbLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(() => {
      setGuestStats(loadGuestStats());
      setSolvedCount(loadSolvedPuzzles().length);
      fetchSnapshot();
    });
  }, [fetchSnapshot]);

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const res = await getMyProfile(getToken);
        if (active && res?.data?.user) {
          setMyRating(Number(res.data.user.rating ?? 1200));
        }
      } catch {
        if (active) setMyRating(null);
      }
    });
    return () => {
      active = false;
    };
  }, [isSignedIn, getToken]);

  const totalGuestGames = guestStats.wins + guestStats.losses + guestStats.draws;

  return (
    <AlignItShell title="Overview" subtitle="Dashboard">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Welcome command strip + board visual */}
        <section className="animate-enter grid items-stretch gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="flex flex-col justify-between rounded-2xl border border-[#e2e2da] bg-[#244634] p-6 text-white sm:p-8">
            <div>
              <p className="text-xs font-semibold text-[#e9c878]">
                Morabaraba. Connect. Strategize. Conquer.
              </p>
              <h1 className="mt-2 max-w-xl font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-4xl [text-wrap:balance]">
                Your strategy board command center.
              </h1>
              <p className="mt-3 max-w-lg text-sm leading-6 text-white/80">
                Launch an instant timed match against six levels of AI with no
                account needed, or enter the live multiplayer lobby to climb the
                rankings.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/play"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#e9c878] px-5 py-2.5 text-sm font-bold text-[#151515] transition-colors hover:bg-[#f2d68d]"
              >
                Play computer
                <ArrowRight size={16} />
              </Link>
              <Link
                href="/lobby"
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Enter lobby
              </Link>
            </div>
          </div>

          <div className="relative min-h-[220px] overflow-hidden rounded-2xl border border-[#e2e2da] bg-[#1d3b2b]">
            <img
              src="/images/alignit_board_editorial.jpg"
              alt="Handcrafted wooden and brass Morabaraba board with ivory and basalt stones"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#102017]/88 via-[#102017]/20 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
              <p className="text-xs font-medium text-[#e9c878]">
                Authentic 24-intersection rules
              </p>
              <p className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-base font-semibold">
                20 mills with corner diagonals, flying phase & live game clocks.
              </p>
            </div>
          </div>
        </section>

        {/* 4-column KPI Strip */}
        <section className="animate-enter animate-enter-delay-1 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <KpiCard
            label="Guest AI record"
            value={totalGuestGames > 0 ? `${guestStats.wins}-${guestStats.losses}-${guestStats.draws}` : "0-0-0"}
            meta={totalGuestGames > 0 ? `Streak: ${guestStats.streak}` : "Start in Play Computer"}
            href="/play"
          />
          <KpiCard
            label="Puzzles solved"
            value={`${solvedCount} / ${PUZZLES.length}`}
            meta="Saved locally in browser"
            href="/puzzles"
          />
          <KpiCard
            label="Online rating"
            value={isSignedIn ? (myRating !== null ? String(myRating) : "—") : "Guest"}
            meta={isSignedIn ? "Synced with account" : "Sign in for rated play"}
            href={isSignedIn ? "/profile" : "/lobby"}
          />
          <KpiCard
            label="Ranked players"
            value={lbLoading ? "…" : rankedCount !== null ? String(rankedCount) : "—"}
            meta={lbError ? "Server unavailable" : "Live from backend"}
            href="/leaderboards"
          />
        </section>

        {/* Main 2-column dashboard workspace */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          {/* Live Leaderboard Snapshot (strictly backend-derived) */}
          <section className="animate-enter animate-enter-delay-2 flex flex-col rounded-2xl border border-[#e2e2da] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ecece4] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Trophy size={18} className="text-[#9e761e]" />
                <div>
                  <h2 className="font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                    Top ranked players
                  </h2>
                  <p className="text-xs text-[#5f5f59]">
                    Live standings fetched directly from the backend
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchSnapshot}
                  disabled={lbLoading}
                  aria-label="Refresh leaderboard snapshot"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#e2e2da] bg-[#fafaf7] px-2.5 py-1.5 text-xs font-medium text-[#151515] transition-colors hover:border-[#c9a24b] disabled:opacity-50"
                >
                  <RefreshCw size={13} className={lbLoading ? "animate-spin" : ""} />
                  Refresh
                </button>
                <Link
                  href="/leaderboards"
                  className="whitespace-nowrap text-xs font-semibold text-[#244634] hover:underline"
                >
                  View all
                </Link>
              </div>
            </div>

            <div className="flex-1 p-5">
              {lbLoading ? (
                <div className="space-y-3" aria-label="Loading leaderboard">
                  {[0, 1, 2, 3, 4].map((row) => (
                    <div
                      key={row}
                      className="flex items-center justify-between gap-4 border-b border-[#f0f0e9] pb-3 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3">
                        <div className="skeleton-shimmer h-5 w-7 rounded" />
                        <div className="space-y-1.5">
                          <div className="skeleton-shimmer h-4 w-32 rounded" />
                          <div className="skeleton-shimmer h-3 w-20 rounded" />
                        </div>
                      </div>
                      <div className="skeleton-shimmer h-5 w-14 rounded" />
                    </div>
                  ))}
                </div>
              ) : lbError ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 px-5 py-8 text-center">
                  <AlertCircle size={22} className="text-red-700" />
                  <p className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-red-950">
                    Leaderboard data could not be loaded
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-red-800">
                    {lbError}
                  </p>
                  <button
                    type="button"
                    onClick={fetchSnapshot}
                    className="mt-4 rounded-lg bg-red-800 px-4 py-2 text-xs font-semibold text-white hover:bg-red-900"
                  >
                    Try again
                  </button>
                </div>
              ) : topPlayers.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d6d6cd] bg-[#fafaf7] px-5 py-10 text-center">
                  <Trophy size={24} className="text-[#9e761e]" />
                  <p className="mt-2.5 font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-[#151515]">
                    No ranked players yet
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-5 text-[#5f5f59]">
                    The backend returned zero leaderboard entries. Complete a
                    rated online match to appear in the standings.
                  </p>
                  <Link
                    href="/lobby"
                    className="mt-4 rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1b3628]"
                  >
                    Go to online lobby
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-[#eeeee7]">
                  {topPlayers.map((p) => (
                    <Link
                      key={p.id || p.username}
                      href={`/players/${encodeURIComponent(p.username)}`}
                      className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-[#fafaf7] -mx-2 px-2 rounded-lg"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="w-7 shrink-0 font-[family-name:var(--font-jetbrains-mono)] text-xs font-bold tabular-nums text-[#9e761e]">
                          #{p.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-[family-name:var(--font-plus-jakarta)] text-sm font-semibold text-[#151515]">
                            {p.display_name || p.username}
                          </p>
                          <p className="truncate text-xs text-[#5f5f59]">
                            @{p.username}
                            {p.country ? (
                              <>
                                <span className="mx-1.5 text-[#c5c5bc]" aria-hidden="true">·</span>
                                {p.country}
                              </>
                            ) : null}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-[family-name:var(--font-jetbrains-mono)] tabular-nums">
                        <p className="text-sm font-bold text-[#244634]">
                          {p.rating ?? 1200}
                        </p>
                        <p className="text-[11px] text-[#5f5f59]">
                          {p.wins ?? 0}W · {p.losses ?? 0}L
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Quick-launch modules + heritage card */}
          <div className="animate-enter animate-enter-delay-3 flex flex-col gap-5">
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <QuickModule
                href="/play"
                icon={Cpu}
                title="Play Computer"
                desc="6 AI levels with live clocks, hints, undo & local replays."
              />
              <QuickModule
                href="/lobby"
                icon={Swords}
                title="Online Lobby"
                desc="Quick matchmaking, live players online & friend challenges."
              />
              <QuickModule
                href="/puzzles"
                icon={Puzzle}
                title="Tactical Puzzles"
                desc="Train diagonal mills, protected captures & flying saves."
              />
              <QuickModule
                href="/learn"
                icon={BookOpen}
                title="Learn Rules"
                desc="Interactive guide covering placement, movement & draws."
              />
            </section>

            <section className="overflow-hidden rounded-2xl border border-[#e2e2da] bg-white">
              <div className="grid items-stretch sm:grid-cols-[148px_minmax(0,1fr)]">
                <div className="h-36 overflow-hidden bg-[#1d3b2b] sm:h-auto">
                  <img
                    src="/images/alignit_pieces_detail.jpg"
                    alt="Ivory and basalt Morabaraba stones on green felt"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-col justify-between p-4 sm:p-5">
                  <div>
                    <p className="text-xs font-semibold text-[#9e761e]">
                      Community
                    </p>
                    <h3 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                      Players, clubs & tournaments
                    </h3>
                    <p className="mt-1.5 text-xs leading-5 text-[#5f5f59]">
                      Explore regional clubs, browse the full player directory,
                      and register for upcoming Swiss and arena events.
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-semibold">
                    <Link
                      href="/players"
                      className="inline-flex items-center gap-1 text-[#244634] hover:underline"
                    >
                      <Users size={13} />
                      Browse players
                    </Link>
                    <Link
                      href="/leaderboards"
                      className="text-[#5f5f59] hover:text-[#151515]"
                    >
                      View events
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Responsive AdSense / house banner outside core cards */}
        <AdSlot placement="home" />

        {/* Dedicated non-intrusive promotional section */}
        <PromoStrip variant="showcase" maxItems={3} />
      </div>
    </AlignItShell>
  );
}

function KpiCard({ label, value, meta, href }) {
  return (
    <Link
      href={href}
      className="card-interactive rounded-2xl border border-[#e2e2da] bg-white p-4 sm:p-5"
    >
      <p className="text-xs font-medium text-[#5f5f59]">{label}</p>
      <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-2xl font-bold tabular-nums text-[#151515] sm:text-3xl">
        {value}
      </p>
      <p className="mt-1 text-xs text-[#5f5f59]">{meta}</p>
    </Link>
  );
}

function QuickModule({ href, icon: Icon, title, desc }) {
  return (
    <Link
      href={href}
      className="card-interactive group flex flex-col justify-between rounded-2xl border border-[#e2e2da] bg-white p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between text-[#244634]">
        <Icon size={19} />
        <ArrowRight
          size={15}
          className="text-[#96968c] transition-transform duration-150 group-hover:translate-x-1 group-hover:text-[#244634]"
        />
      </div>
      <div>
        <h3 className="font-[family-name:var(--font-plus-jakarta)] text-sm font-bold text-[#151515]">
          {title}
        </h3>
        <p className="mt-1 text-xs leading-5 text-[#5f5f59]">{desc}</p>
      </div>
    </Link>
  );
}