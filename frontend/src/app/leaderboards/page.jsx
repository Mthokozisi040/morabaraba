"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  RefreshCw,
  Search,
  Shield,
  Trophy,
  Users,
} from "lucide-react";
import AlignItShell from "../../components/AlignItShell";
import AdSlot from "../../components/AdSlot";
import PromoStrip from "../../components/PromoStrip";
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
  const [allCountries, setAllCountries] = useState([]);
  const [countryFilter, setCountryFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [tournaments, setTournaments] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [guestStats, setGuestStats] = useState({
    wins: 0,
    millsFormed: 0,
    diagonalMills: 0,
    history: [],
  });
  const [solvedCount, setSolvedCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [tabErrors, setTabErrors] = useState({});
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAll = useCallback(
    async (selectedCountry = countryFilter) => {
      setLoading(true);
      setActionError("");
      const tokenFn = isSignedIn ? getToken : null;

      const results = await Promise.allSettled([
        getLeaderboards(tokenFn, {
          country: selectedCountry || undefined,
          limit: 100,
        }),
        getTournaments(tokenFn),
        getClubs(tokenFn),
        getAchievements(tokenFn),
      ]);

      const nextErrors = {};

      if (results[0].status === "fulfilled") {
        const list = Array.isArray(results[0].value?.data?.players)
          ? results[0].value.data.players
          : [];
        setPlayers(list);
        if (!selectedCountry) {
          const uniqueCountries = Array.from(
            new Set(list.map((p) => p.country).filter(Boolean))
          ).sort((a, b) => String(a).localeCompare(String(b)));
          setAllCountries(uniqueCountries);
        }
      } else {
        setPlayers([]);
        nextErrors.leaderboards =
          results[0].reason?.message ||
          "Could not fetch leaderboard standings from the backend.";
      }

      if (results[1].status === "fulfilled") {
        setTournaments(
          Array.isArray(results[1].value?.data?.tournaments)
            ? results[1].value.data.tournaments
            : []
        );
      } else {
        setTournaments([]);
        nextErrors.tournaments =
          results[1].reason?.message ||
          "Could not fetch tournaments from the backend.";
      }

      if (results[2].status === "fulfilled") {
        setClubs(
          Array.isArray(results[2].value?.data?.clubs)
            ? results[2].value.data.clubs
            : []
        );
      } else {
        setClubs([]);
        nextErrors.clubs =
          results[2].reason?.message || "Could not fetch clubs from the backend.";
      }

      if (results[3].status === "fulfilled") {
        setAchievements(
          Array.isArray(results[3].value?.data?.achievements)
            ? results[3].value.data.achievements
            : []
        );
      } else {
        setAchievements([]);
        nextErrors.achievements =
          results[3].reason?.message ||
          "Could not fetch achievements from the backend.";
      }

      setTabErrors(nextErrors);
      setLoading(false);
    },
    [isSignedIn, getToken, countryFilter]
  );

  useEffect(() => {
    Promise.resolve().then(() => {
      setGuestStats(loadGuestStats());
      setSolvedCount(loadSolvedPuzzles().length);
      loadAll(countryFilter);
    });
  }, [loadAll, countryFilter]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        String(p.username || "").toLowerCase().includes(q) ||
        String(p.display_name || "").toLowerCase().includes(q) ||
        String(p.country || "").toLowerCase().includes(q)
    );
  }, [players, searchQuery]);

  async function handleTournamentToggle(id) {
    if (!isSignedIn) return;
    setNotice("");
    setActionError("");
    try {
      const res = await toggleTournamentJoin(getToken, id);
      const { joined, registeredCount } = res.data;
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, joined, registeredCount } : t
        )
      );
      setNotice(
        joined ? "Registered for tournament." : "Withdrew from tournament."
      );
    } catch (err) {
      setActionError(err.message || "Could not update tournament registration.");
    }
  }

  async function handleClubToggle(id) {
    if (!isSignedIn) return;
    setNotice("");
    setActionError("");
    try {
      const res = await toggleClubJoin(getToken, id);
      const { joined, memberCount } = res.data;
      setClubs((prev) =>
        prev.map((c) => (c.id === id ? { ...c, joined, memberCount } : c))
      );
      setNotice(joined ? "Joined club." : "Left club.");
    } catch (err) {
      setActionError(err.message || "Could not update club membership.");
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
          ["hard", "expert", "master"].includes(
            String(g.difficulty).toLowerCase()
          )
      );
    }
    if (id === "ten-games") return (guestStats.history || []).length >= 10;
    return false;
  }

  const activeError = tabErrors[activeTab];

  return (
    <AlignItShell title="Leaderboards" subtitle="Competition">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        {/* Dashboard header */}
        <div className="animate-enter flex flex-col justify-between gap-4 border-b border-[#e2e2da] pb-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">
              Live backend standings & community
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
              Rankings, clubs & events
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#5f5f59]">
              Standings, tournaments, clubs, and milestones are loaded directly
              from the server with zero placeholder records.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadAll(countryFilter)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#d6d6cd] bg-white px-3.5 py-2 text-xs font-semibold text-[#151515] transition-colors hover:border-[#c9a24b] disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh data
            </button>
            <Link
              href="/players"
              className="whitespace-nowrap rounded-lg bg-[#244634] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
            >
              Player directory
            </Link>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="animate-enter animate-enter-delay-1 grid grid-cols-2 gap-4 xl:grid-cols-4">
          <MiniStat
            label="Ranked players"
            value={
              loading ? "…" : tabErrors.leaderboards ? "—" : players.length
            }
          />
          <MiniStat
            label="Tournaments"
            value={
              loading ? "…" : tabErrors.tournaments ? "—" : tournaments.length
            }
          />
          <MiniStat
            label="Active clubs"
            value={loading ? "…" : tabErrors.clubs ? "—" : clubs.length}
          />
          <MiniStat
            label="Achievements"
            value={
              loading
                ? "…"
                : tabErrors.achievements
                ? "—"
                : achievements.length
            }
          />
        </div>

        {/* Tabs */}
        <div className="animate-enter animate-enter-delay-2 grid grid-cols-2 gap-2 border-b border-[#e2e2da] pb-3 sm:flex sm:flex-wrap">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-all duration-150 sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                  active
                    ? "bg-[#244634] text-white shadow-sm"
                    : "text-[#5f5f59] hover:bg-[#e5e5dc] hover:text-[#151515]"
                }`}
              >
                <Icon size={15} className="shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {actionError && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError("")}
              className="text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}
        {notice && (
          <p className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-sm text-[#166534]">
            {notice}
          </p>
        )}

        {/* Active Tab Content */}
        <div className="animate-enter animate-enter-delay-3">
          {activeTab === "leaderboards" && (
            <div className="space-y-4">
              {/* Filter bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-[#e2e2da] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-xs">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#75756d]"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter loaded players…"
                    className="w-full rounded-lg border border-[#d6d6cd] bg-[#fafaf7] py-2 pl-9 pr-3 text-sm text-[#151515] outline-none focus:border-[#244634] focus:bg-white"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-2 text-xs font-medium text-[#5f5f59]">
                    Country
                    <select
                      value={countryFilter}
                      onChange={(e) => setCountryFilter(e.target.value)}
                      className="rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3 py-2 text-xs font-semibold text-[#151515] outline-none focus:border-[#244634]"
                    >
                      <option value="">All regions</option>
                      {allCountries.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  {(countryFilter || searchQuery) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCountryFilter("");
                        setSearchQuery("");
                      }}
                      className="text-xs font-semibold text-[#244634] hover:underline"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>

              {loading ? (
                <LeaderboardSkeleton />
              ) : activeError ? (
                <ErrorPanel
                  title="Leaderboards unavailable"
                  message={activeError}
                  onRetry={() => loadAll(countryFilter)}
                />
              ) : players.length === 0 ? (
                <EmptyPanel
                  icon={Trophy}
                  title={
                    countryFilter
                      ? `No ranked players in ${countryFilter}`
                      : "No leaderboard entries returned by the server"
                  }
                  description={
                    countryFilter
                      ? "Try selecting all regions or check back once players from this region complete online matches."
                      : "Rankings are populated exclusively from backend player records. Play a rated match in the lobby to register your standing."
                  }
                  actionLabel={countryFilter ? "Show all regions" : "Open online lobby"}
                  onAction={
                    countryFilter ? () => setCountryFilter("") : undefined
                  }
                  href={countryFilter ? undefined : "/lobby"}
                />
              ) : filteredPlayers.length === 0 ? (
                <EmptyPanel
                  icon={Search}
                  title="No matching players found"
                  description={`No loaded player matched "${searchQuery}".`}
                  actionLabel="Clear search"
                  onAction={() => setSearchQuery("")}
                />
              ) : (
                <>
                  {/* Mobile cards */}
                  <div className="space-y-3 md:hidden">
                    {filteredPlayers.map((p) => (
                      <Link
                        key={p.id || p.username}
                        href={`/players/${encodeURIComponent(p.username)}`}
                        className="card-interactive block rounded-2xl border border-[#e2e2da] bg-white p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-baseline gap-2.5">
                            <span className="shrink-0 font-[family-name:var(--font-jetbrains-mono)] text-sm font-bold tabular-nums text-[#9e761e]">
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
                                    <span className="mx-1.5 text-[#c5c5bc]" aria-hidden="true">·</span>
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
                          <span>
                            W / L / D: {p.wins ?? 0} / {p.losses ?? 0} /{" "}
                            {p.draws ?? 0}
                          </span>
                          <span>{p.games_played ?? 0} games</span>
                        </div>
                      </Link>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto rounded-2xl border border-[#e2e2da] bg-white md:block">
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
                        {filteredPlayers.map((p) => (
                          <tr
                            key={p.id || p.username}
                            className="transition-colors hover:bg-[#fafaf7]"
                          >
                            <td className="px-5 py-3.5 font-[family-name:var(--font-jetbrains-mono)] font-bold tabular-nums text-[#9e761e]">
                              #{p.rank}
                            </td>
                            <td className="px-5 py-3.5">
                              <Link
                                href={`/players/${encodeURIComponent(p.username)}`}
                                className="font-[family-name:var(--font-plus-jakarta)] font-semibold text-[#151515] hover:text-[#244634] hover:underline"
                              >
                                {p.display_name || p.username}
                              </Link>
                              <p className="text-xs text-[#5f5f59]">
                                @{p.username}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-[#5f5f59]">
                              {p.country || "—"}
                            </td>
                            <td className="px-5 py-3.5 text-right font-[family-name:var(--font-jetbrains-mono)] font-bold tabular-nums text-[#244634]">
                              {p.rating ?? 1200}
                            </td>
                            <td className="px-5 py-3.5 text-right font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                              {p.wins ?? 0} / {p.losses ?? 0} / {p.draws ?? 0}
                            </td>
                            <td className="px-5 py-3.5 text-right font-[family-name:var(--font-jetbrains-mono)] tabular-nums text-[#5f5f59]">
                              {p.games_played ?? 0}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === "tournaments" && (
            loading ? (
              <CardsSkeleton count={3} />
            ) : activeError ? (
              <ErrorPanel
                title="Tournaments unavailable"
                message={activeError}
                onRetry={() => loadAll(countryFilter)}
              />
            ) : tournaments.length === 0 ? (
              <EmptyPanel
                icon={Calendar}
                title="No tournaments returned by the server"
                description="Scheduled Swiss and arena events will appear here once published on the backend."
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {tournaments.map((t) => {
                  const dateLabel = new Date(t.startDate).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric", year: "numeric" }
                  );
                  return (
                    <div
                      key={t.id}
                      className="card-interactive flex flex-col justify-between rounded-2xl border border-[#e2e2da] bg-white p-6"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#9e761e]">
                          {t.status}
                          <span className="mx-1.5 text-[#c5c5bc]" aria-hidden="true">·</span>
                          {t.timeControl}
                        </p>
                        <h3 className="mt-2 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                          {t.name}
                        </h3>
                        <p className="mt-1 text-sm text-[#5f5f59]">{t.format}</p>
                        <p className="mt-4 font-[family-name:var(--font-jetbrains-mono)] text-xs tabular-nums text-[#5f5f59]">
                          Starts {dateLabel}
                          <span className="mx-1.5 text-[#c5c5bc]" aria-hidden="true">·</span>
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
                                ? "border border-[#244634] bg-[#f4f4ee] text-[#244634] hover:bg-[#e5e5dc]"
                                : "bg-[#244634] text-white hover:bg-[#1b3628]"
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
            )
          )}

          {activeTab === "clubs" && (
            loading ? (
              <CardsSkeleton count={2} />
            ) : activeError ? (
              <ErrorPanel
                title="Clubs unavailable"
                message={activeError}
                onRetry={() => loadAll(countryFilter)}
              />
            ) : clubs.length === 0 ? (
              <EmptyPanel
                icon={Users}
                title="No clubs returned by the server"
                description="Regional Morabaraba clubs will appear here once available from the backend."
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {clubs.map((c) => (
                  <div
                    key={c.id}
                    className="card-interactive flex flex-col justify-between rounded-2xl border border-[#e2e2da] bg-white p-6"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#9e761e]">
                        {c.region}
                        <span className="mx-1.5 text-[#c5c5bc]" aria-hidden="true">·</span>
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
                              ? "border border-[#244634] bg-[#f4f4ee] text-[#244634] hover:bg-[#e5e5dc]"
                              : "bg-[#244634] text-white hover:bg-[#1b3628]"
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
            )
          )}

          {activeTab === "achievements" && (
            loading ? (
              <CardsSkeleton count={3} />
            ) : activeError ? (
              <ErrorPanel
                title="Achievements unavailable"
                message={activeError}
                onRetry={() => loadAll(countryFilter)}
              />
            ) : achievements.length === 0 ? (
              <EmptyPanel
                icon={Award}
                title="No achievements returned by the server"
                description="Achievement milestones are loaded from the backend catalog."
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {achievements.map((a) => {
                  const unlocked = isAchievementUnlocked(a);
                  return (
                    <div
                      key={a.id}
                      className={`card-interactive rounded-2xl border p-6 ${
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
            )
          )}
        </div>

        <AdSlot placement="leaderboards" />

        <PromoStrip variant="compact" maxItems={1} />
      </div>
    </AlignItShell>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-2xl border border-[#e2e2da] bg-white px-4 py-4 sm:px-5">
      <p className="text-xs font-medium text-[#5f5f59]">{label}</p>
      <p className="mt-1.5 font-[family-name:var(--font-jetbrains-mono)] text-2xl font-bold tabular-nums text-[#151515]">
        {value}
      </p>
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div
      className="rounded-2xl border border-[#e2e2da] bg-white p-5 space-y-3"
      aria-label="Loading leaderboard standings"
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-4 border-b border-[#f0f0e9] pb-3 last:border-b-0 last:pb-0"
        >
          <div className="flex items-center gap-4">
            <div className="skeleton-shimmer h-5 w-8 rounded" />
            <div className="space-y-1.5">
              <div className="skeleton-shimmer h-4 w-36 rounded" />
              <div className="skeleton-shimmer h-3 w-24 rounded" />
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="skeleton-shimmer hidden h-4 w-16 rounded sm:block" />
            <div className="skeleton-shimmer h-5 w-14 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CardsSkeleton({ count = 3 }) {
  return (
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-[#e2e2da] bg-white p-6 space-y-3"
        >
          <div className="skeleton-shimmer h-3 w-24 rounded" />
          <div className="skeleton-shimmer h-5 w-44 rounded" />
          <div className="skeleton-shimmer h-4 w-full rounded" />
          <div className="skeleton-shimmer h-9 w-full rounded-lg mt-4" />
        </div>
      ))}
    </div>
  );
}

function ErrorPanel({ title, message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/75 px-6 py-12 text-center">
      <AlertCircle size={28} className="text-red-700" />
      <h2 className="mt-3 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-red-950">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-red-800">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-5 rounded-lg bg-red-800 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-900"
      >
        Retry loading
      </button>
    </div>
  );
}

function EmptyPanel({ icon: Icon, title, description, actionLabel, onAction, href }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#d4d4ca] bg-white px-6 py-14 text-center">
      <Icon size={28} className="text-[#9e761e]" />
      <h2 className="mt-3 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
        {title}
      </h2>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-[#5f5f59]">
        {description}
      </p>
      {actionLabel && href && (
        <Link
          href={href}
          className="mt-5 rounded-lg bg-[#244634] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 rounded-lg bg-[#244634] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1b3628]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
