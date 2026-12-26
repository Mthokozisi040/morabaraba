"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Award, Calendar, Shield, Trophy, Users, CheckCircle2 } from "lucide-react";
import AlignItShell from "../../components/AlignItShell";
import { useAuth, SignInButton } from "../../lib/auth";
import {
  getLeaderboards,
  getTournaments,
  toggleTournamentJoin,
  getClubs,
  toggleClubJoin,
  getAchievements,
} from "../../lib/api";
import { loadGuestStats, loadSolvedPuzzles } from "../../lib/guestStore";

const TABS = [
  { id: "leaderboards", label: "Leaderboards", icon: Trophy },
  { id: "tournaments", label: "Tournaments", icon: Calendar },
  { id: "clubs", label: "Clubs", icon: Users },
  { id: "achievements", label: "Achievements", icon: Award },
];

export default function LeaderboardsPage() {
  const { isSignedIn, getToken } = useAuth();
  const [activeTab, setActiveTab] = useState("leaderboards");
  const [players, setPlayers] = useState([]);
  const [tournaments, setTournaments] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [guestStats, setGuestStats] = useState({ wins: 0, millsFormed: 0, diagonalMills: 0, history: [] });
  const [solvedCount, setSolvedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const tokenFn = isSignedIn ? getToken : null;
      const [lb, tr, cl, ach] = await Promise.all([
        getLeaderboards(tokenFn),
        getTournaments(tokenFn),
        getClubs(tokenFn),
        getAchievements(tokenFn),
      ]);
      setPlayers(lb?.data?.players || []);
      setTournaments(tr?.data?.tournaments || []);
      setClubs(cl?.data?.clubs || []);
      setAchievements(ach?.data?.achievements || []);
    } catch (err) {
      setError(err.message || "Unable to load rankings right now.");
    } finally {
      setLoading(false);
    }
  }, [isSignedIn, getToken]);

  useEffect(() => {
    Promise.resolve().then(() => {
      setGuestStats(loadGuestStats());
      setSolvedCount(loadSolvedPuzzles().length);
      loadAll();
    });
  }, [loadAll]);

  async function handleTournamentToggle(id) {
    if (!isSignedIn) return;
    setNotice("");
    try {
      const res = await toggleTournamentJoin(getToken, id);
      const { joined, registeredCount } = res.data;
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, joined, registeredCount } : t
        )
      );
      setNotice(joined ? "Registered for tournament." : "Withdrew from tournament.");
    } catch (err) {
      setError(err.message || "Could not update tournament registration.");
    }
  }

  async function handleClubToggle(id) {
    if (!isSignedIn) return;
    setNotice("");
    try {
      const res = await toggleClubJoin(getToken, id);
      const { joined, memberCount } = res.data;
      setClubs((prev) =>
        prev.map((c) => (c.id === id ? { ...c, joined, memberCount } : c))
      );
      setNotice(joined ? "Joined club." : "Left club.");
    } catch (err) {
      setError(err.message || "Could not update club membership.");
    }
  }

  function isAchievementUnlocked(ach) {
    if (ach?.unlocked) return true;
    const id = ach?.id;
    if (id === "first-mill") return (guestStats.millsFormed || 0) >= 1;
    if (id === "diagonal-strike") return (guestStats.diagonalMills || 0) >= 1;
    if (id === "puzzle-solver") return solvedCount >= 3;
    if (id === "beat-hard") {
      return (guestStats.history || []).some(
        (g) =>
          g.outcome === "win" &&
          ["hard", "expert", "master"].includes(String(g.difficulty).toLowerCase())
      );
    }
    if (id === "ten-games") return (guestStats.history || []).length >= 10;
    return false;
  }

  return (
    <AlignItShell>
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-5 sm:py-10 lg:px-8 lg:py-12">
        <div className="flex flex-col justify-between gap-5 border-b border-[#e2e2da] pb-6 sm:gap-6 sm:pb-8 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9e761e]">
              Community & competition
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-4xl">
              Rankings, clubs & events
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#5f5f59] sm:text-base">
              Follow top Morabaraba competitors, register for upcoming tournaments, join regional clubs, and track unlocked milestones.
            </p>
          </div>
          <Link
            href="/players"
            className="whitespace-nowrap self-start rounded-lg border border-[#d6d6cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#151515] hover:bg-[#fafaf7] md:self-auto"
          >
            Player directory
          </Link>
        </div>

        {/* Responsive tab strip: 2x2 grid on phones, inline row on tablet/desktop */}
        <div className="mt-5 grid grid-cols-2 gap-2 border-b border-[#e2e2da] pb-3 sm:mt-6 sm:flex sm:flex-wrap">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                  active
                    ? "bg-[#244634] text-white"
                    : "text-[#5f5f59] hover:bg-[#e9e9e2] hover:text-[#151515]"
                }`}
              >
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#fca5a5] bg-[#fef2f2] px-4 py-3 text-sm text-[#991b1b]">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadAll}
              className="rounded-md border border-[#fca5a5] bg-white px-3 py-1 text-xs font-semibold text-[#991b1b] hover:bg-[#fef2f2]"
            >
              Retry
            </button>
          </div>
        )}
        {notice && (
          <p className="mt-5 rounded-lg border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">
            {notice}
          </p>
        )}

        {loading ? (
          <p className="py-12 text-sm text-[#5f5f59]">Loading community data...</p>
        ) : (
          <div className="mt-6">
            {activeTab === "leaderboards" && (
              <>
                {/* Mobile stacked leaderboard cards */}
                <div className="space-y-3 md:hidden">
                  {players.map((p) => (
                    <Link
                      key={p.id || p.username}
                      href={`/players/${encodeURIComponent(p.username)}`}
                      className="block rounded-xl border border-[#e2e2da] bg-white p-4 transition-colors hover:border-[#c9a24b]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-baseline gap-2.5">
                          <span className="shrink-0 font-[family-name:var(--font-jetbrains-mono)] text-sm font-semibold tabular-nums text-[#9e761e]">
                            #{p.rank}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                              {p.display_name || p.username}
                            </p>
                            <p className="truncate text-xs text-[#5f5f59]">
                              @{p.username}
                              {p.country ? (
                                <>
                                  <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                                  {p.country}
                                </>
                              ) : null}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-[family-name:var(--font-jetbrains-mono)] text-base font-bold tabular-nums text-[#244634]">
                          {p.rating ?? 1200}
                        </span>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-[#eeeee7] pt-2.5 font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                        <span>W / L / D: {p.wins ?? 0} / {p.losses ?? 0} / {p.draws ?? 0}</span>
                        <span>{p.games_played ?? 0} games</span>
                      </div>
                    </Link>
                  ))}
                  {players.length === 0 && (
                    <p className="rounded-xl border border-[#e2e2da] bg-white p-6 text-center text-sm text-[#5f5f59]">
                      No ranked players yet.
                    </p>
                  )}
                </div>

                {/* Desktop/tablet table */}
                <div className="hidden overflow-x-auto rounded-xl border border-[#e2e2da] bg-white md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[#e2e2da] bg-[#fafaf7] text-xs font-semibold text-[#5f5f59]">
                        <th className="px-5 py-3.5">Rank</th>
                        <th className="px-5 py-3.5">Player</th>
                        <th className="px-5 py-3.5">Country</th>
                        <th className="px-5 py-3.5 text-right">Rating</th>
                        <th className="px-5 py-3.5 text-right">W / L / D</th>
                        <th className="px-5 py-3.5 text-right">Games</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#eeeee7]">
                      {players.map((p) => (
                        <tr key={p.id || p.username} className="hover:bg-[#fafaf7]">
                          <td className="px-5 py-4 font-[family-name:var(--font-jetbrains-mono)] font-semibold tabular-nums text-[#9e761e]">
                            #{p.rank}
                          </td>
                          <td className="px-5 py-4">
                            <Link
                              href={`/players/${encodeURIComponent(p.username)}`}
                              className="font-[family-name:var(--font-plus-jakarta)] font-semibold text-[#151515] hover:text-[#244634] hover:underline"
                            >
                              {p.display_name || p.username}
                            </Link>
                            <p className="text-xs text-[#5f5f59]">@{p.username}</p>
                          </td>
                          <td className="px-5 py-4 text-[#5f5f59]">
                            {p.country || "—"}
                          </td>
                          <td className="px-5 py-4 text-right font-[family-name:var(--font-jetbrains-mono)] font-semibold tabular-nums text-[#151515]">
                            {p.rating ?? 1200}
                          </td>
                          <td className="px-5 py-4 text-right font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                            {p.wins ?? 0} / {p.losses ?? 0} / {p.draws ?? 0}
                          </td>
                          <td className="px-5 py-4 text-right font-[family-name:var(--font-jetbrains-mono)] tabular-nums text-[#5f5f59]">
                            {p.games_played ?? 0}
                          </td>
                        </tr>
                      ))}
                      {players.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-8 text-center text-[#5f5f59]">
                            No ranked players yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {activeTab === "tournaments" && (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {tournaments.map((t) => {
                  const dateLabel = new Date(t.startDate).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col justify-between rounded-xl border border-[#e2e2da] bg-white p-6"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#9e761e]">
                          {t.status}
                          <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                          {t.timeControl}
                        </p>
                        <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                          {t.name}
                        </h3>
                        <p className="mt-1 text-sm text-[#5f5f59]">{t.format}</p>
                        <p className="mt-4 font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                          Starts {dateLabel}
                          <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                          {t.registeredCount} / {t.maxPlayers} players
                        </p>
                      </div>

                      <div className="mt-6">
                        {isSignedIn ? (
                          <button
                            type="button"
                            onClick={() => handleTournamentToggle(t.id)}
                            className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                              t.joined
                                ? "border border-[#244634] bg-[#f5f5f0] text-[#244634] hover:bg-[#e9e9e2]"
                                : "bg-[#244634] text-white hover:bg-[#1c3829]"
                            }`}
                          >
                            {t.joined ? "Registered — Withdraw" : "Register now"}
                          </button>
                        ) : (
                          <SignInButton mode="modal">
                            <button
                              type="button"
                              className="w-full rounded-lg border border-[#d6d6cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#151515] hover:bg-[#fafaf7]"
                            >
                              Sign in to register
                            </button>
                          </SignInButton>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === "clubs" && (
              <div className="grid gap-5 md:grid-cols-2">
                {clubs.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col justify-between rounded-xl border border-[#e2e2da] bg-white p-6"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#9e761e]">
                        {c.region}
                        <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                        <span className="font-[family-name:var(--font-jetbrains-mono)] tabular-nums">
                          {c.memberCount} members
                        </span>
                      </p>
                      <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                        {c.name}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#5f5f59]">
                        {c.description}
                      </p>
                    </div>
                    <div className="mt-5">
                      {isSignedIn ? (
                        <button
                          type="button"
                          onClick={() => handleClubToggle(c.id)}
                          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                            c.joined
                              ? "border border-[#244634] bg-[#f5f5f0] text-[#244634] hover:bg-[#e9e9e2]"
                              : "bg-[#244634] text-white hover:bg-[#1c3829]"
                          }`}
                        >
                          {c.joined ? "Member — Leave club" : "Join club"}
                        </button>
                      ) : (
                        <SignInButton mode="modal">
                          <button
                            type="button"
                            className="rounded-lg border border-[#d6d6cd] bg-white px-4 py-2 text-sm font-semibold text-[#151515] hover:bg-[#fafaf7]"
                          >
                            Sign in to join
                          </button>
                        </SignInButton>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === "achievements" && (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {achievements.map((a) => {
                  const unlocked = isAchievementUnlocked(a);
                  return (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-6 ${
                        unlocked
                          ? "border-[#244634] bg-white"
                          : "border-[#e2e2da] bg-[#fafaf7]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-xs font-semibold text-[#9e761e]">
                          {a.category}
                        </p>
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#244634]">
                            <CheckCircle2 size={14} />
                            Unlocked
                          </span>
                        ) : (
                          <Shield size={15} className="text-[#a0a098]" />
                        )}
                      </div>
                      <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-base font-bold text-[#151515]">
                        {a.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#5f5f59]">
                        {a.description}
                      </p>
                      <p className="mt-4 text-xs font-medium text-[#5f5f59]">
                        Goal: {a.requirement}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </AlignItShell>
  );
}
