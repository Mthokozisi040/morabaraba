"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Search, Swords } from "lucide-react";
import AlignItShell from "../../components/AlignItShell";
import { useAuth } from "../../lib/auth";
import { getLeaderboards, searchPublicPlayers } from "../../lib/api";

export default function PlayersPage() {
  const { isSignedIn, getToken } = useAuth();
  const [query, setQuery] = useState("");
  const [directory, setDirectory] = useState([]);
  const [searchResults, setSearchResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(async () => {
      try {
        const res = await getLeaderboards(isSignedIn ? getToken : null);
        if (!cancelled) setDirectory(res?.data?.players || []);
      } catch (err) {
        if (!cancelled) setError(err.message || "Unable to load players.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, getToken]);

  async function handleSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults(null);
      return;
    }
    setError("");
    try {
      const res = await searchPublicPlayers(trimmed);
      setSearchResults(res?.data?.players || []);
    } catch (err) {
      setError(err.message || "Player search failed.");
    }
  }

  const displayedPlayers = useMemo(() => {
    if (searchResults !== null) return searchResults;
    const term = query.trim().toLowerCase();
    if (!term) return directory;
    return directory.filter(
      (p) =>
        String(p.username || "").toLowerCase().includes(term) ||
        String(p.display_name || "").toLowerCase().includes(term) ||
        String(p.country || "").toLowerCase().includes(term)
    );
  }, [directory, searchResults, query]);

  return (
    <AlignItShell>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <div className="animate-enter flex flex-col justify-between gap-4 border-b border-[#e2e2da] pb-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#9e761e]">
              Community
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
              Player directory
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#5f5f59]">
              Browse active Morabaraba players, compare Elo ratings and match records, and head to the lobby to issue a challenge.
            </p>
          </div>
          <Link
            href="/lobby"
            className="whitespace-nowrap inline-flex items-center gap-2 self-start rounded-lg bg-[#244634] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1c3829] md:self-auto"
          >
            <Swords size={16} />
            Open lobby
          </Link>
        </div>

        <form onSubmit={handleSearch} className="mt-6 flex w-full max-w-md flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#73736b]"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (!e.target.value.trim()) setSearchResults(null);
              }}
              placeholder="Search username, name, or country"
              className="w-full rounded-lg border border-[#d6d6cd] bg-white py-2.5 pl-9 pr-3 text-sm text-[#151515] placeholder:text-[#86867e] focus:border-[#244634] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="shrink-0 rounded-lg border border-[#d6d6cd] bg-white px-4 py-2.5 text-sm font-semibold text-[#151515] hover:bg-[#fafaf7]"
          >
            Search
          </button>
        </form>

        {error && (
          <p className="mt-4 text-sm font-medium text-[#991b1b]">{error}</p>
        )}

        {loading ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="space-y-3 rounded-2xl border border-[#e2e2da] bg-white p-6">
                <div className="skeleton-shimmer h-5 w-36 rounded" />
                <div className="skeleton-shimmer h-3 w-24 rounded" />
                <div className="skeleton-shimmer mt-4 h-10 w-full rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="animate-enter animate-enter-delay-1 mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedPlayers.map((p) => {
              const total = Number(p.games_played || 0);
              const wins = Number(p.wins || 0);
              const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
              return (
                <div
                  key={p.id || p.username}
                  className="card-interactive flex flex-col justify-between rounded-2xl border border-[#e2e2da] bg-white p-6"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                          <Link
                            href={`/players/${encodeURIComponent(p.username)}`}
                            className="hover:text-[#244634] hover:underline"
                          >
                            {p.display_name || p.username}
                          </Link>
                        </h2>
                        <p className="text-xs text-[#5f5f59]">
                          @{p.username}
                          {p.country ? (
                            <>
                              <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                              {p.country}
                            </>
                          ) : null}
                        </p>
                      </div>
                      <span className="font-[family-name:var(--font-jetbrains-mono)] text-sm font-semibold tabular-nums text-[#244634]">
                        {p.rating ?? 1200}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-3 border-t border-[#eeeee7] pt-4 text-xs">
                      <div>
                        <p className="text-[#5f5f59]">Matches</p>
                        <p className="mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-sm font-semibold tabular-nums text-[#151515]">
                          {total}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5f5f59]">W / L / D</p>
                        <p className="mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-sm font-semibold tabular-nums text-[#151515]">
                          {p.wins ?? 0}/{p.losses ?? 0}/{p.draws ?? 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-[#5f5f59]">Win rate</p>
                        <p className="mt-0.5 font-[family-name:var(--font-jetbrains-mono)] text-sm font-semibold tabular-nums text-[#151515]">
                          {winRate}%
                        </p>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/lobby?challenge=${encodeURIComponent(p.username)}`}
                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-[#d6d6cd] bg-[#fafaf7] px-3.5 py-2 text-xs font-semibold text-[#151515] hover:bg-[#efefea]"
                  >
                    <Swords size={14} />
                    Challenge in lobby
                  </Link>
                </div>
              );
            })}
            {displayedPlayers.length === 0 && (
              <p className="col-span-full py-8 text-sm text-[#5f5f59]">
                No players matched your search.
              </p>
            )}
          </div>
        )}
      </div>
    </AlignItShell>
  );
}
