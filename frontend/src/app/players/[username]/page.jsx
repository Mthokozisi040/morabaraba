"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, PlayCircle, Swords, TrendingUp } from "lucide-react";
import AlignItShell from "../../../components/AlignItShell";
import ReplayModal from "../../../components/ReplayModal";
import { getPublicPlayerProfile } from "../../../lib/api";

export default function PublicPlayerProfilePage() {
  const params = useParams();
  const username = params?.username;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [replayGame, setReplayGame] = useState(null);

  useEffect(() => {
    if (!username) return;
    let cancelled = false;
    Promise.resolve().then(async () => {
      setLoading(true);
      setError("");
      try {
        const res = await getPublicPlayerProfile(username);
        if (!cancelled) setData(res?.data || null);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Player profile could not be loaded.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [username]);

  const player = data?.player;
  const ratingHistory = data?.ratingHistory || [];
  const recentGames = data?.recentGames || [];
  const clubs = data?.clubs || [];
  const totalGames = Number(player?.games_played || 0);
  const wins = Number(player?.wins || 0);
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;

  return (
    <AlignItShell>
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
        <Link
          href="/players"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5f5f59] hover:text-[#151515]"
        >
          <ArrowLeft size={16} />
          All players
        </Link>

        {loading ? (
          <div className="mt-6 space-y-5">
            <div className="skeleton-shimmer h-16 w-64 rounded-xl" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="skeleton-shimmer h-28 rounded-2xl" />
              ))}
            </div>
          </div>
        ) : error || !player ? (
          <div className="mt-8 rounded-2xl border border-[#e2e2da] bg-white p-8 text-center">
            <h1 className="font-[family-name:var(--font-plus-jakarta)] text-xl font-bold text-[#151515]">
              Player not found
            </h1>
            <p className="mt-2 text-sm text-[#5f5f59]">
              {error || `No player named @${username} exists.`}
            </p>
            <Link
              href="/leaderboards"
              className="mt-5 inline-block rounded-lg bg-[#244634] px-5 py-2.5 text-sm font-semibold text-white"
            >
              View rankings
            </Link>
          </div>
        ) : (
          <>
            <div className="animate-enter mt-6 flex flex-col justify-between gap-6 border-b border-[#e2e2da] pb-6 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold text-[#9e761e]">
                  Player profile
                </p>
                <h1 className="mt-1 font-[family-name:var(--font-plus-jakarta)] text-2xl font-bold tracking-tight text-[#151515] sm:text-3xl">
                  {player.display_name || player.username}
                </h1>
                <p className="mt-1 text-sm text-[#5f5f59]">
                  @{player.username}
                  {player.country ? (
                    <>
                      <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
                      {player.country}
                    </>
                  ) : null}
                </p>
                {player.bio && (
                  <p className="mt-3 max-w-2xl text-sm text-[#5f5f59]">
                    {player.bio}
                  </p>
                )}
              </div>

              <Link
                href={`/lobby?challenge=${encodeURIComponent(player.username)}`}
                className="whitespace-nowrap inline-flex items-center gap-2 self-start rounded-lg bg-[#244634] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1c3829] md:self-auto"
              >
                <Swords size={16} />
                Challenge in lobby
              </Link>
            </div>

            {/* Key stats strip */}
            <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
                <p className="text-xs font-medium text-[#5f5f59]">Current rating</p>
                <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-3xl font-bold tabular-nums text-[#244634]">
                  {player.rating ?? 1200}
                </p>
                <p className="mt-1 text-xs text-[#5f5f59]">
                  Peak {player.highest_rating ?? player.rating ?? 1200}
                </p>
              </div>
              <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
                <p className="text-xs font-medium text-[#5f5f59]">Record (W / L / D)</p>
                <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-2xl font-bold tabular-nums text-[#151515]">
                  {player.wins ?? 0} / {player.losses ?? 0} / {player.draws ?? 0}
                </p>
                <p className="mt-1 text-xs text-[#5f5f59]">
                  {totalGames} total matches
                </p>
              </div>
              <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
                <p className="text-xs font-medium text-[#5f5f59]">Win rate</p>
                <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-3xl font-bold tabular-nums text-[#151515]">
                  {winRate}%
                </p>
              </div>
              <div className="rounded-xl border border-[#e2e2da] bg-white p-5">
                <p className="text-xs font-medium text-[#5f5f59]">Streak</p>
                <p className="mt-2 font-[family-name:var(--font-jetbrains-mono)] text-3xl font-bold tabular-nums text-[#151515]">
                  {player.current_streak ?? 0}
                </p>
                <p className="mt-1 text-xs text-[#5f5f59]">
                  Best {player.best_streak ?? 0}
                </p>
              </div>
            </section>

            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
              {/* Recent matches */}
              <section className="min-w-0 rounded-xl border border-[#e2e2da] bg-white p-5 sm:p-6">
                <h2 className="border-b border-[#eeeee7] pb-4 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                  Recent matches
                </h2>
                <div className="mt-3 divide-y divide-[#eeeee7]">
                  {recentGames.length === 0 ? (
                    <p className="py-6 text-sm text-[#5f5f59]">
                      No recorded public matches yet.
                    </p>
                  ) : (
                    recentGames.map((g) => {
                      const resultLabel =
                        g.status === "draw"
                          ? "Draw"
                          : g.status === "finished"
                          ? g.winner === g.playerColor
                            ? "Win"
                            : "Loss"
                          : g.status;
                      return (
                        <div
                          key={g.publicId}
                          className="flex items-center justify-between gap-4 py-3.5"
                        >
                          <div className="min-w-0">
                            <p className="font-[family-name:var(--font-plus-jakarta)] text-sm font-semibold text-[#151515]">
                              {g.opponent?.display_name || g.opponent?.username
                                ? `vs ${g.opponent.display_name || g.opponent.username}`
                                : `Match ${g.publicId}`}
                              <span className="mx-2 text-[#b8b8ae]" aria-hidden="true">·</span>
                              <span className="capitalize text-[#244634]">{resultLabel}</span>
                            </p>
                            <p className="mt-0.5 text-xs text-[#5f5f59]">
                              {g.gameType}
                              <span className="mx-1.5 text-[#b8b8ae]" aria-hidden="true">·</span>
                              {g.moveNumber ?? g.moveHistory?.length ?? 0} moves
                              {g.resultReason ? ` · ${g.resultReason}` : ""}
                              {g.ratingChange
                                ? ` · ${g.ratingChange.change >= 0 ? "+" : ""}${g.ratingChange.change} Elo`
                                : ""}
                            </p>
                          </div>
                          {g.moveHistory?.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setReplayGame(g)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#d6d6cd] bg-white px-3 py-1.5 text-xs font-semibold text-[#151515] hover:bg-[#fafaf7]"
                            >
                              <PlayCircle size={14} />
                              Replay
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Rating history & clubs */}
              <div className="min-w-0 space-y-6">
              <section className="min-w-0 rounded-xl border border-[#e2e2da] bg-white p-5 sm:p-6">
                <div className="flex items-center gap-2 border-b border-[#eeeee7] pb-4">
                  <TrendingUp size={17} className="text-[#244634]" />
                  <h2 className="font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                    Rating history
                  </h2>
                </div>
                <div className="mt-3 divide-y divide-[#eeeee7]">
                  {ratingHistory.length === 0 ? (
                    <p className="py-6 text-sm text-[#5f5f59]">
                      Rated match adjustments will appear here after completed rated games.
                    </p>
                  ) : (
                    ratingHistory.map((entry, idx) => (
                      <div
                        key={`${idx}-${entry.created_at}`}
                        className="flex items-center justify-between py-2.5 text-xs font-[family-name:var(--font-jetbrains-mono)] tabular-nums"
                      >
                        <span className="text-[#5f5f59]">
                          {entry.previous_rating} → {entry.new_rating}
                        </span>
                        <span
                          className={`font-semibold ${
                            entry.rating_change >= 0
                              ? "text-[#244634]"
                              : "text-[#9a3412]"
                          }`}
                        >
                          {entry.rating_change >= 0 ? `+${entry.rating_change}` : entry.rating_change}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {clubs.length > 0 && (
                <section className="min-w-0 rounded-xl border border-[#e2e2da] bg-white p-5 sm:p-6">
                  <h2 className="border-b border-[#eeeee7] pb-4 font-[family-name:var(--font-plus-jakarta)] text-lg font-bold text-[#151515]">
                    Clubs
                  </h2>
                  <div className="mt-3 divide-y divide-[#eeeee7]">
                    {clubs.map((c) => (
                      <div key={c.id} className="py-2.5">
                        <p className="text-sm font-semibold text-[#151515]">{c.name}</p>
                        <p className="text-xs text-[#5f5f59]">{c.region}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              </div>
            </div>
          </>
        )}
      </div>

      {replayGame && (
        <ReplayModal game={replayGame} onClose={() => setReplayGame(null)} />
      )}
    </AlignItShell>
  );
}
